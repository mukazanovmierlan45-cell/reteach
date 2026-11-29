// Всё состояние урока в одном хуке:
// режим, сообщения чата, эмоция ТВ, счёт, карта пробелов, вопросы бота.
// Тему выбирает родитель (каталог / ?topic= в адресе), хук перезапускает урок при её смене.
// Урок идёт в три шага: «Научи меня» → «Поймай ошибку» → «Ответь боту».

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Emotion } from '@/components/tv/states'
import { getTopic, type TopicKey } from '@/data/topics'
import { chatText, fillChat } from '@/data/chatText'
import { askAI, type GapStatus } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { useLang } from '@/lib/i18n'
import { markTopic, updateProgress } from '@/lib/progress'

export type Mode = 'teach' | 'catch' | 'quiz'
export const MODES: Mode[] = ['teach', 'catch', 'quiz']

export interface Msg {
  id: number
  who: 'ai' | 'me'
  text: string
  bonus?: string // зелёная приписка, например «+10»
  // Сообщение-пересказ в режиме «Поймай ошибку»:
  lesson?: { done: boolean; marks: Record<number, 'ok' | 'found'> }
  // Вопрос бота в режиме «Ответь боту»: номер вопроса и выбранный вариант
  quiz?: { qi: number; picked?: number }
  // Кнопка «дальше» под сообщением: переход к следующему шагу урока
  next?: Mode
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export function useReTeach(topic: TopicKey) {
  const { lang } = useLang()
  const { user } = useAuth()
  const uid = user?.id
  const nextId = useRef(0)
  const id = () => ++nextId.current
  const T = getTopic(topic)
  const L = chatText(lang)
  // Язык для greeting() внутри restart (useCallback без зависимостей)
  const langRef = useRef(lang)
  langRef.current = lang

  const [mode, setModeState] = useState<Mode>('teach')
  const [score, setScore] = useState(0)
  const [emotion, setEmotion] = useState<Emotion>('neutral')
  const [busy, setBusy] = useState(false)
  const [turn, setTurn] = useState(0) // номер вопроса ИИ
  const [gaps, setGaps] = useState<GapStatus[]>(() => T.gaps.map(() => 0 as GapStatus))
  const [messages, setMessages] = useState<Msg[]>(() => greeting(topic, 'teach', id, lang))
  // Счётчик праздников: компонент запускает конфетти, когда он меняется
  const [celebrate, setCelebrate] = useState(0)
  const right = useRef(0) // сколько верных ответов в текущем квизе

  const push = (m: Omit<Msg, 'id'>) => setMessages((list) => [...list, { ...m, id: id() }])

  /** Начать шаг заново */
  const restart = useCallback((t: TopicKey, m: Mode) => {
    setTurn(0)
    right.current = 0
    setGaps(getTopic(t).gaps.map(() => 0 as GapStatus))
    setEmotion(m === 'teach' ? 'neutral' : m === 'catch' ? 'wink' : 'listening')
    setMessages(greeting(t, m, id, langRef.current))
  }, [])

  // Новая тема или новый язык — урок с первого шага
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    setModeState('teach')
    restart(topic, 'teach')
  }, [topic, lang, restart])

  const setMode = (m: Mode) => { setModeState(m); restart(topic, m) }

  const addScore = (n: number) => {
    setScore((s) => s + n)
    updateProgress(uid, (p) => ({ ...p, xp: p.xp + n }))
  }

  /** Ученик отправил сообщение */
  async function send(text: string) {
    if (busy) return
    push({ who: 'me', text })

    // В режимах с кнопками писать не нужно — напоминаем, что делать
    if (mode !== 'teach') {
      setEmotion('wink')
      push({ who: 'ai', text: mode === 'catch' ? L.tapSentence : L.pickOption })
      return
    }

    setBusy(true)
    setEmotion('thinking')
    try {
      const r = await askAI({ mode: 'teach', topic, message: text, gaps, turn, lang })

      // Обновляем карту пробелов
      let nextGaps = gaps
      if (r.gapIndex !== undefined && r.gapStatus !== undefined) {
        nextGaps = gaps.map((g, i) => (i === r.gapIndex ? r.gapStatus! : g)) as GapStatus[]
        setGaps(nextGaps)
      }
      if (r.scoreDelta) addScore(r.scoreDelta)
      setEmotion(r.emotion)
      if (r.emotion !== 'confused') setTurn((n) => n + 1)
      await wait(250)

      // Вся тема объяснена — праздник и переход к следующему шагу
      if (nextGaps.every((g) => g === 2) && gaps.some((g) => g !== 2)) {
        setEmotion('love')
        setCelebrate((c) => c + 1)
        markTopic(uid, topic, { teach: true }, 10)
        push({ who: 'ai', text: L.learned, bonus: '+10', next: 'catch' })
      } else {
        push({ who: 'ai', text: r.text })
      }
    } catch {
      setEmotion('sad')
      push({ who: 'ai', text: L.netErr })
    } finally {
      setBusy(false)
    }
  }

  /** Ученик кликнул на предложение пересказа */
  async function pickSentence(msgId: number, index: number) {
    const msg = messages.find((m) => m.id === msgId)
    if (!msg?.lesson || msg.lesson.done || busy) return

    const sentence = T.lesson[index]
    const found = !sentence.ok
    // Подсвечиваем выбранное предложение
    setMessages((list) =>
      list.map((m) =>
        m.id === msgId && m.lesson
          ? { ...m, lesson: { done: found, marks: { ...m.lesson.marks, [index]: found ? 'found' : 'ok' } } }
          : m,
      ),
    )

    setBusy(true)
    try {
      const r = await askAI({ mode: 'catch', topic, sentenceIndex: index, sentence: sentence.t, lang })
      if (r.scoreDelta) {
        // Нашёл ошибку: сначала удивление, потом гордость, очки и конфетти
        setEmotion('surprised')
        await wait(700)
        setEmotion('proud')
        addScore(r.scoreDelta)
        setCelebrate((c) => c + 1)
        markTopic(uid, topic, { catch: true })
        updateProgress(uid, (p) => ({ ...p, caught: p.caught + 1 }))
        push({ who: 'ai', text: r.text, bonus: `+${r.scoreDelta}` })
        await wait(400)
        push({ who: 'ai', text: L.myTurn, next: 'quiz' })
      } else {
        setEmotion(r.emotion)
        push({ who: 'ai', text: r.text })
      }
    } finally {
      setBusy(false)
    }
  }

  /** Ученик выбрал вариант ответа на вопрос бота */
  async function answerQuiz(msgId: number, option: number) {
    const msg = messages.find((m) => m.id === msgId)
    if (!msg?.quiz || msg.quiz.picked !== undefined || busy) return
    const { qi } = msg.quiz
    const q = T.quiz[qi]
    const ok = option === q.answer

    setMessages((list) => list.map((m) => (m.id === msgId && m.quiz ? { ...m, quiz: { ...m.quiz, picked: option } } : m)))
    setBusy(true)
    try {
      setEmotion('thinking')
      await wait(500)
      if (ok) {
        right.current++
        setEmotion('understood')
        addScore(5)
        push({ who: 'ai', text: fillChat(L.right, { x: q.explain }), bonus: '+5' })
      } else {
        setEmotion('confused')
        push({ who: 'ai', text: fillChat(L.wrong, { a: q.options[q.answer], x: q.explain }) })
      }
      await wait(700)

      if (qi + 1 < T.quiz.length) {
        setEmotion('listening')
        push({ who: 'ai', text: T.quiz[qi + 1].q, quiz: { qi: qi + 1 } })
        return
      }

      // Квиз окончен: итог, прогресс, праздник за идеальный результат
      const n = right.current
      const total = T.quiz.length
      markTopic(uid, topic, { quiz: n })
      if (n === total) {
        updateProgress(uid, (p) => ({ ...p, perfect: p.perfect + 1, xp: p.xp + 15 }))
        setScore((s) => s + 15)
        setEmotion('love')
        setCelebrate((c) => c + 1)
        push({ who: 'ai', text: fillChat(L.perfect, { n, total, t: T.name }), bonus: '+15' })
      } else {
        setEmotion(n > 0 ? 'understood' : 'sad')
        push({ who: 'ai', text: fillChat(L.good, { n, total }), next: 'quiz' })
      }
    } finally {
      setBusy(false)
    }
  }

  return {
    topic, mode, score, emotion, busy, gaps, messages, celebrate,
    setMode, send, pickSentence, answerQuiz, setEmotion,
  }
}

/** Первые сообщения ИИ при старте шага */
function greeting(t: TopicKey, m: Mode, id: () => number, lang: string): Msg[] {
  const T = getTopic(t)
  const L = chatText(lang)
  if (m === 'teach') {
    return [{ id: id(), who: 'ai', text: fillChat(L.hi, { t: T.name }) }]
  }
  if (m === 'catch') {
    return [
      { id: id(), who: 'ai', text: L.catchIntro },
      { id: id(), who: 'ai', text: '', lesson: { done: false, marks: {} } },
    ]
  }
  return [
    { id: id(), who: 'ai', text: fillChat(L.quizIntro, { t: T.name, n: T.quiz.length }) },
    { id: id(), who: 'ai', text: T.quiz[0].q, quiz: { qi: 0 } },
  ]
}
