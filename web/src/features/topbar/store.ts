import { createStore } from '@/lib/store'

/** Ein Semester in der Zeitleiste, so wie der bestehende Code es meldet (office.js). */
export interface Sem {
  n: number
  label: string
  title: string
  past: boolean
  cur: boolean
  lock: boolean
  pct: number | null
  exam: boolean
}
export type View = 'kanzlei' | 'cal' | 'set'

declare global {
  interface Window {
    __jtTL?: { floor: number; items: Sem[] }
    __jtView?: View
    legacy?: { goFloor(n: number): Promise<void> | void; setView(v: View): void }
  }
}

export const timeline = createStore({ floor: window.__jtTL?.floor ?? 1, items: window.__jtTL?.items ?? ([] as Sem[]) })
export const view = createStore({ v: (window.__jtView ?? 'kanzlei') as View })

window.addEventListener('jt:timeline', (e) => timeline.set((e as CustomEvent<{ floor: number; items: Sem[] }>).detail))
window.addEventListener('jt:view', (e) => view.set({ v: (e as CustomEvent<View>).detail }))

/** Gemeinsame Bewegung der App: Feder-Kurve aus dem Moodboard. */
export const EASE = { type: 'tween', ease: [0.32, 0.72, 0, 1], duration: 0.42 } as const
