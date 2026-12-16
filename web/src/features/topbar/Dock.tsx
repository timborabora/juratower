import { Building2, CalendarDays, SlidersHorizontal } from 'lucide-react'
import { useRef } from 'react'
import { Tabs, TabsList, TabsTrigger } from '@/components/animate-ui/primitives/radix/tabs'
import { Pill } from './Pill'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/animate-ui/components/radix/tooltip'
import { cn } from '@/lib/utils'
import { view, type View } from './store'

const ITEMS: { v: View; label: string; key: string; Icon: typeof Building2 }[] = [
  { v: 'kanzlei', label: 'Kanzlei', key: '1', Icon: Building2 },
  { v: 'cal', label: 'Kalender', key: '2', Icon: CalendarDays },
  { v: 'set', label: 'Einstellungen', key: '3', Icon: SlidersHorizontal },
]

/** Schwebendes Dock unten: die drei Ansichten, die aktive mit Beschriftung. */
export function Dock() {
  const v = view.use((s) => s.v)
  const listRef = useRef<HTMLDivElement>(null)
  return (
      <Tabs value={v} onValueChange={(nv) => window.legacy?.setView(nv as View)}>
          <TabsList ref={listRef} aria-label="Ansichten" className="relative flex gap-1">
            <Pill listRef={listRef} active={v} className="bg-primary shadow-[0_6px_16px_-8px_rgb(0_0_0/0.35)]" />
            {ITEMS.map(({ v: id, label, key, Icon }) => {
              const on = id === v
              const trigger = (
                <TabsTrigger
                  value={id}
                  aria-label={label}
                  onPointerUp={(e) => e.currentTarget.blur()}
                  className={cn(
                    'relative z-[1] flex h-11 min-w-11 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent font-[inherit] text-sm font-medium',
                    'transition-[color,padding] duration-[380ms] ease-[cubic-bezier(.32,.72,0,1)] [&_svg]:size-[18px]',
                    on ? 'px-[18px] pl-4 text-primary-foreground' : 'px-3 text-(--ink2) hover:text-foreground',
                  )}
                >
                  <Icon strokeWidth={1.8} aria-hidden="true" />
                  <span
                    className={cn(
                      'inline-block overflow-hidden whitespace-nowrap',
                      'transition-[max-width,opacity,margin] duration-[380ms] ease-[cubic-bezier(.32,.72,0,1)]',
                      on ? 'ml-2 max-w-[120px] opacity-100' : 'ml-0 max-w-0 opacity-0',
                    )}
                  >
                    {label}
                  </span>
                </TabsTrigger>
              )
              return (
                <span key={id} className="contents">
                  {on ? (
                    trigger
                  ) : (
                    <Tooltip delayDuration={300}>
                      <TooltipTrigger asChild>{trigger}</TooltipTrigger>
                      <TooltipContent side="top" sideOffset={10} className="rounded-full px-2.5 py-1">
                        {label} <span className="ml-1 font-mono opacity-60">{key}</span>
                      </TooltipContent>
                    </Tooltip>
                  )}
                </span>
              )
            })}
          </TabsList>
      </Tabs>
  )
}
