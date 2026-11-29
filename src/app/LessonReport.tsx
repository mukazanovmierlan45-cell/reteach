// Отчёт после разговора с Ретиком: понимание темы, карта пробелов, пойманные ошибки,
// вопросы для самопроверки. Кнопка «Скачать / показать учителю» печатает его в PDF.

import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { Check, CircleHelp, Printer, RotateCcw, Search, Sparkles, X } from 'lucide-react'
import type { Topic } from '@/data/topics'
import { useLang } from '@/lib/i18n'
import { S, type GapState, type Report } from '@/lib/session'
import { cn } from '@/lib/utils'

interface Props {
  topic: Topic
  gaps: GapState
  caught: string[] // ошибки робота, которые ученик поймал
  make: () => Promise<{ report: Report; byAi: boolean }>
  onClose: () => void
  onAgain: () => void
}

export function LessonReport({ topic, gaps, caught, make, onClose, onAgain }: Props) {
  const { lang } = useLang()
  const s = S[lang]
  const [data, setData] = useState<{ report: Report; byAi: boolean } | null>(null)

  // Отчёт строим один раз при открытии
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void make().then(setData) }, [])

  const List = ({ title, items, icon, tone }: { title: string; items: string[]; icon: React.ReactNode; tone: string }) =>
    items.length ? (
      <section className="report-card rounded-3xl bg-white/[.06] p-5">
        <h3 className={cn('mb-3 flex items-center gap-2 font-semibold', tone)}>{icon} {title}</h3>
        <ul className="space-y-2 text-white/85">{items.map((x) => <li key={x} className="leading-snug">• {x}</li>)}</ul>
      </section>
    ) : null

  return (
    <div id="lesson-report" className="relative flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-8 sm:px-8">
      <div className="mx-auto w-full max-w-3xl">
        <header className="mb-6 flex items-start justify-between gap-4 pt-2">
          <div>
            <p className="text-sm text-white/50">{topic.emoji} {topic.name} · {new Date().toLocaleDateString()}</p>
            <h2 className="font-display text-3xl font-extrabold">{s.report}</h2>
            <p className="text-white/55">{s.reportSub}</p>
          </div>
          <button onClick={onClose} className="no-print flex size-10 shrink-0 items-center justify-center rounded-full bg-white/10 hover:bg-white/20" aria-label={s.close}>
            <X className="size-5" />
          </button>
        </header>

        {!data ? (
          <p className="py-16 text-center text-white/60" aria-live="polite">{s.making}</p>
        ) : (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            {/* Итоговая оценка понимания */}
            <section className="report-card flex flex-wrap items-center gap-6 rounded-3xl bg-white/[.06] p-5">
              <div className="relative size-28 shrink-0">
                <svg viewBox="0 0 36 36" className="size-full -rotate-90" aria-hidden>
                  <circle cx="18" cy="18" r="15.9" fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="3" />
                  <motion.circle cx="18" cy="18" r="15.9" fill="none" stroke="#7CFFB2" strokeWidth="3" strokeLinecap="round"
                    strokeDasharray="100 100" initial={{ strokeDashoffset: 100 }} animate={{ strokeDashoffset: 100 - data.report.score }} transition={{ duration: 1.2, ease: 'easeOut' }} />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center font-pixel text-4xl text-mint">{data.report.score}</span>
              </div>
              <div className="min-w-0 flex-1 space-y-3">
                <p className="font-semibold">{s.score}</p>
                {/* Карта пробелов */}
                <div className="flex flex-wrap gap-1.5">
                  {topic.gaps.map((g, i) => (
                    <span key={g} className={cn('rounded-full px-2.5 py-1 text-xs', gaps[i] === 2 ? 'bg-mint/20 text-mint' : gaps[i] === 1 ? 'bg-[#FFD447]/20 text-[#FFD447]' : 'bg-white/5 text-white/40')}>
                      {g} — {s.status[gaps[i] ?? 0]}
                    </span>
                  ))}
                </div>
                <p className="inline-flex items-center gap-2 rounded-full bg-[#FFD447]/15 px-3 py-1 text-sm text-[#FFD447]">
                  <Search className="size-4" /> {s.caughtLbl}: {caught.length}
                </p>
              </div>
            </section>

            <div className="grid gap-4 sm:grid-cols-2">
              <List title={s.strong} items={data.report.strong} icon={<Check className="size-4" />} tone="text-mint" />
              <List title={s.gaps} items={data.report.gaps} icon={<RotateCcw className="size-4" />} tone="text-[#FFD447]" />
              <List title={s.mis} items={data.report.misconceptions} icon={<CircleHelp className="size-4" />} tone="text-[#FF6FA0]" />
              <List title={s.next} items={data.report.next} icon={<Sparkles className="size-4" />} tone="text-[#6FB8FF]" />
            </div>

            <p className="text-xs text-white/40">{data.byAi ? s.byAi : s.byDemo}</p>

            <div className="no-print flex flex-wrap gap-3 pt-2">
              <button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-full bg-mint px-5 py-3 font-bold text-fg hover:scale-[1.02]">
                <Printer className="size-4" /> {s.print}
              </button>
              <button onClick={onAgain} className="inline-flex items-center gap-2 rounded-full bg-white/10 px-5 py-3 font-semibold hover:bg-white/20">
                <RotateCcw className="size-4" /> {s.again}
              </button>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  )
}
