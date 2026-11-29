// Переводит все темы (уроки, тесты, теорию) на казахский и английский через Claude.
// Запуск: node scripts/translate-topics.mjs <ru.json>
//   ru.json — выгрузка из scripts/dump-topics.ts (собрать rolldown'ом).
// Результат: src/data/i18n/kz.json и en.json. Уже переведённые темы пропускаются,
// так что скрипт можно перезапускать без повторной оплаты.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import Anthropic from '@anthropic-ai/sdk'

// Ключ берём только из .env проекта (в окружении может быть чужой токен), не печатая его
const ENV = {}
for (const line of readFileSync('.env', 'utf8').split(String.fromCharCode(10))) {
  const m = line.trim().match(/^([A-Z_]+)=(.*)$/)
  if (m) ENV[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
}

delete process.env.ANTHROPIC_AUTH_TOKEN
delete process.env.ANTHROPIC_BASE_URL
if (!ENV.ANTHROPIC_API_KEY) throw new Error('В .env нет ANTHROPIC_API_KEY')

const MODEL = 'claude-sonnet-5-5'
const OUT = 'src/data/i18n'
const client = new Anthropic({ apiKey: ENV.ANTHROPIC_API_KEY, authToken: null, baseURL: 'https://api.anthropic.com' })
const src = JSON.parse(readFileSync(process.argv[2], 'utf8'))
mkdirSync(OUT, { recursive: true })
const load = (l) => (existsSync(`${OUT}/${l}.json`) ? JSON.parse(readFileSync(`${OUT}/${l}.json`, 'utf8')) : {})
const done = { kz: load('kz'), en: load('en') }
const save = () => { for (const l of ['kz', 'en']) writeFileSync(`${OUT}/${l}.json`, JSON.stringify(done[l], null, 1)) }

// Компактная форма темы: только текст, без номеров ответов и флагов
const pack = ({ topic: t, theory: th }) => ({
  name: t.name,
  gaps: t.gaps.map((g, i) => [g, t.keys[i]]),
  questions: t.questions,
  lesson: t.lesson.map((s) => (s.ok ? [s.t] : [s.t, s.why])),
  hint: t.hint,
  quiz: t.quiz.map((q) => [q.q, q.options, q.explain]),
  theory: th,
})

const SYSTEM = `You translate school lessons (grades 1–8, math and biology) from Russian for a learning app in Kazakhstan.
Return ONLY a JSON object {"kz": <topic>, "en": <topic>} with exactly the same structure, array lengths and order as the input.
- "kz": natural, correct Kazakh (Cyrillic) as in Kazakhstan school textbooks; use standard Kazakh school terminology.
- "en": natural school English.
- Keep numbers, formulas, math symbols (× : − ² √ ≠ < > =), units and emoji. Translate units naturally (см → см in kz, cm in en; кг → кг / kg).
- Lesson items: [sentence] or [sentence, explanation]. The sentence with an explanation contains a deliberate mistake — keep that mistake exactly as wrong as in the original, do not fix it.
- quiz items: [question, options[], explanation]. Keep options in the same order (the correct answer index must stay valid). Translate options like "Да"/"Нет" too.
- gaps items: [subtopic name, keys[]]. keys are short lowercase word STEMS in the target language used for substring matching of a student's free answer (e.g. en "multipl", "factor"; kz "көбейт", "көбейткіш"). Give 3–6 stems; keep symbols like "×", "x²", "90" as is.
- questions are naive questions from a curious AI pupil — keep the friendly tone.
No comments, no markdown, only JSON.`

async function translate(item) {
  const msg = await client.messages
    .stream({
      model: MODEL,
      max_tokens: 16000,
      thinking: { type: 'between_tools' },
      output_config: { effort: 'low' },
      system: SYSTEM,
      messages: [{ role: 'user', content: JSON.stringify(pack(item)) }],
    })
    .finalMessage()
  const text = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('')
  const json = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
  check(pack(item), json.kz)
  check(pack(item), json.en)
  return { json, usage: msg.usage }
}

// Проверяем, что структура совпала (иначе номера ответов съедут)
function check(a, b) {
  const same = (x, y) => Array.isArray(x) && Array.isArray(y) && x.length === y.length
  if (!b || typeof b.name !== 'string') throw new Error('нет name')
  for (const k of ['gaps', 'questions', 'lesson', 'quiz']) if (!same(a[k], b[k])) throw new Error('длина ' + k)
  a.lesson.forEach((s, i) => { if (s.length !== b.lesson[i].length) throw new Error('lesson ' + i) })
  a.quiz.forEach((q, i) => { if (!same(q[1], b.quiz[i][1])) throw new Error('options ' + i) })
  if (!same(a.theory.sections, b.theory?.sections)) throw new Error('theory')
}

const todo = src.filter((x) => !done.kz[x.id] || !done.en[x.id])
console.log('осталось тем:', todo.length)
let inTok = 0, outTok = 0, n = 0
async function worker() {
  while (todo.length) {
    const item = todo.shift()
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const { json, usage } = await translate(item)
        done.kz[item.id] = json.kz
        done.en[item.id] = json.en
        inTok += usage.input_tokens; outTok += usage.output_tokens
        save()
        console.log(++n, item.id, 'ok')
        break
      } catch (e) {
        console.log(item.id, 'ошибка, попытка', attempt, String(e.message || e).slice(0, 120))
      }
    }
  }
}
await Promise.all(Array.from({ length: 6 }, worker))
console.log(`токены: вход ${inTok}, выход ${outTok}, ≈ $${((inTok * 2 + outTok * 10) / 1e6).toFixed(2)}`)
