import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { hud, act } from './store'
import { load, plan, save, type PlanRow } from './plan'

const EASE = [0.32, 0.72, 0, 1] as const

function run(r: PlanRow) {
  const a = act()
  if (r.kind === 'anki') a?.ankiQuiz?.()
  else if (r.kind === 'quiz' && r.ref) a?.quizNote?.(r.ref)
  else if (r.kind === 'note' && r.ref) a?.openNote?.(r.ref)
  else if (r.kind === 'fehler') a?.openTrain?.('fehler')
}

/** Karte „Heute“: Tagesplan mit bis zu vier Aufgaben, darüber die Lernserie. */
export function TodayCard() {
  const h = hud.use((s) => s.d)
  const host = document.getElementById('todayCard')
  const [mem, setMem] = useState(() => load(h?.sample ?? false))

  const res = useMemo(() => (h ? plan(h, mem.sample === h.sample ? mem : load(h.sample)) : null), [h, mem])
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
  const left = rows.filter((r) => !r.done).reduce((a, r) => a + r.min, 0)

  const toggle = (r: PlanRow) => {
    if (r.auto) return
    const on = !mem.manual.includes(r.id)
    const m = { ...res.mem, manual: on ? [...mem.manual, r.id] : mem.manual.filter((x) => x !== r.id) }
    setMem(m)
    save(m)
    if (on) act()?.markLearned?.()
  }

  return createPortal(
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <h3 className="m-0 text-[13px] font-medium text-muted-foreground">Heute, {h.name}</h3>
        <div className="flex items-center gap-2" title={`${h.streak.n} ${h.streak.n === 1 ? 'Tag' : 'Tage'} in Folge gelernt`}>
          <div className="flex gap-[3px]" aria-hidden="true">
            {h.streak.week.map((d, i) => (
              <span
                key={i}
                className={cn('size-[7px] rounded-full', d.on ? 'bg-primary' : 'bg-[#e5e5e5]', d.today && !d.on && 'ring-1 ring-primary ring-offset-1')}
              />
            ))}
          </div>
          <span className="text-xs font-medium tabular-nums">
            {h.streak.n} {h.streak.n === 1 ? 'Tag' : 'Tage'}
          </span>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="m-0 text-sm leading-relaxed text-[#404040]">
          Nichts Dringendes heute. Eine Runde bei {h.chef} hält alles frisch.
        </p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          <AnimatePresence initial={false}>
            {rows.map((r) => (
              <motion.li
                key={r.id}
                layout
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.32, ease: EASE }}
                className={cn('group flex items-center gap-3 rounded-[14px] px-2 py-2 transition-colors', !r.done && 'hover:bg-muted')}
              >
                <button
                  type="button"
                  onClick={() => toggle(r)}
                  disabled={r.auto}
                  aria-pressed={r.done}
                  aria-label={r.done ? `${r.label}: erledigt` : `${r.label} abhaken`}
                  title={r.auto ? 'Von selbst erledigt' : r.done ? 'Wieder öffnen' : 'Abhaken'}
                  className={cn(
                    'grid size-[22px] flex-none cursor-pointer place-items-center rounded-full border-[1.5px] transition-[background-color,border-color] duration-300',
                    r.done ? 'border-primary bg-primary text-primary-foreground' : 'border-[#d4d4d4] bg-card hover:border-primary',
                    r.auto && 'cursor-default',
                  )}
                >
                  <AnimatePresence>
                    {r.done && (
                      <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ type: 'spring', stiffness: 520, damping: 26 }}>
                        <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </button>
                <button type="button" onClick={() => run(r)} className="flex min-w-0 flex-1 cursor-pointer flex-col items-start border-0 bg-transparent p-0 text-left font-[inherit]">
                  <span className={cn('max-w-full truncate text-sm font-medium transition-colors duration-300', r.done && 'text-muted-foreground line-through decoration-[#a3a3a3]')}>{r.label}</span>
                  <span className="flex max-w-full items-center gap-1.5 truncate text-xs text-muted-foreground">
                    {r.zone && h.zones[r.zone] && <i className="size-1.5 flex-none rounded-full" style={{ background: h.zones[r.zone].c }} />}
                    <span className="truncate">{r.meta}</span>
                    <span className="flex-none">· {r.min} Min.</span>
                  </span>
                </button>
                {!r.done && <ChevronRight className="size-4 flex-none text-[#a3a3a3] opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      {rows.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <div className="h-1 overflow-hidden rounded-full bg-[#f0f0f0]">
            <motion.div className="h-full rounded-full bg-primary" animate={{ width: `${(done / rows.length) * 100}%` }} transition={{ duration: 0.5, ease: EASE }} />
          </div>
          <span className="text-xs text-muted-foreground">
            {done === rows.length ? 'Alles erledigt. Stark!' : `${done} von ${rows.length} erledigt · noch etwa ${left} Min.`}
          </span>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 border-t border-[#f0f0f0] pt-3">
        <Link onClick={() => act()?.openTrain?.('schema')}>Training</Link>
        <Link onClick={() => act()?.openChef?.()}>{h.chef}</Link>
        <Link onClick={() => act()?.openSek?.()}>
          {h.sek}
          {h.post ? ` · ${h.post} offen` : ''}
        </Link>
      </div>
    </div>,
    host,
  )
}

function Link({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-8 cursor-pointer rounded-full border border-border bg-card px-3 font-[inherit] text-[13px] font-medium text-foreground transition-colors hover:bg-muted"
    >
      {children}
    </button>
  )
}
