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
  locked: boolean
  streak: { n: number; today: boolean; week: { on: boolean; today: boolean; label: string }[] }
  ankiOk: boolean
  ankiDue: number
  due: { title: string; zone: string | null; days: number | null }[]
  fehler: number
  pdfs?: number
  weak: Weak[]
  exam: { title: string; days: number; zone: string | null } | null
  chef: string
  sek: string
  post: number
  zones: Record<string, { name: string; c: string }>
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
  openTrain(tab: string): void
  openChef(): void
  openSek(): void
  markLearned(): void
}
export const act = () => window.legacy as unknown as Partial<Legacy> | undefined
