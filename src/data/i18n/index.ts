// Переводы тем на казахский и английский.
// kz.json / en.json: id темы → тексты (название, подтемы, вопросы, пересказ, тест, теория)
// в той же форме, что и русские темы. Номера верных ответов и пометки «где ошибка»
// всегда берутся из русского оригинала — в переводе только текст.
//
// applyContentLang() подменяет текст прямо в объектах TOPIC_LIST и THEORY,
// поэтому все страницы (уроки, видео, тесты, чек, план) сразу показывают нужный язык.

import type { Lang } from '@/lib/i18n'
import { TOPIC_LIST, type Topic } from '../topics'
import { THEORY, type Theory } from '../theory'
import kzRaw from './kz.json'
import enRaw from './en.json'

/** Перевод одной темы (компактная форма) */
interface TopicTr {
  name: string
  gaps: [string, string[]][]
  questions: string[]
  lesson: ([string] | [string, string])[]
  hint: string
  quiz: [string, string[], string][]
  theory: Theory
}

const PACKS: Partial<Record<Lang, Record<string, TopicTr>>> = {
  kz: kzRaw as unknown as Record<string, TopicTr>,
  en: enRaw as unknown as Record<string, TopicTr>,
}

// Русские оригиналы — снимок до первой подмены
const RU = new Map<string, Topic>(TOPIC_LIST.map((t) => [t.id, { ...t }]))
const RU_THEORY: Record<string, Theory> = { ...THEORY }

/** Собираем тему на нужном языке; если перевода нет — русский оригинал */
function build(ru: Topic, tr: TopicTr | undefined): Topic {
  if (!tr) return ru
  return {
    ...ru,
    name: tr.name,
    gaps: tr.gaps.map(([g]) => g),
    // Ключевые слова: и на языке урока, и русские — ученик может смешивать
    keys: ru.keys.map((k, i) => [...(tr.gaps[i]?.[1] ?? []).map((s) => s.toLowerCase()), ...k]),
    questions: tr.questions,
    lesson: ru.lesson.map((s, i) => ({ ...s, t: tr.lesson[i]?.[0] ?? s.t, why: s.ok ? undefined : (tr.lesson[i]?.[1] ?? s.why) })),
    hint: tr.hint,
    quiz: ru.quiz.map((q, i) => ({ ...q, q: tr.quiz[i]?.[0] ?? q.q, options: tr.quiz[i]?.[1] ?? q.options, explain: tr.quiz[i]?.[2] ?? q.explain })),
  }
}

let current: Lang = 'ru'

/** Переключить язык содержимого тем */
export function applyContentLang(lang: Lang) {
  if (lang === current) return
  current = lang
  const pack = PACKS[lang]
  for (const t of TOPIC_LIST) {
    const ru = RU.get(t.id)!
    const tr = pack?.[t.id]
    Object.assign(t, build(ru, tr))
    if (RU_THEORY[t.id]) THEORY[t.id] = tr?.theory ?? RU_THEORY[t.id]
  }
}

/** Есть ли перевод тем на этот язык (для подсказок в интерфейсе) */
export const hasContent = (lang: Lang) => lang === 'ru' || Object.keys(PACKS[lang] ?? {}).length > 0
