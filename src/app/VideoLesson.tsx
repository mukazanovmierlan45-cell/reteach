import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronLeft, ChevronRight, Lightbulb, Maximize2, Minimize2, Pause, Play, RotateCcw, X } from 'lucide-react'
import { TvAvatar } from '@/components/TvAvatar'
import type { Emotion } from '@/components/tv/states'
import { THEORY } from '@/data/theory'
import type { Topic } from '@/data/topics'
import { useLang, type Lang } from '@/lib/i18n'
import { prefetchSpeech, speak, stopSpeaking } from '@/lib/voice'
import { cn } from '@/lib/utils'

const TEXT = {
  ru: { title: 'Видеоурок', sub: 'Моушн-объяснение: Ретик рассказывает тему голосом', play: 'Смотреть', pause: 'Пауза', again: 'Ещё раз', topic: 'Тема', example: 'Разбор примера', remember: 'Запомни', test: 'Пройти тест', slide: 'Кадр', mistake: 'Найди ошибку', quiz: 'Проверь себя', outro: 'Твоя очередь!', grade: 'класс', fs: 'На весь экран', min: 'мин',
    // Фразы диктора
    vSaid: 'Внимание, я однажды сказал так', vWrong: 'Это ошибка', vQ: 'Вопрос.', vThink: 'Подумай пару секунд.', vAns: 'Правильный ответ —', letters: ['А', 'Б', 'В', 'Г'],
    vOutro: 'Вот и вся тема «{t}». А теперь стань учителем: объясни её мне своими словами. Я буду задавать вопросы!' },
  kz: { title: 'Бейнесабақ', sub: 'Моушн-түсіндірме: Ретик тақырыпты дауыспен айтады', play: 'Көру', pause: 'Кідірту', again: 'Қайта', topic: 'Тақырып', example: 'Мысалды талдау', remember: 'Есте сақта', test: 'Тест тапсыру', slide: 'Кадр', mistake: 'Қатені тап', quiz: 'Өзіңді тексер', outro: 'Сенің кезегің!', grade: 'сынып', fs: 'Толық экран', min: 'мин',
    vSaid: 'Назар аудар, мен бірде былай дедім', vWrong: 'Бұл — қате', vQ: 'Сұрақ.', vThink: 'Бірнеше секунд ойлан.', vAns: 'Дұрыс жауап —', letters: ['А', 'Ә', 'Б', 'В'],
    vOutro: '«{t}» тақырыбы осымен бітті. Енді мұғалім бол: оны маған өз сөзіңмен түсіндір. Мен сұрақ қоямын!' },
  en: { title: 'Video lesson', sub: 'Motion explainer: Retik tells the topic out loud', play: 'Watch', pause: 'Pause', again: 'Again', topic: 'Topic', example: 'Worked example', remember: 'Remember', test: 'Take the test', slide: 'Frame', mistake: 'Spot the mistake', quiz: 'Check yourself', outro: 'Your turn!', grade: 'grade', fs: 'Full screen', min: 'min',
    vSaid: 'Attention, I once said this', vWrong: 'This is a mistake', vQ: 'Question.', vThink: 'Think for a couple of seconds.', vAns: 'The right answer is', letters: ['A', 'B', 'C', 'D'],
    vOutro: "That's the whole topic “{t}”. Now be the teacher: explain it to me in your own words. I'll ask questions!" },
}

/* ===== Сценарий урока ===== */

type Kind = 'title' | 'section' | 'mistake' | 'example' | 'quiz' | 'remember' | 'outro'
/** Часть кадра: что сказать и какой текст подсвечивать (offset — сколько символов речи идёт до текста) */
interface Part { say: string; text: string; offset: number; pause?: number }
interface Slide { kind: Kind; kicker: string; title: string; icon: string; parts: Part[]; n?: number; quiz?: { options: string[]; answer: number } }

/** Текст для озвучки: формулы читаем словами, чтобы синтезатор не спотыкался */
const SYM: Record<Lang, { mul: string; div: string; minus: string; approx: string; le: string; ge: string; root: string; pi: string; sq: string }> = {
  ru: { mul: 'умножить на', div: 'разделить на', minus: 'минус', approx: 'примерно', le: 'меньше или равно', ge: 'больше или равно', root: 'корень из', pi: 'пи', sq: 'в квадрате' },
  kz: { mul: 'көбейту', div: 'бөлу', minus: 'алу', approx: 'шамамен', le: 'кіші немесе тең', ge: 'үлкен немесе тең', root: 'түбір', pi: 'пи', sq: 'квадрат' },
  en: { mul: 'times', div: 'divided by', minus: 'minus', approx: 'about', le: 'less than or equal to', ge: 'greater than or equal to', root: 'square root of', pi: 'pi', sq: 'squared' },
}
const spoken = (s: string, lang: Lang) => {
  const w = SYM[lang]
  return s
    .replace(/×|·/g, ` ${w.mul} `).replace(/ : /g, ` ${w.div} `).replace(/−/g, ` ${w.minus} `)
    .replace(/≈/g, ` ${w.approx} `).replace(/→/g, ', ').replace(/≤/g, ` ${w.le} `).replace(/≥/g, ` ${w.ge} `)
    .replace(/√/g, ` ${w.root} `).replace(/π/g, ` ${w.pi} `).replace(/²/g, ` ${w.sq} `).replace(/✓/g, '')
    .replace(/\s+/g, ' ').trim()
}

const part = (lead: string, text: string, pause?: number): Part => {
  const l = lead ? `${lead}. ` : ''
  return { say: l + text, text, offset: l.length, pause }
}

function script(topic: Topic, T: (typeof TEXT)['ru']): Slide[] {
  const th = THEORY[topic.id]
  const wrong = topic.lesson.find((l) => !l.ok)
  const L = T.letters
  return [
    { kind: 'title', kicker: `${T.topic} · ${topic.grade} ${T.grade}`, title: topic.name, icon: topic.emoji, parts: [part(topic.name, th.intro)] },
    ...topic.gaps.map((g, k): Slide => ({ kind: 'section', kicker: `${k + 1} / ${topic.gaps.length}`, title: g, icon: topic.emoji, n: k + 1, parts: [part(g, th.sections[k])] })),
    ...(wrong ? [{ kind: 'mistake' as const, kicker: T.mistake, title: T.mistake, icon: '🔍', parts: [
      part(T.vSaid, wrong.t, 1200),
      part(T.vWrong, wrong.why ?? ''),
    ] }] : []),
    { kind: 'example', kicker: T.example, title: T.example, icon: '🧩', parts: [part(T.example, th.example)] },
    ...topic.quiz.map((q, k): Slide => ({
      kind: 'quiz', kicker: `${T.quiz} · ${k + 1}/${topic.quiz.length}`, title: q.q, icon: '❓', quiz: { options: q.options, answer: q.answer },
      parts: [
        { say: `${T.vQ} ${q.q} ${q.options.map((o, i) => `${L[i]}: ${o}`).join('. ')}. ${T.vThink}`, text: q.q, offset: T.vQ.length + 1, pause: 2200 },
        part(`${T.vAns} ${q.options[q.answer]}`, q.explain),
      ],
    })),
    { kind: 'remember', kicker: T.remember, title: T.remember, icon: '💡', parts: [part(T.remember, th.remember)] },
    { kind: 'outro', kicker: T.outro, title: T.outro, icon: '🎓', parts: [part('', T.vOutro.replace('{t}', topic.name))] },
  ]
}

/* ===== Мелкие моушн-элементы ===== */

// Плавная «эппловская» кривая: быстрый старт, очень мягкая посадка
const EASE = [0.16, 1, 0.3, 1] as const

/**
 * Текст в стиле презентаций Apple: абзац целиком мягко выплывает снизу,
 * а прочитанные слова плавно «загораются» из серого в белый — без прыжков и размытия.
 */
function Kinetic({ text, upto, className }: { text: string; upto: number; className?: string }) {
  const words = useMemo(() => {
    let at = 0
    return text.split(' ').map((w) => { const s = at; at += w.length + 1; return { w, s } })
  }, [text])
  return (
    <motion.p
      key={text}
      className={cn('tracking-tight', className)}
      aria-label={text}
      initial={{ opacity: 0, y: 28 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.9, ease: EASE }}
    >
      {words.map(({ w, s }, i) => (
        <motion.span
          key={i}
          aria-hidden
          initial={false}
          animate={{ opacity: s <= upto ? 1 : 0.28 }}
          transition={{ duration: 0.6, ease: EASE }}
        >
          {w}{' '}
        </motion.span>
      ))}
    </motion.p>
  )
}

/** Заголовок: каждое слово выезжает снизу из-под «маски», как в keynote */
function Headline({ text, className, delay = 0.1 }: { text: string; className?: string; delay?: number }) {
  return (
    <h3 className={cn('tracking-tight', className)} aria-label={text}>
      {text.split(' ').map((w, i) => (
        <Fragment key={`${text}-${i}`}>
          <span aria-hidden className="inline-block overflow-hidden pb-[.08em] align-bottom">
            <motion.span className="inline-block" initial={{ y: '110%' }} animate={{ y: 0 }} transition={{ delay: delay + i * 0.07, duration: 0.9, ease: EASE }}>
              {w}
            </motion.span>
          </span>{' '}
        </Fragment>
      ))}
    </h3>
  )
}

// Формула из текста: самый длинный кусок вида «3 × 4 = 12» — его показываем крупно, по частям
const FORMULA = /[0-9a-zA-Zа-яё²√π().,%°]*[0-9xyab²√π][0-9a-zA-Zа-яё²√π().,%°]*(?:\s*[+\-−×·:=<>≤≥/≈→]\s*[0-9a-zA-Zа-яё²√π().,%°]+)+/gi
function findFormula(text: string) {
  const all = (text.match(FORMULA) ?? []).filter((m) => /\d/.test(m) && m.length <= 42)
  return all.sort((a, b) => b.length - a.length)[0]
}

// Картинки к биологии: корень слова → эмодзи
const ICONS: [string, string][] = [
  ['кислород', '🫧'], ['углекисл', '💨'], ['сердц', '❤️'], ['кров', '🩸'], ['лёгк', '🫁'], ['легк', '🫁'], ['мозг', '🧠'], ['нерв', '⚡'], ['нейрон', '⚡'],
  ['лист', '🍃'], ['корн', '🌱'], ['корен', '🌱'], ['цвет', '🌸'], ['плод', '🍎'], ['семя', '🌰'], ['семен', '🌰'], ['вод', '💧'], ['солн', '☀️'], ['свет', '💡'],
  ['клетк', '🔬'], ['микроскоп', '🔬'], ['бактер', '🦠'], ['микроб', '🦠'], ['вирус', '🦠'], ['гриб', '🍄'], ['рыб', '🐟'], ['птиц', '🐦'], ['перь', '🪶'], ['зуб', '🦷'],
  ['глаз', '👁️'], ['слух', '👂'], ['уши', '👂'], ['кост', '🦴'], ['скелет', '🦴'], ['мышц', '💪'], ['насеком', '🐞'], ['бабочк', '🦋'], ['пчел', '🐝'], ['пчёл', '🐝'], ['черв', '🪱'],
  ['дерев', '🌳'], ['лес', '🌲'], ['снег', '❄️'], ['зим', '❄️'], ['осен', '🍂'], ['весн', '🌷'], ['пищ', '🍽️'],
  ['витамин', '🍊'], ['почв', '🪨'], ['змея', '🐍'], ['змеи', '🐍'], ['ящериц', '🦎'], ['лягушк', '🐸'], ['земновод', '🐸'], ['звер', '🐻'], ['волк', '🐺'], ['молок', '🥛'], ['яйц', '🥚'],
  ['кож', '🖐️'], ['почк', '🫘'], ['желуд', '🫃'], ['кишечн', '🌀'], ['дыхан', '🌬️'], ['воздух', '🌬️'], ['облак', '☁️'], ['дожд', '🌧️'], ['ветер', '🍃'], ['моллюск', '🐚'],
  // Для малышей: бытовые слова из курса 1–4 класса
  ['яблок', '🍎'], ['груш', '🍐'], ['морков', '🥕'], ['капуст', '🥬'], ['помидор', '🍅'], ['огурц', '🥒'], ['огурец', '🥒'], ['картоф', '🥔'], ['слив', '🫐'], ['ягод', '🍓'],
  ['кошк', '🐱'], ['собак', '🐶'], ['коров', '🐄'], ['овц', '🐑'], ['коз', '🐐'], ['лошад', '🐴'], ['куриц', '🐔'], ['кур ', '🐔'], ['лиса', '🦊'], ['лисы', '🦊'], ['лису', '🦊'], ['заяц', '🐰'], ['зайц', '🐰'], ['белк', '🐿️'], ['ёж', '🦔'],
  ['утк', '🦆'], ['мяч', '⚽'], ['конфет', '🍬'], ['книг', '📚'], ['карандаш', '✏️'], ['ручк', '🖊️'], ['тетрад', '📓'], ['деньг', '🪙'], ['монет', '🪙'], ['купюр', '💵'], ['тенге', '🪙'],
  ['луна', '🌙'], ['луны', '🌙'], ['звезд', '⭐'], ['земл', '🌍'], ['мёд', '🍯'], ['хлеб', '🍞'], ['пшениц', '🌾'], ['мусор', '🗑️'], ['пластик', '🧴'], ['костёр', '🔥'], ['огонь', '🔥'], ['огня', '🔥'],
  ['дым', '🏭'], ['завод', '🏭'], ['машин', '🚗'], ['ромашк', '🌼'], ['подорожник', '🌿'], ['мухомор', '🍄'], ['камн', '🪨'], ['камен', '🪨'], ['часы', '🕒'], ['час ', '🕒'], ['календар', '📅'], ['недел', '📅'],
  ['паук', '🕷️'], ['ракообраз', '🦞'], ['кит', '🐋'], ['дельфин', '🐬'], ['медвед', '🐻'], ['олень', '🦌'], ['олени', '🦌'], ['верблюд', '🐫'], ['трав', '🌾'], ['гормон', '⚗️'], ['иммун', '🛡️'],
  // Английские и казахские слова — для уроков на en/kz
  ['apple', '🍎'], ['pear', '🍐'], ['carrot', '🥕'], ['cabbage', '🥬'], ['dog', '🐶'], ['cow', '🐄'], ['sheep', '🐑'], ['goat', '🐐'], ['horse', '🐴'],
  ['chicken', '🐔'], ['duck', '🦆'], ['fox', '🦊'], ['wolf', '🐺'], ['hare', '🐰'], ['rabbit', '🐰'], ['squirrel', '🐿️'], ['hedgehog', '🦔'], ['bear', '🐻'],
  ['bird', '🐦'], ['fish', '🐟'], ['frog', '🐸'], ['snake', '🐍'], ['lizard', '🦎'], ['butterfl', '🦋'], ['spider', '🕷️'], ['whale', '🐋'],
  ['ball', '⚽'], ['cand', '🍬'], ['sweet', '🍬'], ['book', '📚'], ['pencil', '✏️'], ['coin', '🪙'], ['money', '💰'], ['tenge', '🪙'], ['clock', '🕐'],
  ['sun', '☀️'], ['moon', '🌙'], ['earth', '🌍'], ['water', '💧'], ['tree', '🌳'], ['forest', '🌲'], ['flower', '🌸'], ['leaf', '🍃'], ['leaves', '🍃'],
  ['seed', '🌰'], ['fruit', '🍎'], ['mushroom', '🍄'], ['heart', '❤️'], ['blood', '🩸'], ['lung', '🫁'], ['brain', '🧠'], ['bone', '🦴'], ['tooth', '🦷'],
  ['eye', '👁️'], ['oxygen', '🫧'], ['cell', '🔬'], ['bacteri', '🦠'], ['snow', '❄️'], ['winter', '❄️'], ['honey', '🍯'], ['bread', '🍞'], ['fire', '🔥'],
  ['алма', '🍎'], ['алмұрт', '🍐'], ['сәбіз', '🥕'], ['қырыққабат', '🥬'], ['мысық', '🐱'], ['сиыр', '🐄'], ['қой', '🐑'], ['ешкі', '🐐'], ['жылқы', '🐴'],
  ['тауық', '🐔'], ['үйрек', '🦆'], ['түлкі', '🦊'], ['қасқыр', '🐺'], ['қоян', '🐰'], ['тиін', '🐿️'], ['кірпі', '🦔'], ['аю', '🐻'], ['құс', '🐦'], ['балық', '🐟'],
  ['бақа', '🐸'], ['жылан', '🐍'], ['кесірткі', '🦎'], ['көбелек', '🦋'], ['құмырсқа', '🐜'], ['өрмекші', '🕷️'], ['доп', '⚽'], ['кәмпит', '🍬'], ['кітап', '📚'],
  ['қарындаш', '✏️'], ['тиын', '🪙'], ['ақша', '💰'], ['теңге', '🪙'], ['көлік', '🚗'], ['сағат', '🕐'], ['күн', '☀️'], ['жұлдыз', '⭐'], ['жер', '🌍'],
  ['ағаш', '🌳'], ['орман', '🌲'], ['гүл', '🌸'], ['жапырақ', '🍃'], ['тамыр', '🌱'], ['тұқым', '🌰'], ['жеміс', '🍎'], ['саңырауқұлақ', '🍄'], ['жүрек', '❤️'],
  ['қан', '🩸'], ['өкпе', '🫁'], ['сүйек', '🦴'], ['тіс', '🦷'], ['көз', '👁️'], ['құлақ', '👂'], ['оттек', '🫧'], ['жасуша', '🔬'], ['бактери', '🦠'],
  ['қар', '❄️'], ['қыс', '❄️'], ['нан', '🍞'], 
]
function findIcons(text: string, fallback: string) {
  const low = text.toLowerCase()
  const out: string[] = []
  for (const [stem, ic] of ICONS) if (low.includes(stem) && !out.includes(ic)) out.push(ic)
  return out.length ? out.slice(0, 4) : [fallback]
}

/* ===== Картинки для 1–4 класса: дети ещё плохо читают, объясняем предметами ===== */

const POP = { type: 'spring', stiffness: 320, damping: 18 } as const

/** Ряд одинаковых предметов, появляются по одному (как будто считаем: раз, два, три…) */
function Things({ n, icon, from = 0, crossFrom, delay = 0 }: { n: number; icon: string; from?: number; crossFrom?: number; delay?: number }) {
  return (
    <div className="flex max-w-[15rem] flex-wrap justify-center gap-1">
      {Array.from({ length: n }, (_, i) => {
        const gone = crossFrom !== undefined && i >= crossFrom
        return (
          <motion.span
            key={i}
            className="relative text-3xl sm:text-4xl"
            initial={{ opacity: 0, scale: 0, y: -20 }}
            animate={{ opacity: gone ? 0.25 : 1, scale: 1, y: 0 }}
            transition={{ ...POP, delay: delay + (from + i) * 0.12, opacity: { delay: gone ? delay + 1.2 + (i - (crossFrom ?? 0)) * 0.15 : delay + (from + i) * 0.12 } }}
          >
            {icon}
            {gone && (
              <motion.span className="absolute inset-0 grid place-items-center text-2xl text-[#ff5d5d]" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...POP, delay: delay + 1.2 + (i - (crossFrom ?? 0)) * 0.15 }}>✕</motion.span>
            )}
          </motion.span>
        )
      })}
    </div>
  )
}

const Sign = ({ c, delay }: { c: string; delay: number }) => (
  <motion.span className="font-display text-4xl font-black text-mint sm:text-5xl" initial={{ opacity: 0, scale: 0.3 }} animate={{ opacity: 1, scale: 1 }} transition={{ ...POP, delay }}>{c}</motion.span>
)
const Num = ({ v, delay }: { v: string | number; delay: number }) => (
  <motion.span className="font-display text-2xl font-black text-white/90" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, duration: 0.6, ease: EASE }}>{v}</motion.span>
)

/** Ищем в тексте простой пример «a + b = c» / «a − b = c» / «a × b = c» с маленькими числами */
function simpleExample(text: string) {
  const m = text.match(/(\d+)\s*([+\-−×·])\s*(\d+)\s*=\s*(\d+)/)
  if (!m) return
  const a = +m[1], b = +m[3], c = +m[4], op = m[2]
  if (op === '+' && a + b === c && c <= 20 && c > 0) return { op: '+', a, b, c }
  if ((op === '-' || op === '−') && a - b === c && a <= 20) return { op: '−', a, b, c }
  if ((op === '×' || op === '·') && a * b === c && c <= 30 && a <= 6 && b <= 10) return { op: '×', a, b, c }
}

/** «4 яблока», «5 птиц» → столько же картинок */
function countedThing(text: string) {
  const re = /(\d+)\s+([a-zа-яёәғқңөұүһі]+)/gi
  for (const m of text.matchAll(re)) {
    const n = +m[1]
    if (n < 1 || n > 12) continue
    const ic = findIcons(m[2], '')[0]
    if (ic) return { n, icon: ic }
  }
}

/** Большая иллюстрация для младших классов */
function KidVisual({ topic, text }: { topic: Topic; text: string }) {
  const ex = topic.subject === 'math' ? simpleExample(text) : undefined
  const icon = findIcons(text, '')[0] || '🍎'
  const box = 'flex min-h-[190px] flex-col items-center justify-center gap-3 rounded-[2rem] bg-white/[.06] p-5 ring-1 ring-mint/20'

  if (ex?.op === '+') {
    return (
      <div className={box}>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Things n={ex.a} icon={icon} />
          <Sign c="+" delay={ex.a * 0.12 + 0.1} />
          <Things n={ex.b} icon={icon} from={ex.a + 2} />
        </div>
        <Sign c="=" delay={(ex.a + ex.b) * 0.12 + 0.5} />
        <Things n={ex.c} icon={icon} delay={(ex.a + ex.b) * 0.12 + 0.6} />
        <Num v={`${ex.a} + ${ex.b} = ${ex.c}`} delay={(ex.a + ex.b + ex.c) * 0.12 + 0.8} />
      </div>
    )
  }
  if (ex?.op === '−') {
    return (
      <div className={box}>
        <Things n={ex.a} icon={icon} crossFrom={ex.c} />
        <Num v={`${ex.a} − ${ex.b} = ${ex.c}`} delay={ex.a * 0.12 + 1.6} />
      </div>
    )
  }
  if (ex?.op === '×') {
    // Умножение — это ряды: a рядов по b предметов
    return (
      <div className={box}>
        <div className="grid gap-1">
          {Array.from({ length: ex.a }, (_, r) => (
            <div key={r} className="flex justify-center gap-1">
              <Things n={ex.b} icon={icon} from={r * ex.b} />
            </div>
          ))}
        </div>
        <Num v={`${ex.a} × ${ex.b} = ${ex.c}`} delay={ex.c * 0.12 + 0.4} />
      </div>
    )
  }
  const cnt = countedThing(text)
  if (cnt) {
    return (
      <div className={box}>
        <Things n={cnt.n} icon={cnt.icon} />
        <Num v={cnt.n} delay={cnt.n * 0.12 + 0.3} />
      </div>
    )
  }
  // Нет чисел — крупные картинки по словам из текста
  const icons = findIcons(text, topic.emoji)
  return (
    <div className={box}>
      <div className="flex flex-wrap items-center justify-center gap-5">
        {icons.map((ic, i) => (
          <motion.span
            key={`${ic}-${i}`}
            className="text-6xl sm:text-7xl"
            initial={{ opacity: 0, scale: 0.4, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: [0, -10, 0] }}
            transition={{ opacity: { delay: 0.15 + i * 0.25, duration: 0.6 }, scale: { ...POP, delay: 0.15 + i * 0.25 }, y: { delay: 1 + i * 0.3, duration: 2.6, repeat: Infinity, ease: 'easeInOut' } }}
          >
            {ic}
          </motion.span>
        ))}
      </div>
    </div>
  )
}

/** Картинка к варианту ответа для малышей: число → точки, слово → значок */
function OptionPic({ o }: { o: string }) {
  const n = /^\d+$/.test(o.trim()) ? +o : NaN
  if (n >= 1 && n <= 10) {
    return <span className="flex max-w-[6rem] flex-wrap justify-center gap-0.5">{Array.from({ length: n }, (_, i) => <span key={i} className="size-2.5 rounded-full bg-current opacity-80" />)}</span>
  }
  const ic = findIcons(o, '')[0]
  return ic ? <span className="text-4xl">{ic}</span> : null
}

/** Правая «иллюстрация» кадра: формула (математика) или летающие значки (биология) */
function Visual({ topic, text, n }: { topic: Topic; text: string; n?: number }) {
  const f = topic.subject === 'math' ? findFormula(text) : undefined
  if (f) {
    const tokens = f.split(/(\s*[+\-−×·:=<>≤≥/≈→]\s*)/).filter((x) => x.trim())
    return (
      <div className="flex min-h-[150px] flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-3xl bg-white/[.06] p-5 ring-1 ring-mint/20">
        {tokens.map((tk, i) => (
          <motion.span
            key={`${f}-${i}`}
            initial={{ opacity: 0, scale: 0.4, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ delay: 0.25 + i * 0.22, type: 'spring', stiffness: 260, damping: 16 }}
            className={cn('font-display text-3xl font-black sm:text-4xl', /^[+\-−×·:=<>≤≥/≈→]$/.test(tk.trim()) ? 'text-mint' : 'text-white')}
          >
            {tk.trim()}
          </motion.span>
        ))}
      </div>
    )
  }
  const icons = topic.subject === 'math' ? [topic.emoji] : findIcons(text, topic.emoji)
  return (
    <div className="relative flex min-h-[150px] items-center justify-center rounded-3xl bg-white/[.06] p-5 ring-1 ring-mint/20">
      {n && <span className="absolute top-3 left-4 font-pixel text-3xl text-mint/50">{String(n).padStart(2, '0')}</span>}
      <div className="flex flex-wrap items-center justify-center gap-4">
        {icons.map((ic, i) => (
          <motion.span
            key={`${ic}-${i}`}
            className="text-5xl sm:text-6xl"
            initial={{ opacity: 0, scale: 0, rotate: -30 }}
            animate={{ opacity: 1, scale: 1, rotate: 0, y: [0, -8, 0] }}
            transition={{ delay: 0.2 + i * 0.25, type: 'spring', stiffness: 220, damping: 12, y: { delay: 1 + i * 0.3, duration: 2.4, repeat: Infinity, ease: 'easeInOut' } }}
          >
            {ic}
          </motion.span>
        ))}
      </div>
    </div>
  )
}

/** Фон «экрана»: мягкие светящиеся пятна и сетка, медленно плывут */
function Backdrop({ kind }: { kind: Kind }) {
  const hue = kind === 'mistake' ? 'rgba(255,90,90,.18)' : kind === 'quiz' ? 'rgba(120,150,255,.18)' : kind === 'remember' ? 'rgba(255,200,80,.18)' : 'rgba(124,255,178,.16)'
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <motion.div className="absolute -top-1/3 -left-1/4 size-[70%] rounded-full blur-3xl" style={{ background: hue }} animate={{ x: [0, 60, 0], y: [0, 30, 0] }} transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }} />
      <motion.div className="absolute -right-1/4 -bottom-1/3 size-[60%] rounded-full blur-3xl" style={{ background: 'rgba(14,154,87,.2)' }} animate={{ x: [0, -50, 0], y: [0, -30, 0] }} transition={{ duration: 17, repeat: Infinity, ease: 'easeInOut' }} />
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.035)_1px,transparent_1px)] bg-[size:36px_36px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
      <div className="absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(255,255,255,.02)_0_1px,transparent_1px_3px)]" />
    </div>
  )
}

/* ===== Плеер ===== */

export function VideoLesson({ topic, onTest }: { topic: Topic; onTest: () => void }) {
  const { lang } = useLang()
  const T = TEXT[lang]
  const kid = topic.grade <= 4 // 1–4 класс: больше картинок, меньше текста
  const slides = useMemo(() => script(topic, T), [topic, T])
  const [idx, setIdx] = useState(0)
  const [stage, setStage] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [talking, setTalking] = useState(false)
  const [char, setChar] = useState(0)
  const [finished, setFinished] = useState(false)
  const [fs, setFs] = useState(false)
  const run = useRef(0) // токен отмены: старая озвучка не должна листать кадры
  const box = useRef<HTMLElement>(null)
  const s = slides[idx]
  const p = s.parts[Math.min(stage, s.parts.length - 1)]

  // Примерная длина урока: ~14 символов речи в секунду + паузы
  const minutes = Math.max(1, Math.round(slides.reduce((a, x) => a + x.parts.reduce((b, y) => b + y.say.length / 14 + (y.pause ?? 700) / 1000, 0), 0) / 60))

  const stop = () => { run.current++; stopSpeaking(); setTalking(false) }

  const playPart = (i: number, st: number) => {
    const id = ++run.current
    stopSpeaking()
    setIdx(i); setStage(st); setChar(0); setPlaying(true); setFinished(false)
    const sl = slides[i]
    const pt = sl.parts[st]
    // Заранее готовим только ближайшие реплики — не тратим кредиты голоса на весь урок сразу
    const ahead = slides.slice(i, i + 2).flatMap((x) => x.parts).map((x) => spoken(x.say, lang))
    prefetchSpeech(ahead, lang)
    speak(spoken(pt.say, lang), lang, {
      onStart: () => { if (id === run.current) setTalking(true) },
      // Озвучка идёт по «прочитанному» тексту, поэтому позицию переводим пропорционально
      onWord: (c) => { if (id === run.current) setChar(Math.max(0, (c / Math.max(1, spoken(pt.say, lang).length)) * pt.say.length - pt.offset)) },
      onEnd: () => {
        if (id !== run.current) return
        setTalking(false)
        setChar(pt.text.length)
        setTimeout(() => {
          if (id !== run.current) return
          if (st + 1 < sl.parts.length) playPart(i, st + 1)
          else if (i + 1 < slides.length) playPart(i + 1, 0)
          else { setPlaying(false); setFinished(true) }
        }, pt.pause ?? 700)
      },
    })
  }

  const toggle = () => {
    if (playing) { stop(); setPlaying(false) } else playPart(finished ? 0 : idx, finished ? 0 : stage)
  }
  const go = (i: number) => {
    if (i < 0 || i >= slides.length) return
    if (playing) playPart(i, 0)
    else { stop(); setIdx(i); setStage(0); setChar(0); setFinished(false) }
  }
  const toggleFs = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void box.current?.requestFullscreen?.().catch(() => {})
  }

  useEffect(() => {
    const on = () => setFs(document.fullscreenElement === box.current)
    document.addEventListener('fullscreenchange', on)
    return () => { document.removeEventListener('fullscreenchange', on); run.current++; stopSpeaking() }
  }, [])

  // Пока урок не запущен, текст виден целиком
  const upto = playing ? Math.min(char, p.text.length) : p.text.length
  const revealed = !playing || stage > 0 || finished // для «ошибки» и «вопроса»: второй этап
  const mood: Emotion = finished ? 'proud' : s.kind === 'mistake' ? (stage ? 'understood' : 'surprised') : s.kind === 'quiz' ? (stage ? 'proud' : 'thinking') : s.kind === 'remember' ? 'wink' : s.kind === 'outro' ? 'love' : 'neutral'

  let body: ReactNode
  if (s.kind === 'title') {
    body = (
      <div className="flex flex-col items-center text-center">
        <div className="relative grid size-32 place-items-center sm:size-40">
          <motion.div className="absolute inset-0 rounded-full border-2 border-dashed border-mint/40" animate={{ rotate: 360 }} transition={{ duration: 24, repeat: Infinity, ease: 'linear' }} />
          <motion.div className="absolute inset-4 rounded-full bg-mint/10" animate={{ scale: [1, 1.08, 1] }} transition={{ duration: 3, repeat: Infinity }} />
          <motion.span className="text-6xl sm:text-7xl" initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 12, delay: 0.15 }}>{s.icon}</motion.span>
        </div>
        <motion.p className="mt-4 text-xs font-bold tracking-[.3em] text-mint uppercase" initial={{ opacity: 0, letterSpacing: '.8em' }} animate={{ opacity: 1, letterSpacing: '.3em' }} transition={{ duration: 0.8 }}>{s.kicker}</motion.p>
        <Headline text={s.title} delay={0.3} className="mt-2 bg-[linear-gradient(180deg,#fff,rgba(255,255,255,.7))] bg-clip-text font-display text-4xl font-black text-transparent sm:text-6xl" />
        <Kinetic text={p.text} upto={upto} className="mt-5 max-w-2xl text-lg font-medium text-white sm:text-2xl" />
      </div>
    )
  } else if (s.kind === 'section' && kid) {
    // Младшие классы: сначала большая картинка, текст — вторым планом
    body = (
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <div className="flex items-center gap-3">
          <motion.span className="grid size-10 shrink-0 place-items-center rounded-full bg-mint font-display text-lg font-black text-fg" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={POP}>{s.n}</motion.span>
          <Headline text={s.title} className="font-display text-2xl font-extrabold sm:text-3xl" />
        </div>
        <KidVisual topic={topic} text={p.text} />
        <Kinetic text={p.text} upto={upto} className="text-base font-medium sm:text-lg" />
      </div>
    )
  } else if (s.kind === 'section') {
    body = (
      <div className="grid items-center gap-6 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div>
          <p className="text-xs font-bold tracking-widest text-mint/80 uppercase">{s.kicker}</p>
          <Headline text={s.title} className="mt-2 font-display text-3xl font-extrabold sm:text-4xl" />
          <motion.div className="mt-3 h-1 rounded-full bg-mint" initial={{ width: 0 }} animate={{ width: 64 }} transition={{ delay: 0.4, duration: 0.9, ease: EASE }} />
          <Kinetic text={p.text} upto={upto} className="mt-4 text-lg leading-relaxed font-medium sm:text-2xl" />
        </div>
        <Visual topic={topic} text={p.text} n={s.n} />
      </div>
    )
  } else if (s.kind === 'mistake') {
    const wrong = s.parts[0].text
    body = (
      <div className="mx-auto max-w-2xl">
        <p className="text-center text-xs font-bold tracking-widest text-[#ff8a8a] uppercase">🔍 {s.kicker}</p>
        {kid && (
          // Малышам понятнее жест: сначала «хм?», потом палец вниз
          <motion.div key={revealed ? 'no' : 'hm'} className="mt-2 text-center text-6xl" initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={POP}>
            {revealed ? '👎' : '🤔'}
          </motion.div>
        )}
        <div className="relative mt-4 rounded-3xl bg-white/[.07] p-5 text-xl ring-1 ring-white/10 sm:text-2xl">
          «{wrong}»
          {revealed && <motion.span className="absolute top-1/2 left-4 h-[3px] rounded bg-[#ff5d5d]" initial={{ width: 0 }} animate={{ width: 'calc(100% - 2rem)' }} transition={{ duration: 0.6 }} />}
          {revealed && <motion.span className="absolute -top-3 -right-3 grid size-10 place-items-center rounded-full bg-[#ff5d5d] text-white" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', delay: 0.4 }}><X className="size-5" /></motion.span>}
        </div>
        {stage > 0 || !playing ? (
          <motion.div className="mt-4 flex gap-3 rounded-3xl bg-mint/10 p-5 ring-1 ring-mint/30" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <Check className="mt-1 size-6 shrink-0 text-mint" />
            <Kinetic text={s.parts[1].text} upto={stage > 0 ? upto : s.parts[1].text.length} className="text-lg sm:text-xl" />
          </motion.div>
        ) : null}
      </div>
    )
  } else if (s.kind === 'example') {
    // Пример — по шагам: делим по «→», «:» и точкам
    const steps = p.text.split(/\s*→\s*|(?<=[.!?])\s+/).filter(Boolean)
    let acc = 0
    body = (
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-bold tracking-widest text-mint/80 uppercase">🧩 {s.kicker}</p>
        {kid && <div className="mt-4"><KidVisual topic={topic} text={p.text} /></div>}
        <div className="mt-4 grid gap-3">
          {steps.map((st, i) => {
            const start = acc; acc += st.length + 3
            const on = start <= upto
            return (
              <motion.div key={i} className="flex items-start gap-3" initial={false} animate={on ? { opacity: 1, y: 0 } : { opacity: 0.25, y: 12 }} transition={{ duration: 0.8, ease: EASE }}>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-mint font-bold text-fg">{i + 1}</span>
                <p className="rounded-2xl bg-white/[.07] px-4 py-2.5 text-lg ring-1 ring-white/10 sm:text-xl">{st}</p>
              </motion.div>
            )
          })}
        </div>
      </div>
    )
  } else if (s.kind === 'quiz' && s.quiz) {
    const q = s.quiz
    body = (
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-bold tracking-widest text-[#9fb4ff] uppercase">❓ {s.kicker}</p>
        <Headline text={s.title} className="mt-2 font-display text-2xl font-extrabold sm:text-3xl" />
        {kid && findIcons(s.title, '')[0] && (
          <div className="mt-3 flex gap-3 text-5xl">
            {findIcons(s.title, '').map((ic, i) => <motion.span key={i} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.15, duration: 0.8, ease: EASE }}>{ic}</motion.span>)}
          </div>
        )}
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {q.options.map((o, i) => {
            const ok = i === q.answer
            const show = stage > 0 || finished
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: show && !ok ? 0.35 : 1, y: 0, scale: show && ok ? 1.05 : 1 }}
                transition={{ delay: show ? 0 : 0.3 + i * 0.12, duration: 0.8, ease: EASE }}
                className={cn('flex items-center gap-3 rounded-2xl px-4 py-3 text-lg font-semibold ring-1 transition-colors', kid && 'flex-col justify-center py-4 text-center', show && ok ? 'bg-mint text-fg ring-mint' : 'bg-white/[.07] ring-white/15')}
              >
                {kid && <OptionPic o={o} />}
                <span className={cn('grid size-7 shrink-0 place-items-center rounded-full text-sm', show && ok ? 'bg-fg text-mint' : 'bg-white/15')}>{show && ok ? <Check className="size-4" /> : ['А', 'Б', 'В', 'Г'][i]}</span>
                {o}
              </motion.div>
            )
          })}
        </div>
        {/* Таймер «подумай» между вопросом и ответом */}
        {playing && stage === 0 && !talking && char >= p.text.length && (
          <motion.div className="mt-4 h-1.5 rounded-full bg-[#9fb4ff]" initial={{ width: '100%' }} animate={{ width: 0 }} transition={{ duration: (p.pause ?? 2000) / 1000, ease: 'linear' }} />
        )}
        {(stage > 0 || finished) && <Kinetic text={s.parts[1].text} upto={stage > 0 ? upto : 999} className="mt-5 text-lg text-white/90" />}
      </div>
    )
  } else if (s.kind === 'remember') {
    body = (
      <div className="flex flex-col items-center text-center">
        <motion.div className="relative grid size-24 place-items-center rounded-full bg-[#ffd35a]/15" animate={{ boxShadow: ['0 0 0 0 rgba(255,211,90,.5)', '0 0 0 28px rgba(255,211,90,0)'] }} transition={{ duration: 1.8, repeat: Infinity }}>
          <Lightbulb className="size-12 text-[#ffd35a]" />
        </motion.div>
        <p className="mt-4 text-xs font-bold tracking-[.3em] text-[#ffd35a] uppercase">{s.kicker}</p>
        <motion.div className="mt-3 max-w-2xl rounded-3xl bg-[linear-gradient(150deg,rgba(255,211,90,.18),rgba(255,211,90,.05))] px-6 py-5 ring-1 ring-[#ffd35a]/40" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 180, damping: 14 }}>
          <Kinetic text={p.text} upto={upto} className="font-display text-2xl font-extrabold sm:text-3xl" />
        </motion.div>
        {kid && <div className="mt-4 flex gap-4 text-5xl">{findIcons(p.text + ' ' + topic.name, topic.emoji).map((ic, i) => <motion.span key={i} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 + i * 0.15, duration: 0.8, ease: EASE }}>{ic}</motion.span>)}</div>}
      </div>
    )
  } else {
    body = (
      <div className="flex flex-col items-center text-center">
        <TvAvatar state="love" talking={talking} track={false} className="w-36 sm:w-44" />
        <Headline text={s.title} className="mt-3 font-display text-3xl font-black sm:text-5xl" />
        <Kinetic text={p.text} upto={upto} className="mt-3 max-w-2xl text-lg text-white/85" />
        <button onClick={() => { if (fs) void document.exitFullscreen(); stop(); setPlaying(false); onTest() }} className="mt-5 inline-flex items-center gap-2 rounded-full bg-mint px-6 py-3 font-semibold text-fg hover:bg-mint/85">
          ✅ {T.test}
        </button>
      </div>
    )
  }

  return (
    <section ref={box} className={cn('mb-6 overflow-hidden bg-fg text-white ring-1 ring-fg/10', fs ? 'flex h-full flex-col rounded-none' : 'rounded-[2rem]')}>
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4 sm:px-6">
        <div>
          <p className="flex items-center gap-2 font-display text-lg font-extrabold">🎬 {T.title} <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs font-semibold text-white/70">~{minutes} {T.min}</span></p>
          <p className="text-xs text-white/55">{T.sub}</p>
        </div>
        <span className="font-pixel text-lg text-mint glowtxt">{T.slide} {idx + 1}/{slides.length}</span>
      </div>

      {/* «Экран» урока */}
      <div className={cn('relative mx-3 mt-3 overflow-hidden rounded-[1.5rem] bg-[#0b1510] sm:mx-4', fs ? 'flex flex-1 items-center' : 'min-h-[340px] sm:min-h-[400px]')}>
        <Backdrop kind={s.kind} />
        <AnimatePresence mode="wait">
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.6, ease: EASE }}
            className="relative w-full p-5 pb-20 sm:p-10 sm:pb-24"
          >
            {body}
          </motion.div>
        </AnimatePresence>
        {s.kind !== 'outro' && (
          <TvAvatar state={mood} talking={talking} track={false} className="absolute right-3 bottom-3 w-16 sm:w-24" />
        )}
        {/* Субтитр-индикатор: кто говорит */}
        {talking && (
          <span className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-black/40 px-3 py-1 text-xs text-white/80 backdrop-blur">
            {[0, 1, 2].map((k) => <motion.span key={k} className="h-3 w-1 rounded bg-mint" animate={{ scaleY: [0.4, 1, 0.4] }} transition={{ duration: 0.6, repeat: Infinity, delay: k * 0.15 }} />)}
            Ретик
          </span>
        )}
      </div>

      {/* Управление */}
      <div className="flex flex-wrap items-center gap-3 px-4 py-4 sm:px-6">
        <button onClick={toggle} className="inline-flex items-center gap-2 rounded-full bg-mint px-5 py-2.5 font-semibold text-fg transition hover:bg-mint/85">
          {playing ? <><Pause className="size-4" /> {T.pause}</> : finished ? <><RotateCcw className="size-4" /> {T.again}</> : <><Play className="size-4" /> {T.play}</>}
        </button>
        <button onClick={() => go(idx - 1)} disabled={idx === 0} aria-label="Назад" className="rounded-full bg-white/10 p-2.5 hover:bg-white/20 disabled:opacity-30"><ChevronLeft className="size-4" /></button>
        <button onClick={() => go(idx + 1)} disabled={idx === slides.length - 1} aria-label="Далее" className="rounded-full bg-white/10 p-2.5 hover:bg-white/20 disabled:opacity-30"><ChevronRight className="size-4" /></button>
        {/* Таймлайн по кадрам: можно перейти к любому */}
        <div className="flex min-w-[140px] flex-1 gap-1">
          {slides.map((x, k) => (
            <button key={k} onClick={() => go(k)} title={x.title} aria-label={`${T.slide} ${k + 1}: ${x.title}`} className="h-2 flex-1 overflow-hidden rounded-full bg-white/15">
              <span
                className={cn('block h-full transition-all', x.kind === 'quiz' ? 'bg-[#9fb4ff]' : x.kind === 'mistake' ? 'bg-[#ff8a8a]' : 'bg-mint', k < idx || finished ? 'w-full' : k > idx ? 'w-0' : '')}
                style={k === idx && !finished ? { width: `${((stage + upto / Math.max(1, p.text.length)) / s.parts.length) * 100}%` } : undefined}
              />
            </button>
          ))}
        </div>
        <button onClick={toggleFs} aria-label={T.fs} title={T.fs} className="rounded-full bg-white/10 p-2.5 hover:bg-white/20">
          {fs ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
        </button>
      </div>
    </section>
  )
}
