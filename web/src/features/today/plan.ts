import type { Hud } from './store'

/** Eine Aufgabe im Tagesplan. Die id bleibt über den Tag stabil. */
export interface Task {
  id: string
  kind: 'anki' | 'quiz' | 'note' | 'fehler'
  ref?: string
  label: string
  meta: string
  min: number
  zone?: string | null
}

const MAX = 4

/** Was heute am meisten bringt, in dieser Reihenfolge: fällige Anki-Karten, das wackeligste
 *  Thema abfragen, die am längsten liegende Akte wiederholen, die Fehlerakte. */
export function candidates(h: Hud): Task[] {
  const out: Task[] = []
  if (h.ankiOk && h.ankiDue > 0)
    out.push({ id: 'anki', kind: 'anki', label: `${h.ankiDue} Anki-Karten`, meta: `${h.chef} fragt ab`, min: Math.max(5, Math.ceil(h.ankiDue / 6)) })
  const w0 = h.weak[0]
  if (w0) out.push({ id: 'weak:' + w0.title, kind: 'quiz', ref: w0.title, label: `„${w0.title}“ abfragen`, meta: w0.why[0] ?? '', min: 5, zone: w0.zone })
  const d0 = h.due.find((d) => d.title !== w0?.title)
  if (d0)
    out.push({
      id: 'note:' + d0.title,
      kind: 'note',
      ref: d0.title,
      label: `„${d0.title}“ wiederholen`,
      meta: d0.days ? `zuletzt vor ${d0.days} Tagen` : 'noch nie wiederholt',
      min: 10,
      zone: d0.zone,
    })
  if (h.fehler > 0) out.push({ id: 'fehler', kind: 'fehler', label: 'Fehlerakte üben', meta: h.fehler === 1 ? '1 Eintrag' : `${h.fehler} Einträge`, min: 5 })
  for (const w of h.weak.slice(1)) {
    if (out.length >= MAX + 1) break
    if (out.some((t) => t.ref === w.title)) continue
    out.push({ id: 'weak:' + w.title, kind: 'quiz', ref: w.title, label: `„${w.title}“ abfragen`, meta: w.why[0] ?? '', min: 5, zone: w.zone })
  }
  return out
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

export interface PlanRow extends Task {
  done: boolean
  auto: boolean
}

/** Plan für heute: bis zu vier Aufgaben. Was heute schon gezeigt wurde, bleibt stehen; fällt
 *  es aus den Vorschlägen (Karten abgearbeitet, Akte wiederholt), gilt es als erledigt. */
export function plan(h: Hud, m: Memory): { rows: PlanRow[]; mem: Memory } {
  const cand = candidates(h)
  const byId = new Map(cand.map((t) => [t.id, t]))
  const shown = [...m.shown]
  for (const t of cand) {
    if (shown.length >= MAX) break
    if (!shown.some((s) => s.id === t.id)) shown.push(t)
  }
  const rows = shown.map((s) => {
    const live = byId.get(s.id)
    const auto = !live
    return { ...(live ?? s), done: auto || m.manual.includes(s.id), auto }
  })
  return { rows, mem: { ...m, shown: shown.map((r) => byId.get(r.id) ?? r) } }
}
