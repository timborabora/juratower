import { useEffect } from 'react'

/**
 * Karten auf der Karte frei anordnen, wie auf dem iPhone-Homescreen: oben rechts an einer
 * Karte anfassen (Hand-Cursor) und ziehen. Schon beim Ziehen über eine andere Karte gleiten die
 * Karten zur Seite und machen Platz, auch über die Seiten hinweg. Unter die letzte Karte einer
 * Spalte gezogen, wandert die Karte ans Ende dieser Spalte. Escape bricht ab.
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
function flip(change: () => void, skip?: HTMLElement) {
  const before = new Map(cards().filter((el) => el !== skip).map((el) => [el, el.getBoundingClientRect()]))
  change()
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  before.forEach((a, el) => {
    const b = el.getBoundingClientRect()
    const dx = a.left - b.left, dy = a.top - b.top
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return
    el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 340, easing: EASE })
  })
}
const busy = (el: HTMLElement) => el.getAnimations().some((a) => a.playState === 'running')

/** Karte id an die Stelle von ziel schieben (wie auf dem iPhone), oder ans Ende einer Spalte. */
function moved(p: Pref, id: Id, ziel: Id | Side): Pref {
  const side = { ...p.side }
  const spalte = (s: Side) => p.order.filter((i) => side[i] === s)
  const zs: Side = typeof ziel === 'string' && (ziel === 'l' || ziel === 'r') ? ziel : side[ziel as Id]
  const from = spalte(side[id]).indexOf(id)
  const cols = { l: spalte('l'), r: spalte('r') }
  cols[side[id]].splice(from, 1)
  if (ziel === 'l' || ziel === 'r') cols[zs].push(id)
  else {
    const to = spalte(zs).indexOf(ziel as Id)
    cols[zs].splice(to, 0, id)
  }
  side[id] = zs
  return { order: [...cols.l, ...cols.r], side }
}
const same = (a: Pref, b: Pref) => a.order.join() === b.order.join() && IDS.every((i) => a.side[i] === b.side[i])

export function Widgets() {
  useEffect(() => {
    let pref = load()
    apply(pref)
    const hud = document.getElementById('hud')
    if (!hud) return

    let drag: null | { el: HTMLElement; id: Id; x0: number; y0: number; ox: number; oy: number; x: number; y: number; moved: boolean; start: Pref } = null
    let swallowClick = false

    /** Gezogene Karte bleibt unter dem Zeiger, egal wo ihr Platz in der Spalte gerade ist. */
    const follow = () => {
      if (!drag) return
      const { el } = drag
      el.style.transform = ''
      const r = el.getBoundingClientRect()
      el.style.transform = `translate(${drag.x - drag.ox - r.left}px,${drag.y - drag.oy - r.top}px) scale(1.03)`
    }
    const targetAt = (x: number, y: number): Id | Side | null => {
      if (!drag) return null
      for (const el of cards()) {
        if (el === drag.el) continue
        const r = el.getBoundingClientRect()
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return busy(el) ? null : (el.id as Id)
      }
      // Unter der letzten Karte einer Spalte: ans Ende dieser Spalte
      for (const s of ['l', 'r'] as const) {
        const c = col(s)
        if (!c) continue
        const r = c.getBoundingClientRect()
        const last = cards().filter((e) => e.parentElement === c && e !== drag!.el).pop()
        const below = last ? last.getBoundingClientRect().bottom : r.top
        if (x >= r.left && x <= r.right && y > below && y <= hud.getBoundingClientRect().bottom) return s
      }
      return null
    }
    /** Schon beim Ziehen Platz machen: die anderen Karten gleiten zur Seite. */
    const preview = (t: Id | Side) => {
      if (!drag) return
      const next = moved(pref, drag.id, t)
      if (same(next, pref)) return
      pref = next
      flip(() => { apply(pref); follow() }, drag.el)
    }

    const down = (e: PointerEvent) => {
      if (e.button !== 0) return
      const el = (e.target as HTMLElement).closest?.('.hc') as HTMLElement | null
      if (!el || !(IDS as readonly string[]).includes(el.id) || !inGrip(el, e.clientX, e.clientY)) return
      e.preventDefault()
      e.stopPropagation()
      swallowClick = true
      const r = el.getBoundingClientRect()
      drag = { el, id: el.id as Id, x0: e.clientX, y0: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top, x: e.clientX, y: e.clientY, moved: false, start: pref }
      // Am Fenster lauschen: die Karte wechselt beim Ziehen die Spalte und verliert dabei den Zeiger-Fang
      addEventListener('pointermove', move)
      addEventListener('pointerup', up)
      addEventListener('pointercancel', up)
      addEventListener('keydown', esc)
    }
    const move = (e: PointerEvent) => {
      if (!drag) return
      drag.x = e.clientX
      drag.y = e.clientY
      if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 4) return
      if (!drag.moved) {
        drag.moved = true
        hud.classList.add('wg-drag')
        drag.el.classList.add('wg-lift')
      }
      follow()
      const t = targetAt(e.clientX, e.clientY)
      if (t) preview(t)
    }
    const end = (keep: boolean) => {
      if (!drag) return
      const { el, moved: m, start } = drag
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
      removeEventListener('keydown', esc)
      drag = null
      hud.classList.remove('wg-drag')
      setTimeout(() => { swallowClick = false }, 0)
      if (!m) { el.classList.remove('wg-lift'); return }
      if (!keep) pref = start
      flip(() => {
        el.style.transform = ''
        el.classList.remove('wg-lift')
        apply(pref)
      })
      if (keep) save(pref)
    }
    const up = (e: PointerEvent) => end(e.type === 'pointerup')
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(false) } }
    const click = (e: MouseEvent) => {
      if (!swallowClick) return
      swallowClick = false
      e.preventDefault()
      e.stopPropagation()
    }
    // Legacy zeichnet #next neu, React-Karten tauchen erst nach dem Laden auf: Ordnung bleibt per style.order.
    hud.addEventListener('pointerdown', down, true)
    hud.addEventListener('click', click, true)
    return () => {
      end(false)
      hud.removeEventListener('pointerdown', down, true)
      hud.removeEventListener('click', click, true)
    }
  }, [])

  return null
}
