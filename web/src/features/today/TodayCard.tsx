import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { hud, act } from './store'
import { load, minutesLeft, plan, save, type PlanRow } from './plan'

const EASE = [0.32, 0.72, 0, 1] as const

function run(r: PlanRow) {
  const a = act()
  if (r.ref) a?.openFig?.(r.ref)
}

/** Karte „Heute“: die Termine des Tages aus dem Kalender, darüber die Lernserie. */
export function TodayCard() {
  const h = hud.use((s) => s.d)
  const host = document.getElementById('todayCard')
  const [mem, setMem] = useState(() => load(h?.sample ?? false))

  const res = useMemo(() => (h ? plan(h, mem.sample === h.sample ? mem : load(h.sample)) : null), [h, mem])
  // „noch … h“ läuft mit der Uhr mit
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(t)
  }, [])
  // Gezeigte Aufgaben für den Tag merken
  useEffect(() => {
    if (!res) return
    if (JSON.stringify(res.mem.shown.map((t) => t.id)) !== JSON.stringify(mem.shown.map((t) => t.id)) || res.mem.sample !== mem.sample) {
      setMem(res.mem)
      save(res.mem)
    }
  }, [res, mem])

  if (!host || !h || !res) return null
  const rows = res.rows
  const done = rows.filter((r) => r.done).length
  const left = minutesLeft(rows, now)

  const toggle = (r: PlanRow) => {
    if (r.auto) return
    const on = !mem.manual.includes(r.id)
    const m = { ...res.mem, manual: on ? [...mem.manual, r.id] : mem.manual.filter((x) => x !== r.id) }
    setMem(m)
    save(m)
    if (on) act()?.markLearned?.()
  }

  return createPortal(
    <div className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-3">
        <h3 className="m-0 text-[13px] font-medium text-muted-foreground">Heute, {h.name}</h3>
        <div className="flex items-center gap-2" title={`${h.streak.n} ${h.streak.n === 1 ? 'Tag' : 'Tage'} in Folge gelernt`}>
          <div className="flex gap-[3px]" aria-hidden="true">
            {h.streak.week.map((d, i) => (
              <span
                key={i}
                className={cn('size-[7px] rounded-full', d.on ? 'bg-foreground' : 'bg-muted', d.today && !d.on && 'ring-1 ring-foreground')}
              />
            ))}
          </div>
          <span className="text-xs font-medium tabular-nums">
            {h.streak.n} {h.streak.n === 1 ? 'Tag' : 'Tage'}
          </span>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="m-0 text-sm leading-relaxed text-foreground">
          Heute steht nichts zum Lernen im Kalender.
        </p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
          <AnimatePresence initial={false}>
            {rows.map((r) => (
              <motion.li
                key={r.id}
                layout
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.32, ease: EASE }}
                className={cn('group flex items-center gap-2.5 rounded-[10px] px-1.5 py-1 transition-colors', !r.done && 'hover:bg-muted')}
              >
                <button
                  type="button"
                  onClick={() => toggle(r)}
                  disabled={r.auto}
                  aria-pressed={r.done}
                  aria-label={r.done ? `${r.label}: erledigt` : `${r.label} abhaken`}
                  title={r.auto ? 'Von selbst erledigt' : r.done ? 'Wieder öffnen' : 'Abhaken'}
                  className={cn(
                    'grid size-5 flex-none cursor-pointer place-items-center rounded-full border-[1.5px] transition-[background-color,border-color] duration-300',
                    r.done ? 'border-foreground bg-foreground text-[#262a3d]' : 'border-input bg-transparent hover:border-foreground',
                    r.auto && 'cursor-default',
                  )}
                >
                  <AnimatePresence>
                    {r.done && (
                      <motion.span className="flex size-full items-center justify-center" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ type: 'spring', stiffness: 520, damping: 26 }}>
                        <Check className="size-3.5 flex-none" strokeWidth={3.2} aria-hidden="true" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </button>
                <button type="button" onClick={() => run(r)} title={r.meta} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-left font-[inherit]">
                  {r.zone && h.zones[r.zone] && <i className="size-1.5 flex-none rounded-full" style={{ background: `color-mix(in srgb, ${h.zones[r.zone].c} 68%, white)` }} />}
                  <span className={cn('min-w-0 flex-1 truncate text-[13px] font-medium transition-colors duration-300', r.done && 'text-muted-foreground line-through decoration-[color:var(--mute)]')}>{r.label}</span>
                  <span className="flex-none text-xs text-muted-foreground tabular-nums">{r.time}</span>
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      {rows.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <div className="h-1 overflow-hidden rounded-full bg-muted">
            <motion.div className="h-full rounded-full bg-foreground" animate={{ width: `${(done / rows.length) * 100}%` }} transition={{ duration: 0.5, ease: EASE }} />
          </div>
          <span className="text-xs text-muted-foreground">
            {done === rows.length ? 'Alles erledigt. Stark!' : `${done} von ${rows.length} erledigt${left ? ` · noch ${left >= 60 ? `${(left / 60).toLocaleString('de-DE', { maximumFractionDigits: 1 })} h` : `${left} Min.`}` : ''}`}
          </span>
        </div>
      )}
    </div>,
    host,
  )
}
