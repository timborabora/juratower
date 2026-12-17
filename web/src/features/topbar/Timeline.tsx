import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Tabs, TabsList, TabsTrigger } from '@/components/animate-ui/primitives/radix/tabs'
import { Pill } from './Pill'
import { cn } from '@/lib/utils'
import { timeline } from './store'

/** Zeitleiste der Semester in der Top-Bar. Die aktive Etage trägt eine gleitende Pill. */
export function Timeline() {
  const { floor, items } = timeline.use((s) => s)
  // Sofort umschalten, auch wenn der Turm noch umbaut. Klicks während eines Wechsels merkt
  // sich der Turm vor; die Markierung bleibt auf der letzten Wahl, bis er dort angekommen ist.
  const [pending, setPending] = useState<number | null>(null)
  useEffect(() => {
    if (pending !== null && floor === pending) setPending(null)
  }, [floor, pending])
  useEffect(() => {
    if (pending === null) return
    const t = window.setTimeout(() => setPending(null), 6000)
    return () => clearTimeout(t)
  }, [pending])
  const active = pending ?? floor
  const listRef = useRef<HTMLDivElement>(null)
  // Echte Textbreite je Etikett: Mit einem festen max-width von 110px war das neue Etikett schon
  // fertig aufgeklappt, während das alte noch von 110px herunterlief, und die Leiste wurde
  // zwischendurch breiter. Mit der echten Breite gleichen sich Auf- und Zuklappen genau aus.
  const labels = useRef(new Map<number, HTMLSpanElement>())
  const [widths, setWidths] = useState<Record<number, number>>({})
  useLayoutEffect(() => {
    const w: Record<number, number> = {}
    labels.current.forEach((el, n) => (w[n] = Math.min(110, Math.ceil(el.scrollWidth))))
    setWidths(w)
  }, [items])

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>('[data-state="active"]')
    el?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [active, items.length])

  const go = (v: string) => {
    const n = Number(v)
    setPending(n === floor ? null : n)
    window.legacy?.goFloor(n)
  }

  return (
    <Tabs value={String(active)} onValueChange={go} activationMode="manual">
      <TabsList ref={listRef} aria-label="Semester" className="relative flex gap-[3px] p-[2px]">
        <Pill listRef={listRef} active={String(active)} className="bg-primary shadow-[0_4px_12px_-6px_rgb(0_0_0/0.35)]" />
          {items.map((s) => {
            const on = s.n === active
            return (
                <TabsTrigger
                  key={s.n}
                  value={String(s.n)}
                  title={s.title}
                  onPointerUp={(e) => e.currentTarget.blur()}
                  className={cn(
                    'relative z-[1] flex h-[30px] min-w-[30px] flex-none cursor-pointer items-center justify-center overflow-hidden rounded-full border-0 bg-transparent px-2.5 font-[inherit] transition-colors duration-200',
                    !on && 'hover:bg-muted',
                    s.lock && !on && 'opacity-60',
                  )}
                >
                  <b
                    className={cn(
                      'text-xs font-semibold tabular-nums transition-colors duration-200',
                      on ? 'text-primary-foreground' : s.cur ? 'text-(--acc)' : s.lock ? 'text-[#a3a3a3]' : 'text-muted-foreground',
                    )}
                  >
                    {s.n}
                  </b>
                  <span
                    ref={(el) => {
                      if (el) labels.current.set(s.n, el)
                      else labels.current.delete(s.n)
                    }}
                    style={{ maxWidth: on ? (widths[s.n] ?? 110) : 0 }}
                    className={cn(
                      'inline-block overflow-hidden whitespace-nowrap text-[12.5px] font-medium text-primary-foreground',
                      'transition-[max-width,opacity,margin] duration-[380ms] ease-[cubic-bezier(.32,.72,0,1)]',
                      on ? 'ml-1.5 opacity-100' : 'ml-0 opacity-0',
                    )}
                  >
                    {s.label}
                  </span>
                  {!on && s.pct !== null && (
                    <i
                      className="absolute bottom-[3px] left-[9px] h-0.5 max-w-[calc(100%-18px)] rounded-sm bg-primary opacity-55"
                      style={{ width: s.pct + '%' }}
                    />
                  )}
                  {s.exam && (
                    <i
                      className={cn('absolute top-[3px] right-[3px] size-1.5 rounded-full', on ? 'bg-primary-foreground' : 'bg-(--exam)')}
                      aria-label="Klausur in diesem Semester"
                    />
                  )}
                </TabsTrigger>
            )
          })}
      </TabsList>
    </Tabs>
  )
}
