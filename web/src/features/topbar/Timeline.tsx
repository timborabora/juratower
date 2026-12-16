import { useEffect, useRef, useState } from 'react'
import { Tabs, TabsList, TabsTrigger, TabsHighlight, TabsHighlightItem } from '@/components/animate-ui/primitives/radix/tabs'
import { cn } from '@/lib/utils'
import { timeline, EASE } from './store'

/** Zeitleiste der Semester in der Top-Bar. Die aktive Etage trägt eine gleitende Pill. */
export function Timeline() {
  const { floor, items } = timeline.use((s) => s)
  // Sofort umschalten, auch wenn der Turm noch umbaut; danach zählt wieder der echte Stand
  const [pending, setPending] = useState<number | null>(null)
  const active = pending ?? floor
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>('[data-state="active"]')
    el?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [active, items.length])

  const go = (v: string) => {
    const n = Number(v)
    if (n === floor) return
    setPending(n)
    Promise.resolve(window.legacy?.goFloor(n)).finally(() => setPending(null))
  }

  return (
    <Tabs value={String(active)} onValueChange={go} activationMode="manual">
      <TabsHighlight className="absolute inset-0 rounded-full bg-primary shadow-[0_4px_12px_-6px_rgb(0_0_0/0.35)]" transition={EASE}>
        <TabsList ref={listRef} aria-label="Semester" className="flex gap-[3px] p-[2px]">
          {items.map((s) => {
            const on = s.n === active
            return (
              <TabsHighlightItem key={s.n} value={String(s.n)}>
                <TabsTrigger
                  value={String(s.n)}
                  title={s.title}
                  className={cn(
                    'relative flex h-[30px] min-w-[30px] flex-none cursor-pointer items-center justify-center overflow-hidden rounded-full border-0 bg-transparent px-2.5 font-[inherit] transition-colors duration-200',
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
                    className={cn(
                      'inline-block overflow-hidden whitespace-nowrap text-[12.5px] font-medium text-primary-foreground',
                      'transition-[max-width,opacity,margin] duration-[380ms] ease-[cubic-bezier(.32,.72,0,1)]',
                      on ? 'ml-1.5 max-w-[110px] opacity-100' : 'ml-0 max-w-0 opacity-0',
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
              </TabsHighlightItem>
            )
          })}
        </TabsList>
      </TabsHighlight>
    </Tabs>
  )
}
