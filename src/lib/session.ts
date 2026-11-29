// Урок с Ретиком: «поймай ошибку» в демо-режиме, сценарий для защиты (?demo=1),
// отчёт после урока и история отчётов (только в этом браузере, localStorage).

import { useSyncExternalStore } from 'react'
import type { Emotion } from '@/components/tv/states'
import type { Topic } from '@/data/topics'
import type { Lang } from './i18n'

/* ===== Тексты (ru / kz / en) =====
   TODO(команда): казахские фразы написаны вручную, но проверьте их с учителем казахского. */
export const S = {
  ru: {
    plantPre: ['Кажется, я понял! Значит так:', 'Ага, тогда получается:', 'Я запомнил так:'],
    plantPost: 'Правильно я понял?',
    caught: ['Ой, точно! Ты меня поймал.', 'Ничего себе, ты заметил мою ошибку!', 'Ха, правильно, я ошибся!'],
    hint: 'Хм, а я точно всё правильно сказал чуть раньше? Проверь меня.',
    done: 'Ура, ты объяснил мне всю тему! Нажми «Завершить», и я соберу отчёт.',
    learnedGap: (g: string) => `О, теперь понятно про «${g}»!`,
    reasonDemo: (g: string) => `В объяснении есть главное про «${g}»`,
    reasonCaught: 'Ты нашёл и исправил ошибку робота',
    banner: 'Ретик — ИИ. Он иногда ошибается специально — и случайно тоже. Проверяй его!',
    why: 'Почему?',
    caughtLbl: 'Ошибок поймано',
    status: ['не разобрали', 'сомневаешься', 'понял'],
    captions: 'Крупные субтитры',
    report: 'Отчёт об уроке', reportSub: 'Что получилось и что повторить',
    strong: 'Получилось объяснить', gaps: 'Стоит повторить', mis: 'Ошибочные представления', next: 'Вопросы для самопроверки',
    score: 'Понимание темы', print: 'Скачать / показать учителю', close: 'Закрыть', again: 'Ещё разговор',
    making: 'Ретик составляет отчёт…', byAi: 'Отчёт составил ИИ (Claude) по твоим объяснениям', byDemo: 'Отчёт собран по карте пробелов (демо-режим)',
    history: 'Мои уроки с Ретиком', noHistory: 'Здесь появится прогресс после первого разговора с Ретиком.',
    privacy: 'Как работает ReTeach и что с данными',
    privacyText: [
      'В ИИ (Claude) отправляется только текст разговора, тема и класс. Имя и email не отправляются.',
      'Аккаунт, прогресс и отчёты хранятся только в этом браузере.',
      'Ретик не делает задания за тебя: он задаёт вопросы и иногда специально ошибается, чтобы ты учился проверять.',
      'Голос робота синтезируется сервисом озвучки; запись твоего голоса распознаёт браузер и не сохраняется.',
    ],
    wipe: 'Удалить все мои данные', wipeAsk: 'Удалить аккаунт, прогресс и отчёты из этого браузера? Это нельзя отменить.',
  },
  kz: {
    plantPre: ['Түсіндім деймін! Демек былай:', 'Аха, сонда шығады:', 'Мен былай есте сақтадым:'],
    plantPost: 'Дұрыс түсіндім бе?',
    caught: ['Ой, рас! Сен мені ұстап алдың.', 'Мәссаған, қатемді байқадың!', 'Ха, дұрыс, мен қателестім!'],
    hint: 'Хм, мен жаңа ғана бәрін дұрыс айттым ба? Мені тексерші.',
    done: 'Жасасын, сен маған бүкіл тақырыпты түсіндірдің! «Аяқтау» батырмасын бас, мен есеп жасаймын.',
    learnedGap: (g: string) => `О, енді «${g}» түсінікті!`,
    reasonDemo: (g: string) => `Түсіндірмеде «${g}» туралы негізгі ой бар`,
    reasonCaught: 'Сен роботтың қатесін тауып, түзеттің',
    banner: 'Ретик — ЖИ. Ол кейде әдейі, кейде байқамай қателеседі. Оны тексеріп отыр!',
    why: 'Неге?',
    caughtLbl: 'Ұсталған қателер',
    status: ['талданбады', 'күмәндісің', 'түсіндің'],
    captions: 'Ірі субтитрлер',
    report: 'Сабақ туралы есеп', reportSub: 'Не шықты және нені қайталау керек',
    strong: 'Түсіндіре алдың', gaps: 'Қайталаған жөн', mis: 'Қате түсініктер', next: 'Өзіңді тексеруге сұрақтар',
    score: 'Тақырыпты түсіну', print: 'Жүктеу / мұғалімге көрсету', close: 'Жабу', again: 'Тағы сөйлесу',
    making: 'Ретик есеп жасап жатыр…', byAi: 'Есепті ЖИ (Claude) сенің түсіндірмелерің бойынша жасады', byDemo: 'Есеп олқылықтар картасы бойынша жиналды (демо-режим)',
    history: 'Ретикпен сабақтарым', noHistory: 'Ретикпен алғашқы әңгімеден кейін мұнда прогресс пайда болады.',
    privacy: 'ReTeach қалай жұмыс істейді және деректер туралы',
    privacyText: [
      'ЖИ-ге (Claude) тек әңгіме мәтіні, тақырып және сынып жіберіледі. Аты-жөнің мен email жіберілмейді.',
      'Аккаунт, прогресс және есептер тек осы браузерде сақталады.',
      'Ретик тапсырманы сенің орныңа орындамайды: сұрақ қояды және тексеруді үйренуің үшін кейде әдейі қателеседі.',
      'Роботтың дауысын дыбыстау сервисі жасайды; сенің дауысыңды браузер таниды және сақтамайды.',
    ],
    wipe: 'Барлық деректерімді жою', wipeAsk: 'Аккаунтты, прогресті және есептерді осы браузерден жою керек пе? Мұны қайтару мүмкін емес.',
  },
  en: {
    plantPre: ['I think I get it! So:', 'Aha, then it means:', 'Here is how I remember it:'],
    plantPost: 'Did I get that right?',
    caught: ['Oh, right! You caught me.', 'Wow, you spotted my mistake!', 'Ha, true, I was wrong!'],
    hint: 'Hmm, was everything I said a moment ago really correct? Check me.',
    done: 'Hooray, you explained the whole topic! Press “End” and I will make a report.',
    learnedGap: (g: string) => `Oh, now “${g}” makes sense!`,
    reasonDemo: (g: string) => `Your explanation covers the key idea of “${g}”`,
    reasonCaught: 'You found and fixed the robot’s mistake',
    banner: 'Retik is an AI. He sometimes makes mistakes on purpose — and by accident too. Check him!',
    why: 'Why?',
    caughtLbl: 'Mistakes caught',
    status: ['not covered', 'unsure', 'got it'],
    captions: 'Large captions',
    report: 'Lesson report', reportSub: 'What went well and what to review',
    strong: 'You explained well', gaps: 'Worth reviewing', mis: 'Misconceptions', next: 'Self-check questions',
    score: 'Topic understanding', print: 'Download / show teacher', close: 'Close', again: 'Talk again',
    making: 'Retik is writing the report…', byAi: 'Report written by AI (Claude) from your explanations', byDemo: 'Report built from the gap map (demo mode)',
    history: 'My lessons with Retik', noHistory: 'Your progress will appear here after the first talk with Retik.',
    privacy: 'How ReTeach works and your data',
    privacyText: [
      'Only the conversation text, topic and grade are sent to the AI (Claude). Your name and email are not.',
      'Your account, progress and reports are stored only in this browser.',
      'Retik doesn’t do your homework: he asks questions and sometimes makes mistakes on purpose so you learn to check.',
      'The robot’s voice is generated by a speech service; your voice is recognised by the browser and not stored.',
    ],
    wipe: 'Delete all my data', wipeAsk: 'Delete your account, progress and reports from this browser? This can’t be undone.',
  },
} satisfies Record<Lang, unknown>

export const pickOne = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)]

/** Ученик возражает роботу? (для демо-режима: «нет», «неправильно», «ошибка», «наоборот»…) */
const OBJECT = /(^|\s)(нет|неа|не так|не прав|неправ|неверн|ошиб|наоборот|не совсем|жоқ|дұрыс емес|қате|керісінше|no|wrong|not right|incorrect|mistake|actually)/iu
export const objects = (s: string) => OBJECT.test(s)

/** Типичные ошибки темы = предложения пересказа, помеченные как неверные */
export const mistakesOf = (T: Topic) => T.lesson.filter((s) => !s.ok)
export const noEmoji = (s: string) => s.replace(/\p{Extended_Pictographic}️?/gu, '').replace(/\s{2,}/g, ' ').trim()

/* ===== Сценарий для защиты: ?demo=1 =====
   Идеальный диалог без интернета и без ключа: объяснение → вопрос → ошибка Ретика →
   ученик ловит → карта закрашивается → отчёт. Робот отвечает по шагам, что бы ни сказал ученик. */
export const demoScene = () => typeof location !== 'undefined' && new URLSearchParams(location.search).get('demo') === '1'

export interface SceneStep {
  text: string; emotion: Emotion; learned: number[]; doubt: number[]
  planted?: { text: string; why: string }; caught?: boolean; reason: string
}

export function sceneStep(T: Topic, lang: Lang, n: number): SceneStep {
  const s = S[lang]
  const g = T.gaps
  const m = mistakesOf(T)[0] ?? { t: T.lesson[0]?.t ?? '', why: '' }
  const q = (i: number) => noEmoji(T.questions[i] ?? T.questions[0] ?? '')
  switch (n) {
    case 0: return { text: `${s.learnedGap(g[0])} ${q(1)}`, emotion: 'understood', learned: [0], doubt: [], reason: s.reasonDemo(g[0]) }
    case 1: return { text: `${s.plantPre[0]} ${m.t} ${s.plantPost}`, emotion: 'neutral', learned: [1], doubt: [], planted: { text: m.t, why: m.why ?? '' }, reason: s.reasonDemo(g[1] ?? g[0]) }
    case 2: return { text: `${s.caught[0]} ${m.why ?? ''} ${q(3)}`.trim(), emotion: 'surprised', learned: [2], doubt: [], caught: true, reason: s.reasonCaught }
    default: return { text: s.done, emotion: 'love', learned: g.map((_, i) => i), doubt: [], reason: s.reasonDemo(g[g.length - 1]) }
  }
}

/* ===== Отчёт после урока ===== */
export interface Report { strong: string[]; gaps: string[]; misconceptions: string[]; next: string[]; score: number }
export type GapState = Record<number, 1 | 2> // 1 — сомневается, 2 — понял

/** Отчёт без ИИ: из карты пробелов и пойманных ошибок */
export function localReport(T: Topic, gs: GapState): Report {
  const n = T.gaps.length || 1
  const pts = T.gaps.reduce((a, _, i) => a + (gs[i] === 2 ? 1 : gs[i] === 1 ? 0.5 : 0), 0)
  return {
    strong: T.gaps.filter((_, i) => gs[i] === 2).slice(0, 3),
    gaps: T.gaps.filter((_, i) => gs[i] !== 2).slice(0, 3),
    misconceptions: [],
    next: T.gaps.map((_, i) => i).filter((i) => gs[i] !== 2).map((i) => noEmoji(T.questions[i] ?? '')).filter(Boolean).slice(0, 3),
    score: Math.round((pts / n) * 100),
  }
}

/* ===== История отчётов (localStorage, отдельно для каждого пользователя) ===== */
export interface ReportEntry { date: string; topicId: string; topic: string; score: number; caught: number }
const RKEY = (uid: string) => `reteach:reports:${uid}`
const subs = new Set<() => void>()
const cache = new Map<string, ReportEntry[]>()

function readReports(uid: string): ReportEntry[] {
  if (!cache.has(uid)) {
    let v: ReportEntry[] = []
    try { v = JSON.parse(localStorage.getItem(RKEY(uid)) || '[]') } catch { /* повреждённые данные */ }
    cache.set(uid, v)
  }
  return cache.get(uid)!
}

export function saveReport(uid: string | undefined, e: ReportEntry) {
  if (!uid) return
  const next = [...readReports(uid), e].slice(-30)
  cache.set(uid, next)
  try { localStorage.setItem(RKEY(uid), JSON.stringify(next)) } catch { /* хранилище недоступно */ }
  subs.forEach((f) => f())
}

const EMPTY: ReportEntry[] = []
export function useReports(uid: string | undefined) {
  return useSyncExternalStore(
    (f) => { subs.add(f); return () => subs.delete(f) },
    () => (uid ? readReports(uid) : EMPTY),
  )
}

/** «Удалить все мои данные»: всё, что ReTeach хранит в этом браузере */
export function wipeAllData() {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith('reteach:')).forEach((k) => localStorage.removeItem(k))
  } catch { /* хранилище недоступно */ }
  cache.clear()
}
