import { Building2, CalendarDays, SlidersHorizontal } from 'lucide-react'
import { Tabs, TabsList, TabsTrigger, TabsHighlight, TabsHighlightItem } from '@/components/animate-ui/primitives/radix/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/animate-ui/components/radix/tooltip'
import { cn } from '@/lib/utils'
import { view, EASE, type View } from './store'

const ITEMS: { v: View; label: string; key: string; Icon: typeof Building2 }[] = [
  { v: 'kanzlei', label: 'Kanzlei', key: '1', Icon: Building2 },
  { v: 'cal', label: 'Kalender', key: '2', Icon: CalendarDays },
  { v: 'set', label: 'Einstellungen', key: '3', Icon: SlidersHorizontal },
]

/** Schwebendes Dock unten: die drei Ansichten, die aktive mit Beschriftung. */
export function Dock() {
  const v = view.use((s) => s.v)
  return (
      <Tabs value={v} onValueChange={(nv) => window.legacy?.setView(nv as View)}>
        <TabsHighlight className="absolute inset-0 rounded-full bg-primary shadow-[0_6px_16px_-8px_rgb(0_0_0/0.35)]" transition={EASE}>
          <TabsList aria-label="Ansichten" className="flex gap-1">
            {ITEMS.map(({ v: id, label, key, Icon }) => {
              const on = id === v
              const trigger = (
                <TabsTrigger
                  value={id}
                  aria-label={label}
                  className={cn(
                    'flex h-11 min-w-11 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent font-[inherit] text-sm font-medium',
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
                <TabsHighlightItem key={id} value={id}>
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
                </TabsHighlightItem>
              )
            })}
          </TabsList>
        </TabsHighlight>
      </Tabs>
  )
}
