import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { createStore } from '@/lib/store'
import { X } from 'lucide-react'
import { hud } from '@/features/today/store'
import { ZoneIcon } from '@/components/ZoneIcon'

/**
 * Lernnotizen im Sekretariat, Tab „Lernzeit“: oben ein Knopf, der ein Textfeld für
 * „Was hast du heute gelernt?“ öffnet, unten unter „Diese Woche“ die Einträge der
 * laufenden Woche nach Tagen. Die Daten liegen im bestehenden Code (app.js,
 * kanzlei.learnlog) und kommen über das Ereignis jt:learnlog.
 */
export interface LearnNote {
  id: string
  day: string // JJJJ-MM-TT, lokales Datum
  at: number
  text: string
  fig: string | null
  zone: string | null
}

type LegacyLog = {
  addLearnNote(t: string): void
  removeLearnNote(id: string): void
  figName(id: string): string
}

declare global {
  interface Window {
    __jtLearnLog?: LearnNote[]
  }
}

const log = createStore<{ notes: LearnNote[]; gen: number }>({ notes: window.__jtLearnLog ?? [], gen: 0 })
window.addEventListener('jt:learnlog', (e) => log.set({ notes: (e as CustomEvent<LearnNote[]>).detail }))
// Das Panel wird bei jedem Wechsel neu geschrieben; dann die Ankerpunkte neu suchen.
window.addEventListener('jt:panel', () => log.set({ gen: log.get().gen + 1 }))

const legacy = () => window.legacy as unknown as Partial<LegacyLog> | undefined

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Montag bis Sonntag der laufenden Woche als JJJJ-MM-TT */
function weekDays(now = new Date()) {
  const m = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(m)
    d.setDate(m.getDate() + i)
    return d
  })
}

function AddNote() {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (open) ref.current?.focus()
  }, [open])

  const save = () => {
    if (!text.trim()) return
    legacy()?.addLearnNote?.(text)
    setText('')
    setOpen(false)
  }

  if (!open)
    return (
      <div className="mt-2">
        <button type="button" className="ghost" onClick={() => setOpen(true)}>
          Heute gelernt: notieren
        </button>
      </div>
    )

  return (
    <div className="mt-3 flex flex-col gap-2">
      <label htmlFor="learnLogText" className="text-[13px] text-muted-foreground">
        Was hast du heute gelernt?
      </label>
      <textarea
        id="learnLogText"
        ref={ref}
        rows={3}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault()
            save()
          }
          if (e.key === 'Escape') {
            e.stopPropagation()
            setOpen(false)
          }
        }}
        placeholder="z. B. Rücktritt vom Versuch, § 24 StGB: Freiwilligkeit und fehlgeschlagener Versuch"
        className="w-full resize-y px-3.5 py-2.5"
      />
      <div className="flex gap-2">
        <button type="button" className="act" onClick={save} disabled={!text.trim()}>
          Speichern
        </button>
        <button type="button" className="ghost !m-0 !h-[38px]" onClick={() => setOpen(false)}>
          Abbrechen
        </button>
      </div>
    </div>
  )
}

function WeekNotes() {
  const notes = log.use((s) => s.notes)
  const zones = hud.use((s) => s.d?.zones)
  const days = weekDays()
  const keys = new Set(days.map(iso))
  const mine = notes.filter((n) => keys.has(n.day))
  const today = iso(new Date())

  return (
    <div className="mt-1">
      <div className="sec">Gelernt diese Woche</div>
      {mine.length === 0 ? (
        <p className="m-0 text-[13px] text-muted-foreground">Noch nichts notiert.</p>
      ) : (
        days
          .filter((d) => mine.some((n) => n.day === iso(d)))
          .map((d) => {
            const k = iso(d)
            return (
              <div key={k} className="mb-3">
                <div className="mb-1 text-[12.5px] font-medium">
                  {k === today ? 'Heute' : d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'short' })}
                </div>
                <ul className="m-0 flex list-none flex-col gap-2.5 p-0 pt-1">
                  {mine
                    .filter((n) => n.day === k)
                    .sort((a, b) => a.at - b.at)
                    .map((n) => {
                      const z = n.zone ? zones?.[n.zone] : undefined
                      const topic = n.fig ? legacy()?.figName?.(n.fig) : ''
                      return (
                        <li
                          key={n.id}
                          className="akte group flex items-center gap-3 px-3 py-2.5 text-[13.5px] leading-snug"
                          style={{ '--c': z?.c ?? 'var(--mute)' } as CSSProperties}
                        >
                          {z && n.zone ? <ZoneIcon zone={n.zone} color={z.c} /> : null}
                          <div className="min-w-0 flex-1">
                            <p className="m-0 whitespace-pre-wrap break-words">{n.text}</p>
                            {topic ? <small className="text-[12px] text-muted-foreground">{topic}</small> : null}
                          </div>
                          <button
                            type="button"
                            aria-label="Notiz löschen"
                            title="Löschen"
                            onClick={() => {
                              if (confirm('Diese Notiz löschen?')) legacy()?.removeLearnNote?.(n.id)
                            }}
                            className="cursor-pointer border-0 bg-transparent px-1 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                          >
                            <X className="size-3.5" />
                          </button>
                        </li>
                      )
                    })}
                </ul>
              </div>
            )
          })
      )}
    </div>
  )
}

/** Hängt sich in die Ankerpunkte, die people.js im Tab „Lernzeit“ anlegt. */
export function LearnLog() {
  const gen = log.use((s) => s.gen)
  const add = document.getElementById('learnLogAdd')
  const week = document.getElementById('learnLogWeek')
  return (
    <>
      {add ? createPortal(<AddNote />, add, 'add' + gen) : null}
      {week ? createPortal(<WeekNotes />, week, 'week' + gen) : null}
    </>
  )
}
