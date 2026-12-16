import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { cn } from '@/lib/utils'

/**
 * Gleitende Markierung hinter dem aktiven Tab. Sie misst den aktiven Eintrag in jedem Bild,
 * solange sich etwas bewegt, und folgt ihm mit derselben Feder wie der Rest der App. So
 * bleibt sie auch dann sauber dran, wenn die Beschriftung des Eintrags gerade aufklappt
 * (die Markierung von Animate UI misst nur einmal am Anfang und springt dann nach).
 */
export function Pill({ listRef, active, className }: { listRef: RefObject<HTMLElement | null>; active: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const placed = useRef(false)

  const place = (snap: boolean) => {
    const list = listRef.current
    const pill = ref.current
    const el = list?.querySelector<HTMLElement>('[role="tab"][data-state="active"]')
    if (!pill || !el) return
    if (snap) pill.style.transition = 'none'
    pill.style.width = el.offsetWidth + 'px'
    pill.style.height = el.offsetHeight + 'px'
    pill.style.transform = `translate(${el.offsetLeft}px, ${el.offsetTop}px)`
    pill.style.opacity = '1'
    if (snap) {
      void pill.offsetWidth
      pill.style.transition = ''
    }
  }

  // Bei jedem Wechsel: sofort aufs Ziel zielen und ihm 600 ms lang jedes Bild nachführen
  useLayoutEffect(() => {
    place(!placed.current)
    placed.current = true
    let raf = 0
    const until = performance.now() + 600
    const loop = () => {
      place(false)
      if (performance.now() < until) raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [active])

  // Fenstergröße, Schrift geladen, neue Einträge: ohne Animation neu setzen
  useEffect(() => {
    const list = listRef.current
    if (!list) return
    const ro = new ResizeObserver(() => place(true))
    ro.observe(list)
    document.fonts?.ready.then(() => place(true))
    return () => ro.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute top-0 left-0 z-0 rounded-full opacity-0',
        'transition-[transform,width,height,opacity] duration-[420ms] ease-[cubic-bezier(.32,.72,0,1)] motion-reduce:transition-none',
        className,
      )}
    />
  )
}
