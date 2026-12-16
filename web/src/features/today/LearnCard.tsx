import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { createStore } from '@/lib/store'

interface Zone {
  id: string
  name: string
  c: string
  pct: number
  n: number
  sitzt: number
  gelernt: number
  gelesen: number
  due: number
}
interface Learn {
  locked: boolean
  isCur: boolean
  floor: number
  zones: Zone[]
  hours: { act: number; goal: number } | null
}
declare global {
  interface Window {
    __jtLearn?: Learn
  }
}
const learn = createStore<{ d: Learn | null }>({ d: window.__jtLearn ?? null })
window.addEventListener('jt:learn', (e) => learn.set({ d: (e as CustomEvent<Learn>).detail }))

const EASE = [0.32, 0.72, 0, 1] as const
const num = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 })
/** Helle Ringfarbe zur Gebietsfarbe für die leere Spur */
const track = (c: string) => `color-mix(in srgb, ${c} 16%, white)`

/** Karte „Lernstand“: ein Ring pro Rechtsgebiet, außen beginnend. Geschlossen heißt: alles sitzt. */
export function LearnCard() {
  const d = learn.use((s) => s.d)
  const host = document.getElementById('learnCard')
  if (!host || !d) return null
  const R = [72, 56, 40]
  return createPortal(
    <div className="flex flex-col gap-3">
      <h3 className="m-0 text-[13px] font-medium text-muted-foreground">Lernstand</h3>
      {d.locked ? (
        <p className="m-0 text-[13px] text-muted-foreground">Noch im Bau.</p>
      ) : (
        <div className="flex items-center gap-5">
          <svg
            width="164"
            height="164"
            viewBox="0 0 168 168"
            className="flex-none"
            role="img"
            aria-label={d.zones.map((z) => `${z.name} ${z.pct} Prozent`).join(', ')}
          >
            <g transform="rotate(-90 84 84)" fill="none" strokeWidth="12" strokeLinecap="round">
              {d.zones.slice(0, 3).map((z, i) => {
                const r = R[i]
                const C = 2 * Math.PI * r
                return (
                  <g key={z.id}>
                    <circle cx="84" cy="84" r={r} style={{ stroke: track(z.c) }} />
                    <motion.circle
                      cx="84"
                      cy="84"
                      r={r}
                      stroke={z.c}
                      strokeDasharray={C}
                      initial={{ strokeDashoffset: C }}
                      animate={{ strokeDashoffset: C * (1 - Math.max(z.pct, z.pct > 0 ? 1.5 : 0) / 100) }}
                      transition={{ duration: 0.9, delay: 0.1 + i * 0.08, ease: EASE }}
                    />
                  </g>
                )
              })}
            </g>
          </svg>
          <ul className="m-0 flex min-w-0 flex-1 list-none flex-col gap-2.5 p-0">
            {d.zones.map((z) => (
              <li key={z.id} className="flex min-w-0 flex-col" title={`${z.sitzt} sitzen, ${z.gelernt} gelernt, ${z.gelesen} gelesen von ${z.n} Akten`}>
                <span className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                  <i className="size-2 flex-none rounded-full" style={{ background: z.c }} />
                  <span className="truncate">{z.name}</span>
                </span>
                <span className="flex items-baseline gap-2">
                  <span className="text-[20px] font-semibold tracking-[-0.02em] tabular-nums">{z.pct} %</span>
                  {z.due > 0 && <span className="text-xs text-muted-foreground">{z.due} Karten fällig</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {d.hours && (
        <p className="m-0 border-t border-[#f0f0f0] pt-3 text-xs text-muted-foreground">
          {num(d.hours.act)} von {num(d.hours.goal)} h Lernzeit diese Woche
        </p>
      )}
    </div>,
    host,
  )
}
