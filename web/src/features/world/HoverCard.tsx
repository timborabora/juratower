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
}

const tage = (n: number) => (n === 1 ? '1 Tag' : `${n} Tage`)

/** Inhalt der Karte je Gebäude: Titel, zwei bis drei Fakten, Hinweis zum Klick */
function content(act: Act, h: Extra): { title: string; lines: string[]; hint?: string } {
  if (act === 'court') {
    if (!h.exam) return { title: 'Gericht', lines: ['Keine Klausur eingetragen'], hint: 'Klicken: Termine öffnen' }
    const d = h.exam.days
    return {
      title: h.exam.title,
      lines: [
        `${d <= 0 ? 'heute' : d === 1 ? 'morgen' : `in ${d} Tagen`}${h.examDate ? ` · ${h.examDate}` : ''}`,
        ...(h.examOpen != null ? [h.examOpen ? `${h.examOpen} Akten dafür noch offen` : 'Alle Akten dafür sitzen'] : []),
      ],
      hint: 'Klicken: Termine öffnen',
    }
  }
  if (act === 'lib') {
    const n = h.pdfs ?? 0
    return { title: 'Bibliothek', lines: [n ? `${n} ${n === 1 ? 'Skript' : 'Skripte'} in den Regalen` : 'Noch keine Skripte'], hint: 'Klicken: Ablage öffnen' }
  }
  if (act === 'led') {
    const s = h.sem
    if (!s) return { title: 'Medienhaus', lines: [] }
    const cur = s.view === s.n
    return {
      title: `${s.view}. Semester · ${s.label}`,
      lines: cur ? [`${s.pct} % geschafft`, `noch ${tage(s.left)} bis Semesterende`] : s.view > s.n ? ['kommt noch'] : ['abgeschlossen'],
      hint: cur ? undefined : `Klicken: zum ${s.n}. Semester`,
    }
  }
  if (act === 'park') {
    const n = h.streak.n
    const trees = Math.floor(n / 7)
    return {
      title: 'Park',
      lines: n
        ? [`${tage(n)} in Folge gelernt`, `${trees ? `${trees} ${trees === 1 ? 'Baum' : 'Bäume'} · ` : ''}nächster ${7 - (n % 7) === 1 ? 'morgen' : `in ${7 - (n % 7)} Tagen`}`]
        : ['Lerne heute, dann wächst der erste Setzling'],
      hint: 'Jede volle Woche wächst ein Baum',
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
