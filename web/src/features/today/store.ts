import { createStore } from '@/lib/store'

/** Daten für „Heute“ und „Wackelig“, gemeldet vom bestehenden Code (office.js, renderSide). */
export interface Weak {
  title: string
  zone: string | null
  score: number
  why: string[]
}
export interface Hud {
  name: string
  sample: boolean
  /** Beispieldaten, weil weder Vault noch Notion verbunden ist */
  demo?: boolean
  locked: boolean
  streak: { n: number; today: boolean; week: { on: boolean; today: boolean; label: string }[] }
  ankiOk: boolean
  ankiDue: number
  due: { title: string; zone: string | null; days: number | null }[]
  pdfs?: number
  weak: Weak[]
  exam: { title: string; days: number; zone: string | null } | null
  chef: string
  sek: string
  post: number
  zones: Record<string, { name: string; c: string }>
  /** Heutige Kalendertermine zum Lernen, zu einem Rechtsgebiet oder Vorlesungen */
  today?: { title: string; kind: string; start: number; end: number; zone: string | null; fig: string | null }[]
}

declare global {
  interface Window {
    __jtHud?: Hud
  }
}

export const hud = createStore<{ d: Hud | null }>({ d: window.__jtHud ?? null })
window.addEventListener('jt:hud', (e) => hud.set({ d: (e as CustomEvent<Hud>).detail }))

/** Aktionen im bestehenden Code (start.js, window.legacy) */
type Legacy = {
  openNote(t: string): void
  quizNote(t: string): void
  quizWeak(): void
  ankiQuiz(): void
  openChef(): void
  openFig(id: string): void
  openSek(): void
  markLearned(): void
  /** taste: per Tastatur ausgelöst, dann wandert der Fokus ins Seitenfenster */
  openGeb(act: 'court' | 'lib' | 'park', taste?: boolean): void
  openRaum(zone: string, taste?: boolean): void
  openEinst(tab: string): void
}
export const act = () => window.legacy as unknown as Partial<Legacy> | undefined
