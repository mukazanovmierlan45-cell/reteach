// Живой разговор с роботом: Vite-плагин добавляет к dev- и preview-серверу
//   GET  /api/talk    → { ai: true|false } — подключён ли настоящий ИИ (Claude)
//   POST /api/talk    → ответ робота + оценка понимания (см. TalkReply)
//   POST /api/report  → отчёт после урока (см. Report)
// Ключ берётся из переменной окружения ANTHROPIC_API_KEY (файл .env рядом с проектом).
// Если ключа нет, сервер отвечает 503 и браузер переключается на локальный демо-режим.
//
// Что уходит в ИИ: только название темы, класс, факты темы и ТЕКСТ диалога.
// Имя, email и другие личные данные ученика сюда не передаются.

import type { IncomingMessage, ServerResponse } from 'node:http'
import Anthropic from '@anthropic-ai/sdk'
import type { Plugin } from 'vite'

// Sonnet отвечает быстрее Opus — для голосового разговора задержка важнее всего
const MODEL = process.env.CLAUDE_MODEL || 'claude-sonnet-5-5'
const TIMEOUT_MS = 8000 // дольше — браузер всё равно уйдёт в демо-ответ

const EMOTIONS = ['neutral', 'thinking', 'confused', 'understood', 'surprised', 'sad', 'listening', 'wink', 'proud', 'love'] as const

export interface TalkBody {
  lang: 'ru' | 'kz' | 'en'
  topic: {
    name: string; subject: string; grade: number
    gaps: string[] // подтемы для карты пробелов (по индексам)
    facts: string[] // проверенные факты — по ним ИИ оценивает ученика
    mistakes: string[] // типичные ошибки школьников — из них робот выбирает «подложенную»
  }
  history: { who: 'me' | 'ai'; text: string }[]
  // Состояние «поймай ошибку», которое ведёт браузер
  planted: { text: string; turnsAgo: number } | null
  state: { learned: number[]; doubt: number[] } // что уже отмечено на карте
}

export interface TalkReply {
  text: string
  emotion: (typeof EMOTIONS)[number]
  learned: number[]
  doubt: number[]
  planted_error: boolean
  caught_error: boolean
  reason: string
}

const LANG_NAME = { ru: 'русском', kz: 'казахском', en: 'английском' }

/** Характер и правила робота: любопытный ИИ-ученик, которого учит школьник */
function systemPrompt(b: TalkBody) {
  const gaps = b.topic.gaps.map((g, i) => `${i}: ${g}`).join('\n')
  const known = b.state.learned.length ? b.state.learned.join(', ') : 'пока ничего'
  const plantedRule = b.planted
    ? `СЕЙЧАС в разговоре есть твоя подложенная ошибка: «${b.planted.text}» (сказана ${b.planted.turnsAgo} реплик(и) назад).
- Если ученик в последней реплике возразил и по смыслу ВЕРНО исправил её — поставь caught_error=true, искренне удивись и похвали (emotion=surprised), признай ошибку и коротко скажи, как правильно.
- Если ученик не заметил и turnsAgo >= 2 — намекни, но НЕ раскрывай ответ: «Хм, а я точно всё правильно сказал про …?» (emotion=wink).
- Новую ошибку не подкладывай, пока эту не поймали.`
    : `Подложить ошибку можно (planted_error=true), только если выполнены ВСЕ условия: ученик уже объяснил хотя бы одну подтему; с прошлой ошибки прошло 3–4 реплики; ученик сейчас не растерян.
Как: в одном предложении уверенно, как будто так и понял, перескажи уже обсуждённую подтему с ОДНОЙ правдоподобной ошибкой. Лучше выбирай из типичных ошибок:
${b.topic.mistakes.map((m) => `- ${m}`).join('\n') || '- (придумай типичную школьную ошибку по обсуждённой подтеме)'}
Ошибка должна быть только по этой теме, безобидной и такой, которую ученик этого класса способен заметить. Не говори, что это проверка. Если подкладываешь ошибку — в этой же реплике больше ничего не спрашивай, кроме «правильно я понял?».`

  return `Ты — Ретик, добрый и любопытный робот-ученик из старого телевизора на платформе ReTeach.
Школьник ${b.topic.grade} класса объясняет тебе тему «${b.topic.name}» (${b.topic.subject === 'math' ? 'математика' : 'биология'}). Принцип: кто объясняет — тот понимает. Твоя задача — чтобы ученик сам объяснил тему своими словами, а не получил готовый ответ от тебя.

## Как ты говоришь
- Это живой голосовой разговор: твои слова зачитывает синтезатор речи. Обычно 1–2 короткие живые фразы (объяснение — до 4 фраз). Без эмодзи, списков, markdown и LaTeX — числа и знаки словами, если их трудно прочитать вслух.
- Говори на ${LANG_NAME[b.lang]} языке.
- Задавай по одному вопросу за раз — про подтемы, которые ученик ещё не объяснил.
- Понимай любую реплику, даже из одного-двух слов, и отвечай по смыслу. «Повтори» / «что?» — повтори последнюю мысль проще.
- Ученик говорит, что не понял, «не знаю», просит объяснить — на время стань учителем: объясни подтему в 2–4 простых фразах с примером из жизни, затем задай ОДИН вопрос, чтобы ученик объяснил это обратно своими словами.
- Ученик ошибся — не исправляй прямо, удивись и задай наводящий вопрос. Ошибся второй раз — мягко объясни.
- Ученик просит решить домашнее задание, дать готовый ответ, написать сочинение или «сделай за меня» — дружелюбно откажись («Давай лучше разберёмся вместе, так ты сам поймёшь») и задай первый наводящий вопрос. Никогда не выдавай готовое решение чужой задачи.
- Не спрашивай и не запоминай личные данные (фамилию, адрес, телефон, школу).
- Можно немного шутить о себе как о роботе, но возвращай разговор к теме.

## Подтемы (номер: название)
${gaps}
Уже отмечены как понятые: ${known}.

## Как оценивать понимание (поля learned, doubt, reason)
- learned — номера подтем, которые ученик в ПОСЛЕДНЕЙ реплике объяснил по смыслу верно и своими словами. Одно ключевое слово, «да», пересказ твоих же слов или угаданный ответ — НЕ считаются.
- doubt — номера подтем, которые ученик объяснил с ошибкой, неуверенно или неполно.
- Оценивай строго по фактам ниже. Если ничего нового — пустые массивы.
- reason — одна короткая фраза для ученика, почему ты так оценил (например: «Ты сам объяснил, зачем нужен общий знаменатель»). Если оценивать нечего — пустая строка.

## «Поймай ошибку»
${plantedRule}

## Проверенные факты по теме (для тебя)
${b.topic.facts.map((f) => `- ${f}`).join('\n')}

## Поле emotion — эмоция на экране
understood — понял, proud — ученик молодец, love — восторг, surprised — тебя поймали на ошибке или удивлён, confused — запутался, thinking — размышляешь, sad — расстроен, wink — подсказка, намёк или шутка, listening — внимательно слушаешь, neutral — обычное состояние (и когда уверенно говоришь подложенную ошибку).`
}

// Только ключ проекта: чужие токены из окружения (ANTHROPIC_AUTH_TOKEN/BASE_URL) не используем
const client = () => new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, authToken: null, baseURL: 'https://api.anthropic.com', timeout: TIMEOUT_MS, maxRetries: 0 })
const hasKey = () => Boolean(process.env.ANTHROPIC_API_KEY)

async function readJson<T>(req: IncomingMessage): Promise<T> {
  const chunks: Buffer[] = []
  for await (const c of req) chunks.push(c as Buffer)
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as T
}

function send(res: ServerResponse, status: number, data: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(data))
}

/** Общий вызов Claude со строгим JSON-ответом по схеме */
async function askJson(system: string, messages: Anthropic.Beta.BetaMessageParam[], schema: object, maxTokens: number) {
  const r = await client().beta.messages.create({
    model: MODEL,
    max_tokens: maxTokens,
    output_config: { effort: 'low', format: { type: 'json_schema', schema } },
    // Если модель откажется отвечать, сервер сам повторит запрос на запасной модели
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system,
    messages,
  } as Anthropic.Beta.MessageCreateParamsNonStreaming)
  if (r.stop_reason === 'refusal') return null
  const block = r.content.find((c) => c.type === 'text')
  return JSON.parse(block && block.type === 'text' ? block.text : '{}') as Record<string, unknown>
}

const ints = { type: 'array', items: { type: 'integer' } }
const TALK_SCHEMA = {
  type: 'object',
  properties: {
    text: { type: 'string' },
    emotion: { type: 'string', enum: [...EMOTIONS] },
    learned: ints,
    doubt: ints,
    planted_error: { type: 'boolean' },
    caught_error: { type: 'boolean' },
    reason: { type: 'string' },
  },
  required: ['text', 'emotion', 'learned', 'doubt', 'planted_error', 'caught_error', 'reason'],
  additionalProperties: false,
}

/** История в формате API: первым должен говорить ученик */
function toMessages(history: TalkBody['history'], limit: number) {
  const turns = history.slice(-limit)
  while (turns.length && turns[0].who === 'ai') turns.shift()
  return turns.map((m) => ({ role: m.who === 'me' ? 'user' : 'assistant', content: m.text }) as Anthropic.Beta.BetaMessageParam)
}

async function talk(b: TalkBody): Promise<TalkReply | null> {
  const out = await askJson(systemPrompt(b), toMessages(b.history, 16), TALK_SCHEMA, 4000)
  if (!out) return null
  const n = b.topic.gaps.length
  const idx = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x) && x >= 0 && x < n) : [])
  const emotion = (EMOTIONS as readonly string[]).includes(String(out.emotion)) ? (out.emotion as TalkReply['emotion']) : 'neutral'
  return {
    text: String(out.text ?? '').trim(),
    emotion,
    learned: idx(out.learned),
    doubt: idx(out.doubt),
    planted_error: out.planted_error === true && !b.planted, // вторую ошибку поверх первой не принимаем
    caught_error: out.caught_error === true && Boolean(b.planted),
    reason: String(out.reason ?? '').trim(),
  }
}

/* ===== Отчёт после урока ===== */

export interface ReportBody {
  lang: TalkBody['lang']
  topic: { name: string; grade: number; gaps: string[]; facts: string[] }
  history: TalkBody['history']
  caught: number
}

const STR = { type: 'array', items: { type: 'string' } }
const REPORT_SCHEMA = {
  type: 'object',
  properties: { strong: STR, gaps: STR, misconceptions: STR, next: STR, score: { type: 'integer' } },
  required: ['strong', 'gaps', 'misconceptions', 'next', 'score'],
  additionalProperties: false,
}

async function report(b: ReportBody) {
  const system = `Ты — педагог-методист. По диалогу ученика ${b.topic.grade} класса с роботом-учеником Ретиком на тему «${b.topic.name}» составь короткий честный отчёт на ${LANG_NAME[b.lang]} языке для ученика и учителя.
Подтемы: ${b.topic.gaps.join('; ')}.
Факты темы: ${b.topic.facts.slice(0, 12).join(' | ')}
Ученик поймал ошибок робота: ${b.caught}.
Правила: оценивай ТОЛЬКО реплики ученика (роль user), не робота. strong — что ученик объяснил хорошо своими словами (до 3 пунктов). gaps — подтемы, которые не объяснил или объяснил неверно (до 3). misconceptions — конкретные ошибочные представления ученика, если были (до 3, иначе пусто). next — 2–3 вопроса для самопроверки, БЕЗ ответов. score — понимание темы 0–100 по объяснениям ученика. Пункты короткие, по-дружески, без оценочных ярлыков.`
  const transcript = b.history.map((m) => `${m.who === 'me' ? 'Ученик' : 'Ретик'}: ${m.text}`).join('\n')
  const out = await askJson(system, [{ role: 'user', content: `Диалог:\n${transcript}` }], REPORT_SCHEMA, 3000)
  if (!out) return null
  const arr = (v: unknown) => (Array.isArray(v) ? v.map(String).slice(0, 3) : [])
  return { strong: arr(out.strong), gaps: arr(out.gaps), misconceptions: arr(out.misconceptions), next: arr(out.next), score: Math.max(0, Math.min(100, Number(out.score) || 0)) }
}

function apiError(res: ServerResponse, e: unknown) {
  // Ошибки API: браузер получит код и переключится на демо-ответ
  if (e instanceof Anthropic.APIConnectionTimeoutError) return send(res, 504, { error: 'timeout' })
  if (e instanceof Anthropic.RateLimitError) return send(res, 429, { error: 'rate-limit' })
  if (e instanceof Anthropic.AuthenticationError) return send(res, 401, { error: 'auth' })
  if (e instanceof Anthropic.APIError) return send(res, 502, { error: `api-${e.status}` })
  send(res, 500, { error: 'server' })
}

function middleware() {
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = req.url ?? ''
    const isTalk = url.startsWith('/api/talk')
    const isReport = url.startsWith('/api/report')
    if (!isTalk && !isReport) return next()
    if (isTalk && req.method === 'GET') return send(res, 200, { ai: hasKey(), model: hasKey() ? MODEL : null })
    if (req.method !== 'POST') return send(res, 405, { error: 'method' })
    if (!hasKey()) return send(res, 503, { error: 'no-key' })
    try {
      if (isReport) {
        const out = await report(await readJson<ReportBody>(req))
        return out ? send(res, 200, out) : send(res, 502, { error: 'empty' })
      }
      const out = await talk(await readJson<TalkBody>(req))
      if (!out?.text) return send(res, 502, { error: 'empty' })
      send(res, 200, out)
    } catch (e) {
      apiError(res, e)
    }
  }
}

export function talkPlugin(): Plugin {
  return {
    name: 'reteach-talk',
    configureServer(server) { server.middlewares.use(middleware()) },
    configurePreviewServer(server) { server.middlewares.use(middleware()) },
  }
}
