import type { Hud } from './store'

/** Eine Aufgabe im Tagesplan. Die id bleibt über den Tag stabil. */
export interface Task {
  id: string
  kind: 'cal'
  /** Person (Figur), zu der der Termin gehört */
  ref?: string
  label: string
  meta: string
  /** Uhrzeit, rechts in der Zeile */
  time: string
  min: number
  /** Ende als Zeitstempel, für die noch offene Zeit */
  end: number
  zone?: string | null
}

const MAX = 6
const hm = (t: number) => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
// „Lernen: Rücktritt vom Versuch“ → „Rücktritt vom Versuch“
const LEAD = /^\s*(lernen|lernzeit|lerneinheit|lernblock|wiederholen|wiederholung)\b\s*[:\-–—|/]?\s*/i
// Nur ausdrücklich benannte Veranstaltungen gelten als Vorlesung, „Sachenrecht – § 929“ ist ein Lernauftrag
const LECTURE = /vorlesung|\bvl\b|\bag\b|arbeitsgemeinschaft|tutorium|übung|seminar|klausurenkurs/i

/** Aufgaben für heute kommen aus dem Kalender (seit 0.13.27): Termine zum Lernen oder zu einem
 *  Rechtsgebiet zeigen, was dran ist; Vorlesungen bleiben als eigene Zeile drin. */
export function candidates(h: Hud): Task[] {
  return (h.today ?? [])
    .slice()
    .sort((a, b) => a.start - b.start)
    .map((e) => {
      const zone = e.zone && h.zones[e.zone] ? h.zones[e.zone].name : ''
      const vl = LECTURE.test(e.title)
      const label = vl || e.kind === 'anki' ? e.title : e.title.replace(LEAD, '').trim() || zone || e.title
      return {
        id: `cal:${e.start}:${e.title}`,
        kind: 'cal' as const,
        ref: e.fig ?? undefined,
        label,
        meta: [vl ? 'Vorlesung' : 'Lernen', zone].filter(Boolean).join(' · '),
        time: hm(e.start),
        min: Math.max(0, Math.round((e.end - e.start) / 6e4)),
        end: e.end,
        zone: e.zone,
      }
    })
}

/** Gedächtnis des Tages: welche Aufgaben heute gezeigt wurden und welche von Hand abgehakt sind. */
interface Memory {
  date: string
  sample: boolean
  shown: Task[]
  manual: string[]
}
/* Häkchen gingen bei jedem Start verloren: Beim Start zeigt die App kurz Beispieldaten, bis der
   Vault gelesen ist. Der Beispiel-Plan überschrieb dabei den echten Plan unter demselben Schlüssel.
   Jetzt hat jeder seinen eigenen Schlüssel, und der echte liegt unter kanzlei.*, damit er auch in
   der Sicherung daten.json landet (übersteht ein Update mit leerem Browserspeicher). */
const KEY = 'kanzlei.plan'
const KEY_SAMPLE = 'jt.plan.sample'
const OLD_KEY = 'jt.plan'
const today = () => new Date().toLocaleDateString('sv-SE')

function read(key: string, sample: boolean): Memory | null {
  try {
    const m = JSON.parse(localStorage.getItem(key) ?? 'null') as Memory | null
    if (m && m.date === today() && !!m.sample === sample) return m
  } catch {}
  return null
}
export function load(sample: boolean): Memory {
  const m = sample ? read(KEY_SAMPLE, true) : read(KEY, false) ?? read(OLD_KEY, false)
  return m ?? { date: today(), sample, shown: [], manual: [] }
}
export function save(m: Memory) {
  try {
    localStorage.setItem(m.sample ? KEY_SAMPLE : KEY, JSON.stringify(m))
    if (!m.sample) (window as unknown as { backupSoon?: () => void }).backupSoon?.()
  } catch {}
}

/** Minuten, die von den offenen Terminen heute noch vor einem liegen. Vergangenes zählt nicht mehr, ganztägige Termine auch nicht. */
export function minutesLeft(rows: PlanRow[], now: number): number {
  return rows
    .filter((r) => !r.done && r.min < 1440)
    .reduce((a, r) => a + Math.max(0, Math.min(r.min, Math.round((r.end - now) / 6e4))), 0)
}

export interface PlanRow extends Task {
  done: boolean
  auto: boolean
}

/** Plan für heute: bis zu sechs Termine aus dem Kalender, in zeitlicher Reihenfolge. */
export function plan(h: Hud, m: Memory): { rows: PlanRow[]; mem: Memory } {
  const cand = candidates(h)
  const byId = new Map(cand.map((t) => [t.id, t]))
  // Nur Kalender-Aufgaben: ältere Pläne (Anki, Abfragen, Wiederholen) fallen aus dem gespeicherten Plan.
  const shown = m.shown.filter((s) => s.kind === 'cal' && byId.has(s.id))
  for (const t of cand) {
    if (shown.length >= MAX) break
    if (!shown.some((s) => s.id === t.id)) shown.push(t)
  }
  // Kalendertermine verschwinden nicht von selbst: abgehakt wird von Hand
  const rows = shown.map((s) => ({ ...(byId.get(s.id) ?? s), done: m.manual.includes(s.id), auto: false }))
  return { rows, mem: { ...m, shown: shown.map((r) => byId.get(r.id) ?? r) } }
}
