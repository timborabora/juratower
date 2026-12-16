import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { hud, type Hud } from '@/features/today/store'

type Act = 'court' | 'lib' | 'led' | 'park' | 'tower'
interface HoverDetail {
  act: Act
  x: number
  y: number
}
type Extra = Hud & {
  office?: string
  overall?: number
  dueN?: number
  sem?: { n: number; view: number; label: string; curLabel: string; pct: number; left: number }
  examOpen?: number | null
  examDate?: string | null
  park?: { stufe: number; h: number; tage: number }
  quellen?: { obsidian: number; anki: number; notion: number; pdf: number; kalender: number }
  woche?: { act: number; goal: number }
  fplan?: { heute: number; offen: number; plan: number }
}

const tage = (n: number) => (n === 1 ? '1 Tag' : `${n} Tage`)
const std = (n: number) => `${n.toLocaleString('de-DE', { maximumFractionDigits: 1 })} h`

/** Inhalt der Karte je Gebäude: Titel, zwei bis drei Fakten, Hinweis zum Klick */
function content(act: Act, h: Extra): { title: string; lines: string[]; hint?: string } {
  if (act === 'court') {
    const n = h.fehler ?? 0
    const p = h.fplan
    const akte = n ? `Fehlerakte: ${n} ${n === 1 ? 'Eintrag' : 'Einträge'}` : 'Fehlerakte leer'
    if (p && p.plan) {
      const lines = [p.heute ? `${p.heute} ${p.heute === 1 ? 'Fall' : 'Fälle'} heute` : 'Heute kein Fall im Plan']
      if (p.offen) lines.push(`${p.offen} von früher noch offen`)
      lines.push(akte)
      return { title: 'Gericht', lines, hint: 'Klicken: Fallplan öffnen' }
    }
    return {
      title: 'Gericht',
      lines: [n ? `${n} ${n === 1 ? 'Fall' : 'Fälle'} offen` : 'Keine offenen Fälle', 'Gezählt wird, was in der Fehlerakte liegt'],
      hint: 'Klicken: Akte aufschlagen',
    }
  }
  if (act === 'lib') {
    const q = h.quellen
    const regale: [string, number][] = q
      ? [['Obsidian', q.obsidian], ['Anki', q.anki], ['Notion', q.notion], ['PDFs', q.pdf], ['Kalender', q.kalender]]
      : []
    const voll = regale.filter(([, n]) => n > 0)
    return {
      title: 'Bibliothek',
      lines: voll.length ? voll.map(([name, n]) => `${name}: ${n.toLocaleString('de-DE')}`) : ['Alle Regale sind noch leer'],
      hint: 'Klicken: ans Regal gehen',
    }
  }
  if (act === 'led') {
    const w = h.woche
    return {
      title: 'Statistik Tower',
      lines: [
        ...(h.exam ? [`${h.exam.title}: ${h.exam.days <= 0 ? 'heute' : h.exam.days === 1 ? 'morgen' : `in ${h.exam.days} Tagen`}`] : []),
        ...(w ? [`Diese Woche ${std(w.act)}${w.goal ? ` von ${std(w.goal)}` : ''} gelernt`] : []),
        ...(h.sem ? [`${h.sem.n}. Semester zu ${h.sem.pct} % geschafft`] : []),
      ],
      hint: 'Klicken: Anzeigetafel öffnen',
    }
  }
  if (act === 'park') {
    const p = h.park
    if (!p) return { title: 'Park', lines: [] }
    return {
      title: `Park · Stufe ${p.stufe} von 5`,
      lines: [`Letzte 7 Tage: ${std(p.h)} Lernzeit`, `An ${tage(p.tage)}${p.tage === 1 ? '' : 'n'} gelernt`],
      hint: p.stufe < 5 ? 'Mehr Lernzeit bringt mehr Leben in den Park' : 'Mehr Trubel geht nicht',
    }
  }
  return {
    title: h.office ?? 'Kanzlei',
    lines: [
      `Lernstand ${h.overall ?? 0} %`,
      `${h.dueN ?? 0} Akten fällig · ${h.fehler} in der Fehlerakte`,
      ...(h.weak[0] ? [`Am wackeligsten: ${h.weak[0].title}`] : []),
    ],
    hint: 'Klick auf einen Raum öffnet ihn',
  }
}

/** Kleine Info-Karte am Mauszeiger, solange man über ein Gebäude oder den Turm fährt. */
export function HoverCard() {
  const h = hud.use((s) => s.d) as Extra | null
  const [hov, setHov] = useState<HoverDetail | null>(null)
  const cur = useRef<HoverDetail | null>(null)
  const timer = useRef(0)

  useEffect(() => {
    const set = (d: HoverDetail | null) => {
      cur.current = d
      setHov(d)
    }
    const on = (e: Event) => {
      const d = (e as CustomEvent<HoverDetail | null>).detail
      clearTimeout(timer.current)
      if (!d) {
        timer.current = window.setTimeout(() => set(null), 120)
      } else if (cur.current) {
        set(d) // schon sichtbar: sofort folgen oder umschalten
      } else {
        // kurze Verzögerung beim ersten Erscheinen, damit beim Drüberwischen nichts aufblitzt
        timer.current = window.setTimeout(() => set(d), 180)
      }
    }
    window.addEventListener('jt:hover', on)
    return () => {
      window.removeEventListener('jt:hover', on)
      clearTimeout(timer.current)
    }
  }, [])

  const c = hov && h ? content(hov.act, h) : null
  const left = hov ? Math.min(hov.x + 18, window.innerWidth - 280) : 0
  const top = hov ? Math.min(hov.y + 18, window.innerHeight - 140) : 0

  return createPortal(
    <AnimatePresence>
      {hov && c && (
        <motion.div
          key={hov.act}
          initial={{ opacity: 0, y: 4, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1, left, top }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
          transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1], left: { duration: 0.12 }, top: { duration: 0.12 } }}
          style={{ left, top }}
          className="pointer-events-none fixed z-40 w-max max-w-[260px] rounded-[16px] border border-border bg-card px-3.5 py-3 font-sans shadow-[0_12px_32px_-12px_rgb(0_0_0/0.3)]"
          role="status"
        >
          <div className="text-sm font-semibold text-foreground">{c.title}</div>
          {c.lines.map((l) => (
            <div key={l} className="mt-0.5 text-[13px] text-[#404040]">
              {l}
            </div>
          ))}
          {c.hint && <div className="mt-1.5 text-xs text-muted-foreground">{c.hint}</div>}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
