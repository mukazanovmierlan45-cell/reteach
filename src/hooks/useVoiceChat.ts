// Живой голосовой разговор с роботом.
// Цикл: робот говорит → слушаем ученика → думаем (Claude или демо) → робот отвечает → снова слушаем.
// Ученик может перебить робота, а если микрофона нет — писать текстом.

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Emotion } from '@/components/tv/states'
import type { Topic } from '@/data/topics'
import { THEORY } from '@/data/theory'
import { useAuth } from '@/lib/auth'
import { newBrain, think } from '@/lib/brain'
import { useLang, type Lang } from '@/lib/i18n'
import { updateProgress } from '@/lib/progress'
import { canListen, listenOnce, prefetchSpeech, speak, stopSpeaking } from '@/lib/voice'
import { demoScene, localReport, mistakesOf, objects, pickOne, S, saveReport, sceneStep, type GapState, type Report } from '@/lib/session'

export type CallStatus = 'idle' | 'listening' | 'thinking' | 'speaking'
export interface Line { who: 'me' | 'ai'; text: string }

/** Ответ робота: реплика + оценка понимания (от Claude, из сценария или из демо-«мозга») */
interface Reply {
  text: string; emotion: Emotion
  learned: number[]; doubt: number[]
  planted?: { text: string; why: string } // робот специально сказал ошибку
  caught?: boolean // ученик поймал ошибку робота
  reason?: string
}

const TIMEOUT_MS = 9000 // не ждём ИИ дольше — отвечает демо-«мозг»

/** Проверенные факты по теме — чтобы ИИ замечал ошибки ученика */
function factsOf(T: Topic) {
  const th = THEORY[T.id]
  return [
    ...(th ? [th.intro, ...th.sections, th.remember] : []),
    ...T.lesson.filter((s) => s.ok).map((s) => s.t),
    ...T.quiz.map((q) => `${q.q} — ${q.options[q.answer]}`),
  ].slice(0, 24)
}

export function useVoiceChat(T: Topic) {
  const { t, lang } = useLang()
  const { user } = useAuth()
  const [status, setStatus] = useState<CallStatus>('idle')
  const [emotion, setEmotion] = useState<Emotion>('neutral')
  const [lines, setLines] = useState<Line[]>([])
  const [interim, setInterim] = useState('')
  const [spoken, setSpoken] = useState(0) // сколько символов последней реплики робот уже произнёс
  const [aiMode, setAiMode] = useState<'claude' | 'demo'>('demo')
  const [error, setError] = useState('')
  // Карта пробелов: 1 — сомневается, 2 — понял; reasons — «почему» для каждой подтемы
  const [gaps, setGaps] = useState<GapState>({})
  const [reasons, setReasons] = useState<Record<number, string>>({})
  const [caught, setCaught] = useState(0) // сколько ошибок робота поймано за этот разговор
  const [catchFx, setCatchFx] = useState(0) // меняется при каждой пойманной ошибке — для анимации
  const scene = demoScene()

  // Актуальные значения для колбэков речи (они живут дольше одного рендера)
  const r = useRef({
    active: false, lines: [] as Line[], gaps: {} as GapState, turn: 0, silent: 0, lang: lang as Lang,
    cancelListen: () => {}, ai: false, denied: false, brain: newBrain(), sayId: 0,
    planted: null as null | { text: string; why: string; turn: number }, // подложенная ошибка, которую ещё не поймали
    lastPlant: 0, used: new Set<string>(), caughtWhy: [] as string[], scene: 0, aiAnswered: false,
  })
  r.current.lang = lang

  // Узнаём у сервера, подключён ли настоящий ИИ (в сценарии защиты ?demo=1 — всегда демо)
  useEffect(() => {
    if (scene) return
    fetch('/api/talk').then((x) => (x.ok ? x.json() : null)).then((d) => {
      r.current.ai = Boolean(d?.ai)
      setAiMode(d?.ai ? 'claude' : 'demo')
    }).catch(() => {})
  }, [scene])

  /** Отметить подтемы на карте: «понял» не понижаем до «сомневается» */
  const mark = useCallback((learned: number[], doubt: number[], reason?: string) => {
    const g = { ...r.current.gaps }
    for (const i of doubt) if (g[i] !== 2) g[i] = 1
    for (const i of learned) g[i] = 2
    r.current.gaps = g
    setGaps(g)
    if (reason) setReasons((x) => { const y = { ...x }; for (const i of [...learned, ...doubt]) y[i] = reason; return y })
    const fresh = learned.filter((i) => r.current.gaps[i] === 2).length
    if (fresh && T.gaps.every((_, i) => g[i] === 2)) updateProgress(user?.id, (p) => ({ ...p, topics: { ...p.topics, [T.id]: { ...p.topics[T.id], teach: true } } }))
  }, [T, user?.id])

  const answerRef = useRef<(text: string) => void>(() => {}) // чтобы listen() всегда звал свежий answer()
  const push = (l: Line) => { r.current.lines = [...r.current.lines, l]; setLines(r.current.lines) }

  const listen = useCallback(() => {
    if (!r.current.active) return
    // Нет распознавания или микрофон запрещён — ждём текст (до нажатия на микрофон)
    if (!canListen || r.current.denied) { setStatus('idle'); setEmotion('neutral'); return }
    setStatus('listening')
    setEmotion('listening')
    setInterim('')
    r.current.cancelListen = listenOnce(r.current.lang, {
      onInterim: setInterim,
      onFinal: (text) => { r.current.silent = 0; setInterim(''); answerRef.current(text) },
      onNothing: () => {
        // Тишина: пару раз пробуем ещё, потом ждём нажатия на микрофон
        if (!r.current.active) return
        if (++r.current.silent < 3) listen()
        else { setStatus('idle'); setEmotion('neutral') }
      },
      onError: (code) => {
        setStatus('idle')
        setEmotion('confused')
        if (code === 'not-allowed' || code === 'service-not-allowed') r.current.denied = true
        setError(code === 'not-allowed' || code === 'service-not-allowed' ? t.voice.denied : t.voice.noMic)
      },
    })
  }, [t])

  /** Робот говорит по предложениям: первое звучит сразу, следующие уже готовятся на сервере.
   *  Так длинное объяснение начинается без паузы, а не после синтеза всего текста. */
  const say = useCallback((raw: string, emo: Emotion) => {
    const text = raw.replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').replace(/\s{2,}/g, ' ').trim() // эмодзи не читаем вслух и не показываем
    push({ who: 'ai', text })
    r.current.brain.lastAi = text
    setEmotion(emo)
    setSpoken(0)
    const id = ++r.current.sayId // новая реплика отменяет продолжение старой
    // Режем на куски по предложениям, но короткие склеиваем (меньше запросов к синтезу)
    const parts: string[] = []
    for (const s of text.match(/[^.!?…]+[.!?…]*\s*/gu) ?? [text]) {
      if (parts.length && (parts[parts.length - 1].length < 40 || s.trim().length < 12)) parts[parts.length - 1] += s
      else parts.push(s)
    }
    prefetchSpeech(parts.slice(1).map((x) => x.trim()), r.current.lang)
    const next = (i: number, offset: number) => {
      if (id !== r.current.sayId) return
      if (i >= parts.length) {
        setSpoken(text.length)
        if (r.current.active) listen()
        else setStatus('idle')
        return
      }
      const chunk = parts[i]
      speak(chunk.trim(), r.current.lang, {
        onStart: () => setStatus('speaking'),
        onWord: (c) => setSpoken(offset + c),
        onEnd: () => { setSpoken(offset + chunk.length); next(i + 1, offset + chunk.length) },
      })
    }
    next(0, 0)
  }, [listen])

  const answer = useCallback(async (text: string) => {
    const clean = text.trim()
    if (!clean || !r.current.active) return
    r.current.cancelListen()
    r.current.sayId++
    stopSpeaking()
    push({ who: 'me', text: clean })
    setStatus('thinking')
    setEmotion('thinking')
    r.current.turn++
    // Небольшой опыт за содержательную реплику
    if (clean.length > 15) updateProgress(user?.id, (p) => ({ ...p, xp: p.xp + 3 }))

    const R = r.current
    const s = S[R.lang]
    const turnsAgo = R.planted ? R.turn - R.planted.turn : 0
    let reply: Reply | null = null

    // 1) Сценарий для защиты (?demo=1): робот идёт по заготовленным шагам
    if (scene) {
      await new Promise((ok) => setTimeout(ok, 500))
      reply = sceneStep(T, R.lang, R.scene++)
    }

    // 2) Настоящий ИИ: ответ + оценка понимания + «поймай ошибку»
    if (!reply && R.ai) {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
      try {
        const res = await fetch('/api/talk', {
          method: 'POST',
          signal: ctrl.signal,
          headers: { 'Content-Type': 'application/json' },
          // Только тема и текст разговора — без имени и email ученика
          body: JSON.stringify({
            lang: R.lang,
            topic: { name: T.name, subject: T.subject, grade: T.grade, gaps: T.gaps, facts: factsOf(T), mistakes: mistakesOf(T).map((m) => `${m.t} (верно: ${m.why ?? ''})`) },
            history: R.lines,
            planted: R.planted ? { text: R.planted.text, turnsAgo } : null,
            state: { learned: Object.keys(R.gaps).map(Number).filter((i) => R.gaps[i] === 2), doubt: Object.keys(R.gaps).map(Number).filter((i) => R.gaps[i] === 1) },
          }),
        })
        if (res.ok) {
          const a = await res.json()
          reply = { text: a.text, emotion: a.emotion, learned: a.learned ?? [], doubt: a.doubt ?? [], reason: a.reason, caught: a.caught_error, planted: a.planted_error ? { text: a.text, why: '' } : undefined }
          R.aiAnswered = true
        }
      } catch { /* сеть недоступна или таймаут — ответит демо */ }
      clearTimeout(timer)
    }

    // 3) Демо-«мозг» ведёт разговор всегда (и подстраховывает ИИ)
    const d = think(T, R.lang, clean, R.brain)
    if (!reply) {
      await new Promise((ok) => setTimeout(ok, 250 + Math.random() * 250)) // «думает», но быстро
      const learned = d.learned
      const reason = learned.length ? s.reasonDemo(T.gaps[learned[0]]) : undefined
      if (R.planted && objects(clean)) {
        // Ученик возразил на подложенную ошибку — засчитываем «поймал»
        reply = { text: `${pickOne(s.caught)} ${R.planted.why}`, emotion: 'surprised', learned, doubt: [], caught: true, reason: s.reasonCaught }
      } else if (R.planted && turnsAgo >= 2) {
        reply = { text: s.hint, emotion: 'wink', learned, doubt: [], reason }
      } else {
        const known = Object.values(R.gaps).filter((v) => v === 2).length + learned.length
        const m = mistakesOf(T).find((x) => !R.used.has(x.t))
        if (!R.planted && m && known >= 1 && R.turn >= 3 && R.turn - R.lastPlant >= 4) {
          // Пора специально ошибиться — уверенно, как будто так и понял
          R.used.add(m.t)
          reply = { text: `${pickOne(s.plantPre)} ${m.t} ${s.plantPost}`, emotion: 'neutral', learned, doubt: [], planted: { text: m.t, why: m.why ?? '' }, reason }
        } else reply = { ...d, doubt: [], reason }
      }
    }

    // Применяем результат: карта пробелов, пойманная/подложенная ошибка
    mark(reply.learned, reply.doubt, reply.reason)
    if (reply.planted) { R.planted = { ...reply.planted, turn: R.turn }; R.lastPlant = R.turn }
    if (reply.caught && R.planted) {
      R.caughtWhy.push(R.planted.text)
      R.planted = null
      setCaught((c) => c + 1)
      setCatchFx((c) => c + 1)
      updateProgress(user?.id, (p) => ({ ...p, xp: p.xp + 10, caught: p.caught + 1, topics: { ...p.topics, [T.id]: { ...p.topics[T.id], catch: true } } }))
      if (reply.emotion !== 'proud') {
        // Сначала удивление, потом гордость за ученика
        const id = R.sayId + 1
        setTimeout(() => { if (r.current.sayId === id && r.current.active) setEmotion('proud') }, 1300)
      }
    }
    if (r.current.active) say(reply.text, reply.emotion)
  }, [T, say, user?.id, mark, scene])
  answerRef.current = (text) => { void answer(text) }

  /** Начать звонок: робот здоровается и начинает слушать */
  const start = useCallback(() => {
    r.current.active = true
    r.current.silent = 0
    setError('')
    if (!r.current.lines.length) say(t.voice.greet.replace('{t}', T.name), 'love')
    else listen()
  }, [T, t, say, listen])

  /** Завершить звонок */
  const stop = useCallback(() => {
    r.current.active = false
    r.current.sayId++
    r.current.cancelListen()
    stopSpeaking()
    setInterim('')
    setStatus('idle')
    setEmotion('neutral')
  }, [])

  /** Кнопка микрофона: перебить робота или снова начать слушать */
  const mic = useCallback(() => {
    r.current.active = true
    r.current.silent = 0
    setError('')
    r.current.denied = false // ученик сам нажал — пробуем микрофон ещё раз
    if (status === 'listening') { r.current.cancelListen(); setStatus('idle'); return }
    r.current.sayId++
    stopSpeaking()
    listen()
  }, [status, listen])

  const sendText = useCallback((text: string) => {
    r.current.active = true
    void answer(text)
  }, [answer])

  /** Отчёт после урока: от Claude (если ИИ отвечал в этом разговоре), иначе — из карты пробелов */
  const makeReport = useCallback(async (): Promise<{ report: Report; byAi: boolean }> => {
    const R = r.current
    let report: Report | null = null
    if (R.ai && R.aiAnswered && !scene) {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 15000)
      try {
        const res = await fetch('/api/report', {
          method: 'POST', signal: ctrl.signal, headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lang: R.lang, topic: { name: T.name, grade: T.grade, gaps: T.gaps, facts: factsOf(T) }, history: R.lines, caught: R.caughtWhy.length }),
        })
        if (res.ok) report = await res.json()
      } catch { /* нет сети — соберём отчёт сами */ }
      clearTimeout(timer)
    }
    const byAi = Boolean(report)
    if (!report) report = localReport(T, R.gaps)
    saveReport(user?.id, { date: new Date().toISOString(), topicId: T.id, topic: T.name, score: report.score, caught: R.caughtWhy.length })
    return { report, byAi }
  }, [T, user?.id, scene])

  // Уходим со страницы — замолкаем
  useEffect(() => () => { r.current.active = false; r.current.sayId++; r.current.cancelListen(); stopSpeaking() }, [])

  // covered — для совместимости со старым кодом: подтемы, которые ученик точно понял
  const covered = new Set(Object.keys(gaps).map(Number).filter((i) => gaps[i] === 2))
  return { status, emotion, lines, interim, spoken, aiMode, error, covered, gaps, reasons, caught, catchFx, scene, start, stop, mic, sendText, canListen, makeReport, caughtWhy: r.current.caughtWhy }
}
