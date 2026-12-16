import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { hud, act } from './store'

/** Karte „Wackelig“: die fünf Akten, bei denen sich Abfragen gerade am meisten lohnt. */
export function WeakCard() {
  const h = hud.use((s) => s.d)
  const host = document.getElementById('weakCard')
  if (!host || !h || h.locked || !h.weak.length) return null
  return createPortal(
    <div className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="m-0 text-[13px] font-medium text-muted-foreground">Wackelig</h3>
        <span className="text-xs text-muted-foreground">hier lohnt sich Abfragen</span>
      </div>
      <ul className="m-0 flex list-none flex-col p-0">
        {h.weak.map((w, i) => (
          <motion.li key={w.title} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: i * 0.04, ease: [0.32, 0.72, 0, 1] }}>
            <button
              type="button"
              onClick={() => act()?.quizNote?.(w.title)}
              title={`${w.title}: ${w.why.join(', ')}`}
              className="group flex w-full cursor-pointer items-center gap-3 rounded-[12px] border-0 bg-transparent px-2 py-1.5 text-left font-[inherit] transition-colors hover:bg-muted"
            >
              <i className="size-2 flex-none rounded-full" style={{ background: (w.zone && h.zones[w.zone]?.c) || '#a3a3a3' }} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-medium">{w.title}</span>
                <span className="truncate text-xs text-muted-foreground">{w.why.join(' · ')}</span>
              </span>
              <span className="flex-none rounded-full bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground opacity-0 transition-opacity group-hover:opacity-100">Abfragen</span>
            </button>
          </motion.li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => act()?.quizWeak?.()}
        className="h-9 cursor-pointer rounded-full border-0 bg-primary font-[inherit] text-[13px] font-medium text-primary-foreground transition-[filter] hover:brightness-110"
      >
        Alle {h.weak.length} mit {h.chef} abfragen
      </button>
    </div>,
    host,
  )
}
