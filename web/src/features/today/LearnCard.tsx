import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { createStore } from '@/lib/store'
import { act } from './store'
import { ZoneIcon } from '@/components/ZoneIcon'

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

// Kurzform, damit der Name in der schmalen Karte ganz zu lesen ist
const SHORT: Record<string, string> = { oeff: 'Öff. Recht' }
const EASE = [0.32, 0.72, 0, 1] as const
const num = (n: number) => n.toLocaleString('de-DE', { maximumFractionDigits: 1 })
// Auf dunklem Glas: Bogen in der aufgehellten Raumfarbe, leere Spur neutral grau
const lite = (c: string) => `color-mix(in srgb, ${c} 68%, white)`
const TRACK = 'rgb(255 255 255 / .14)'

/** Karte „Lernstand“: ein Ring pro Rechtsgebiet, außen beginnend. Geschlossen heißt: alles sitzt. */
export function LearnCard() {
  const d = learn.use((s) => s.d)
  const host = document.getElementById('learnCard')
  if (!host || !d) return null
  const R = [72, 56, 40]
  return createPortal(
    <div className="flex flex-col gap-2">
      <h3 className="m-0 text-[13px] font-medium text-muted-foreground">Lernstand</h3>
      {d.locked ? (
        <p className="m-0 text-[13px] text-muted-foreground">Noch im Bau.</p>
      ) : (
        <div className="flex items-center gap-3">
          <svg
            width="92"
            height="92"
            viewBox="0 0 168 168"
            className="flex-none"
            role="img"
            aria-label={d.zones.map((z) => `${z.name} ${z.pct} Prozent`).join(', ')}
          >
            <g transform="rotate(-90 84 84)" fill="none" strokeWidth="13" strokeLinecap="round">
              {d.zones.slice(0, 3).map((z, i) => {
                const r = R[i]
                const C = 2 * Math.PI * r
                return (
                  <g key={z.id}>
                    <circle cx="84" cy="84" r={r} style={{ stroke: TRACK }} />
                    <motion.circle
                      cx="84"
                      cy="84"
                      r={r}
                      stroke={lite(z.c)}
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
          <ul className="m-0 flex min-w-0 flex-1 list-none flex-col gap-1.5 p-0">
            {d.zones.map((z) => (
              <li key={z.id} className="min-w-0">
                <button
                  type="button"
                  onClick={(e) => act()?.openRaum?.(z.id, e.detail === 0)}
                  title={`${z.name}: ${z.sitzt} sitzen, ${z.gelernt} gelernt, ${z.gelesen} gelesen von ${z.n} ${z.n === 1 ? 'Akte' : 'Akten'}`}
                  aria-label={`${z.name}, ${z.pct} Prozent. Raum öffnen`}
                  className="-mx-1 flex w-[calc(100%+8px)] min-w-0 cursor-pointer items-center gap-2 rounded-full border-0 bg-transparent px-1 py-0 text-left text-foreground transition-colors hover:bg-muted"
                >
                  <ZoneIcon zone={z.id} color={lite(z.c)} size="s" glass />
                  <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{SHORT[z.id] ?? z.name}</span>
                  <span className="flex-none text-[13px] font-semibold tabular-nums">{z.pct} %</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {d.hours && (
        <p className="m-0 text-xs text-muted-foreground">
          Diese Woche {num(d.hours.act)} h gelernt{d.hours.goal > 0 && `, ${num(d.hours.goal)} h geplant`}
        </p>
      )}
    </div>,
    host,
  )
}
