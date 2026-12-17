import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, Reorder, useDragControls } from 'motion/react'
import { GripVertical, SlidersHorizontal } from 'lucide-react'

/**
 * Nina sucht sich aus, welche Karten auf der Karte schweben, auf welcher Seite
 * (links oder rechts) und in welcher Reihenfolge. Die Karten selbst bleiben, wo
 * sie gezeichnet werden (Legacy oder React). Hier wird nur die Spalte (#hudL
 * oder #hudR), die Reihenfolge (CSS order) und die Sichtbarkeit gesetzt.
 * Gespeichert wird unter kanzlei.widgets, damit es mit in daten.json landet.
 */
const ALL = [
  { id: 'next', name: 'Nächste Klausur', hint: 'Countdown und Semesterfortschritt' },
  { id: 'todayCard', name: 'Heute', hint: 'Plan für heute und Lernserie' },
  { id: 'quoteCard', name: 'Spruch des Tages', hint: 'Derselbe Spruch wie beim Start' },
  { id: 'learnCard', name: 'Lernstand', hint: 'Ringe pro Rechtsgebiet und Lernzeit' },
] as const
type Id = (typeof ALL)[number]['id']
type Side = 'l' | 'r'
interface Pref { order: Id[]; off: Id[]; side: Record<Id, Side> }
const SIDE0: Record<Id, Side> = { next: 'l', todayCard: 'l', quoteCard: 'r', learnCard: 'r' }
const KEY = 'kanzlei.widgets'

function load(): Pref {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || 'null') as Pref | null
    const known = ALL.map((w) => w.id) as Id[]
    if (!p) return { order: known, off: [], side: { ...SIDE0 } }
    const order = p.order.filter((id) => known.includes(id))
    known.forEach((id) => !order.includes(id) && order.push(id))
    const side = { ...SIDE0 }
    known.forEach((id) => { const v = p.side?.[id]; if (v === 'l' || v === 'r') side[id] = v })
    return { order, off: (p.off || []).filter((id) => known.includes(id)), side }
  } catch {
    return { order: ALL.map((w) => w.id), off: [], side: { ...SIDE0 } }
  }
}
function save(p: Pref) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p))
  } catch { /* Speicher voll oder gesperrt: dann eben nur für diese Sitzung */ }
  ;(window as unknown as { backupSoon?: () => void }).backupSoon?.()
}
function apply(p: Pref, editing: boolean) {
  const cols = { l: document.getElementById('hudL'), r: document.getElementById('hudR') }
  const tools = document.getElementById('wgEdit')
  p.order.forEach((id, i) => {
    const el = document.getElementById(id)
    if (!el) return
    const col = cols[p.side[id]]
    if (col && el.parentElement !== col) col.insertBefore(el, tools && tools.parentElement === col ? tools : null)
    el.style.order = String(i)
    el.classList.toggle('wg-off', editing || p.off.includes(id))
  })
}

function SidePick({ name, side, set }: { name: string; side: Side; set: (s: Side) => void }) {
  return (
    <span role="radiogroup" aria-label={`${name}: Seite`} className="flex flex-none rounded-full bg-muted p-0.5">
      {(['l', 'r'] as const).map((s) => (
        <button
          key={s}
          type="button"
          role="radio"
          aria-checked={side === s}
          onClick={() => set(s)}
          className={`h-6 cursor-pointer rounded-full border-0 px-2 font-[inherit] text-[11.5px] font-medium transition-colors ${side === s ? 'bg-card text-foreground shadow-sm' : 'bg-transparent text-muted-foreground hover:text-foreground'}`}
        >
          {s === 'l' ? 'Links' : 'Rechts'}
        </button>
      ))}
    </span>
  )
}

function Row({ id, on, toggle, side, setSide }: { id: Id; on: boolean; toggle: () => void; side: Side; setSide: (s: Side) => void }) {
  const w = ALL.find((x) => x.id === id)!
  const drag = useDragControls()
  return (
    <Reorder.Item
      value={id}
      dragListener={false}
      dragControls={drag}
      className="flex list-none items-center gap-2 rounded-[14px] bg-card py-1.5 pr-2 pl-1"
      whileDrag={{ scale: 1.02, boxShadow: '0 8px 24px rgba(0,0,0,.12)' }}
      transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
    >
      <button
        type="button"
        aria-label={`${w.name} verschieben`}
        onPointerDown={(e) => drag.start(e)}
        className="flex size-8 flex-none cursor-grab touch-none items-center justify-center rounded-full border-0 bg-transparent text-muted-foreground hover:bg-muted active:cursor-grabbing"
      >
        <GripVertical className="size-4" />
      </button>
      <span className={`flex min-w-0 flex-1 flex-col transition-opacity ${on ? '' : 'opacity-45'}`}>
        <span className="truncate text-sm font-medium">{w.name}</span>
        <span className="truncate text-xs text-muted-foreground">{w.hint}</span>
      </span>
      <SidePick name={w.name} side={side} set={setSide} />
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={`${w.name} anzeigen`}
        onClick={toggle}
        className={`relative h-6 w-10 flex-none cursor-pointer rounded-full border-0 p-0 transition-colors ${on ? 'bg-primary' : 'bg-muted'}`}
      >
        <motion.i
          className="absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-sm"
          animate={{ x: on ? 16 : 0 }}
          transition={{ type: 'spring', stiffness: 500, damping: 34 }}
        />
      </button>
    </Reorder.Item>
  )
}

export function Widgets() {
  const [pref, setPref] = useState<Pref>(load)
  const [edit, setEdit] = useState(false)
  const host = document.getElementById('wgEdit')

  useEffect(() => {
    apply(pref, edit)
    // Legacy zeichnet #next neu, React-Karten tauchen erst nach dem Laden auf: Ordnung bleibt per style.order.
  }, [pref, edit])

  const update = (p: Pref) => {
    setPref(p)
    save(p)
  }
  const shown = pref.order.filter((id) => !pref.off.includes(id)).length

  if (!host) return null
  return createPortal(
    <AnimatePresence mode="wait" initial={false}>
      {edit ? (
        <motion.section
          key="edit"
          className="hc flex flex-col gap-2.5"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6 }}
          transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
        >
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="m-0 text-[13px] font-medium text-muted-foreground">Deine Karten</h3>
            <span className="text-xs text-muted-foreground">ziehen zum Sortieren, Seite wählen</span>
          </div>
          <Reorder.Group axis="y" values={pref.order} onReorder={(order) => update({ ...pref, order })} className="m-0 flex flex-col gap-1 p-0">
            {pref.order.map((id) => (
              <Row
                key={id}
                id={id}
                on={!pref.off.includes(id)}
                toggle={() => update({ ...pref, off: pref.off.includes(id) ? pref.off.filter((x) => x !== id) : [...pref.off, id] })}
                side={pref.side[id]}
                setSide={(s) => update({ ...pref, side: { ...pref.side, [id]: s } })}
              />
            ))}
          </Reorder.Group>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => update({ order: ALL.map((w) => w.id), off: [], side: { ...SIDE0 } })}
              className="h-9 flex-1 cursor-pointer rounded-full border-0 bg-muted font-[inherit] text-[13px] font-medium text-foreground transition-[filter] hover:brightness-95"
            >
              Zurücksetzen
            </button>
            <button
              type="button"
              onClick={() => setEdit(false)}
              className="h-9 flex-1 cursor-pointer rounded-full border-0 bg-primary font-[inherit] text-[13px] font-medium text-primary-foreground transition-[filter] hover:brightness-110"
            >
              Fertig
            </button>
          </div>
        </motion.section>
      ) : (
        <motion.div key="btn" className="flex justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
          <button
            type="button"
            onClick={() => setEdit(true)}
            onPointerUp={(e) => e.currentTarget.blur()}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border-0 bg-transparent px-3 font-[inherit] text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <SlidersHorizontal className="size-3.5" />
            {shown === 0 ? 'Karten einblenden' : 'Karten anpassen'}
          </button>
        </motion.div>
      )}
    </AnimatePresence>,
    host,
  )
}
