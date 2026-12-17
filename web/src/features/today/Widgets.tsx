import { useEffect } from 'react'

/**
 * Karten auf der Karte frei anordnen, wie auf dem iPhone-Homescreen: oben rechts an einer
 * Karte anfassen (Hand-Cursor), ziehen und auf einer anderen Karte loslassen. Dann tauschen
 * beide den Platz, auch über die Seiten hinweg. Unter die letzte Karte einer Spalte gezogen,
 * wandert die Karte ans Ende dieser Spalte.
 * Die Karten selbst bleiben, wo sie gezeichnet werden (Legacy oder React). Hier werden nur
 * die Spalte (#hudL oder #hudR) und die Reihenfolge (CSS order) gesetzt.
 * Gespeichert wird unter kanzlei.widgets, damit es mit in daten.json landet.
 */
const IDS = ['next', 'todayCard', 'quoteCard', 'learnCard'] as const
type Id = (typeof IDS)[number]
type Side = 'l' | 'r'
interface Pref { order: Id[]; side: Record<Id, Side> }
const SIDE0: Record<Id, Side> = { next: 'l', todayCard: 'l', quoteCard: 'r', learnCard: 'r' }
const KEY = 'kanzlei.widgets'
/** Greiffläche oben rechts in px, passt zu ::after in style.css */
const GRIP = 34
const EASE = 'cubic-bezier(.32,.72,0,1)'

function load(): Pref {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || 'null') as Partial<Pref> | null
    if (!p?.order) return { order: [...IDS], side: { ...SIDE0 } }
    const order = p.order.filter((id): id is Id => (IDS as readonly string[]).includes(id))
    IDS.forEach((id) => !order.includes(id) && order.push(id))
    const side = { ...SIDE0 }
    IDS.forEach((id) => { const v = p.side?.[id]; if (v === 'l' || v === 'r') side[id] = v })
    return { order, side }
  } catch {
    return { order: [...IDS], side: { ...SIDE0 } }
  }
}
function save(p: Pref) {
  try {
    // off bleibt leer: Ausblenden gibt es nicht mehr, alte Stände zeigen wieder alle Karten.
    localStorage.setItem(KEY, JSON.stringify({ ...p, off: [] }))
  } catch { /* Speicher voll oder gesperrt: dann eben nur für diese Sitzung */ }
  ;(window as unknown as { backupSoon?: () => void }).backupSoon?.()
}
const col = (s: Side) => document.getElementById(s === 'l' ? 'hudL' : 'hudR')
function apply(p: Pref) {
  p.order.forEach((id, i) => {
    const el = document.getElementById(id)
    const c = col(p.side[id])
    if (!el || !c) return
    if (el.parentElement !== c) c.appendChild(el)
    el.style.order = String(i)
  })
}
const cards = () => IDS.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el && el.offsetParent !== null)
const inGrip = (el: HTMLElement, x: number, y: number) => {
  const r = el.getBoundingClientRect()
  return x >= r.right - GRIP && x <= r.right && y >= r.top && y <= r.top + GRIP
}

/** Alte Plätze merken, neue Ordnung setzen, dann von alt nach neu gleiten (FLIP). */
function flip(change: () => void) {
  const before = new Map(cards().map((el) => [el, el.getBoundingClientRect()]))
  change()
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  before.forEach((a, el) => {
    const b = el.getBoundingClientRect()
    const dx = a.left - b.left, dy = a.top - b.top
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return
    el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 340, easing: EASE })
  })
}

export function Widgets() {
  useEffect(() => {
    let pref = load()
    apply(pref)
    const hud = document.getElementById('hud')
    if (!hud) return

    let drag: null | { el: HTMLElement; id: Id; x0: number; y0: number; moved: boolean; target: HTMLElement | Side | null } = null
    let swallowClick = false

    const mark = (t: HTMLElement | Side | null) => {
      if (!drag || drag.target === t) return
      document.querySelectorAll('.wg-target').forEach((e) => e.classList.remove('wg-target'))
      drag.target = t
      if (t) (typeof t === 'string' ? col(t) : t)?.classList.add('wg-target')
    }
    const targetAt = (x: number, y: number): HTMLElement | Side | null => {
      if (!drag || !hud) return null
      for (const el of cards()) {
        if (el === drag.el) continue
        const r = el.getBoundingClientRect()
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return el
      }
      // Unter der letzten Karte einer Spalte: ans Ende dieser Spalte
      for (const s of ['l', 'r'] as const) {
        const c = col(s)
        if (!c) continue
        const r = c.getBoundingClientRect()
        const last = cards().filter((e) => e.parentElement === c && e !== drag!.el).pop()
        const below = last ? last.getBoundingClientRect().bottom : r.top
        if (x >= r.left && x <= r.right && y > below && y <= hud.getBoundingClientRect().bottom) {
          if (s === pref.side[drag.id] && pref.order.filter((i) => pref.side[i] === s).at(-1) === drag.id) return null
          return s
        }
      }
      return null
    }

    const down = (e: PointerEvent) => {
      if (e.button !== 0) return
      const el = (e.target as HTMLElement).closest?.('.hc') as HTMLElement | null
      if (!el || !(IDS as readonly string[]).includes(el.id) || !inGrip(el, e.clientX, e.clientY)) return
      e.preventDefault()
      e.stopPropagation()
      swallowClick = true
      drag = { el, id: el.id as Id, x0: e.clientX, y0: e.clientY, moved: false, target: null }
      el.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      if (!drag) return
      const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0
      if (!drag.moved && Math.hypot(dx, dy) < 4) return
      if (!drag.moved) {
        drag.moved = true
        hud.classList.add('wg-drag')
        drag.el.classList.add('wg-lift')
      }
      drag.el.style.transform = `translate(${dx}px,${dy}px) scale(1.03)`
      mark(targetAt(e.clientX, e.clientY))
    }
    const up = (e: PointerEvent) => {
      if (!drag) return
      const { el, id, target, moved } = drag
      mark(null)
      drag = null
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId)
      hud.classList.remove('wg-drag')
      setTimeout(() => { swallowClick = false }, 0)
      if (!moved) { el.classList.remove('wg-lift'); return }
      const next: Pref = { order: [...pref.order], side: { ...pref.side } }
      if (target && typeof target !== 'string') {
        const other = target.id as Id
        const a = next.order.indexOf(id), b = next.order.indexOf(other)
        next.order[a] = other
        next.order[b] = id
        ;[next.side[id], next.side[other]] = [pref.side[other], pref.side[id]]
      } else if (target) {
        next.order = next.order.filter((i) => i !== id).concat(id)
        next.side[id] = target
      }
      flip(() => {
        el.style.transform = ''
        el.classList.remove('wg-lift')
        if (target && e.type === 'pointerup') { pref = next; apply(pref); save(pref) }
      })
    }
    const click = (e: MouseEvent) => {
      if (!swallowClick) return
      swallowClick = false
      e.preventDefault()
      e.stopPropagation()
    }
    // Legacy zeichnet #next neu, React-Karten tauchen erst nach dem Laden auf: Ordnung bleibt per style.order.
    hud.addEventListener('pointerdown', down, true)
    hud.addEventListener('pointermove', move)
    hud.addEventListener('pointerup', up)
    hud.addEventListener('pointercancel', up)
    hud.addEventListener('click', click, true)
    return () => {
      hud.removeEventListener('pointerdown', down, true)
      hud.removeEventListener('pointermove', move)
      hud.removeEventListener('pointerup', up)
      hud.removeEventListener('pointercancel', up)
      hud.removeEventListener('click', click, true)
    }
  }, [])

  return null
}
