// Связь с ИИ. Одна функция askAI() — и для демо, и для настоящего бэкенда.
// VITE_USE_API=true в .env → запрос уходит на POST /api/chat.
// Иначе работает локальная демо-логика (перенесена из прототипа index.html).

import type { Emotion } from '@/components/tv/states'
import { getTopic, type TopicKey } from '@/data/topics'
import { chatText, fillChat } from '@/data/chatText'

export type GapStatus = 0 | 1 | 2 // 0 — не разобрали, 1 — сомневаюсь, 2 — понял

/** Что фронтенд отправляет ИИ */
export type AskPayload =
  | {
      mode: 'teach'
      topic: TopicKey
      message: string // объяснение ученика
      gaps: GapStatus[] // текущая карта пробелов
      turn: number // номер хода (для выбора вопроса)
      lang: string
    }
  | {
      mode: 'catch'
      topic: TopicKey
      sentenceIndex: number // на какое предложение пересказа кликнул ученик
      sentence: string
      lang: string
    }

/** Контракт ответа бэкенда */
export interface AIResponse {
  text: string
  emotion: Emotion
  gapIndex?: number
  gapStatus?: GapStatus
  scoreDelta?: number
}

const USE_API = import.meta.env.VITE_USE_API === 'true'

export async function askAI(payload: AskPayload): Promise<AIResponse> {
  if (USE_API) {
    const r = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!r.ok) throw new Error(`API ${r.status}`)
    return r.json()
  }
  return payload.mode === 'teach' ? demoTeach(payload) : demoCatch(payload)
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/* ===== Демо: режим «Научи меня» ===== */
async function demoTeach(p: Extract<AskPayload, { mode: 'teach' }>): Promise<AIResponse> {
  const T = getTopic(p.topic)
  await wait(900) // имитация «думает»

  // Слишком короткое объяснение — ИИ просит подробнее
  if (p.message.trim().length < 15) {
    return { text: chatText(p.lang).vague, emotion: 'confused' }
  }

  // Ищем подтему по ключевым словам; длинное объяснение сразу даёт «понял»
  const low = p.message.toLowerCase()
  const hits = T.keys.map((ks, i) => (ks.some((k) => low.includes(k)) ? i : -1)).filter((i) => i >= 0)
  const question = T.questions[p.turn % T.questions.length]
  if (hits.length === 0) return { text: question, emotion: 'listening' }

  // Берём первую ещё не понятую подтему
  const gapIndex = hits.find((i) => p.gaps[i] < 2) ?? hits[0]
  const gapStatus = Math.min(2, p.gaps[gapIndex] + (p.message.length > 40 ? 2 : 1)) as GapStatus
  const learned = gapStatus === 2 && p.gaps[gapIndex] < 2

  return {
    text: question,
    emotion: learned ? 'understood' : 'listening',
    gapIndex,
    gapStatus,
    scoreDelta: learned ? 5 : 0,
  }
}

/* ===== Демо: режим «Поймай ошибку» ===== */
async function demoCatch(p: Extract<AskPayload, { mode: 'catch' }>): Promise<AIResponse> {
  const T = getTopic(p.topic)
  const s = T.lesson[p.sentenceIndex]
  await wait(150)
  if (!s.ok) return { text: fillChat(chatText(p.lang).caught, { x: s.why ?? '' }), emotion: 'proud', scoreDelta: 10 }
  // Ученик ошибся — подсказка, но не ответ
  return { text: fillChat(chatText(p.lang).correctSentence, { x: T.hint }), emotion: 'wink' }
}
