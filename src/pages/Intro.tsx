import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { SkipForward, Volume2, VolumeX } from 'lucide-react'
import { useLang } from '@/lib/i18n'

const TEXT = {
  ru: { skip: 'Пропустить', sound: 'Включить звук', next: 'Дальше — знакомство' },
  kz: { skip: 'Өткізіп жіберу', sound: 'Дыбысты қосу', next: 'Әрі қарай — танысу' },
  en: { skip: 'Skip', sound: 'Turn sound on', next: 'Next — getting to know you' },
}

/** Видео «о нас», озвученное голосом Ретика. После него (или по кнопке «Пропустить») — знакомство /start */
export default function Intro() {
  const { lang } = useLang()
  const T = TEXT[lang]
  const navigate = useNavigate()
  const video = useRef<HTMLVideoElement>(null)
  const [progress, setProgress] = useState(0)
  const [muted, setMuted] = useState(false)

  const next = () => navigate('/start', { replace: true })

  useEffect(() => {
    const v = video.current
    if (!v) return
    // Клик по «Начать» разрешает звук; если браузер всё же запретил — играем без звука и предлагаем включить
    v.play().catch(() => {
      v.muted = true
      setMuted(true)
      void v.play().catch(() => {})
    })
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') next() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const unmute = () => {
    const v = video.current
    if (!v) return
    v.muted = false
    setMuted(false)
    void v.play()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black">
      <video
        ref={video}
        src={lang === 'ru' ? '/intro.mp4' : `/intro-${lang}.mp4`}
        playsInline
        preload="auto"
        className="h-full w-full object-contain"
        onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime / (e.currentTarget.duration || 1))}
        onEnded={next}
        onError={next}
      />

      {/* Кнопки поверх видео */}
      <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-3 p-4 sm:p-6">
        {muted ? (
          <button onClick={unmute} className="inline-flex items-center gap-2 rounded-full bg-mint px-4 py-2 text-sm font-semibold text-fg shadow-lg">
            <VolumeX className="size-4" /> {T.sound}
          </button>
        ) : (
          <span className="inline-flex items-center gap-2 text-xs text-white/50"><Volume2 className="size-4" /></span>
        )}
        <button
          onClick={next}
          autoFocus
          className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-mint"
        >
          {T.skip} <SkipForward className="size-4" />
        </button>
      </div>

      {/* Прогресс видео */}
      <div className="absolute inset-x-0 bottom-0 h-1 bg-white/10" aria-hidden>
        <div className="h-full bg-mint" style={{ width: `${progress * 100}%` }} />
      </div>
      <span className="sr-only">{T.next}</span>
    </div>
  )
}
