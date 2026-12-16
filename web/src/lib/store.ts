import { useSyncExternalStore } from 'react'

/** Kleiner Zustandsspeicher, den React-Teile und der bestehende Code gemeinsam nutzen. */
export function createStore<S extends object>(initial: S) {
  let state = initial
  const subs = new Set<() => void>()
  return {
    get: () => state,
    set(patch: Partial<S>) {
      state = { ...state, ...patch }
      subs.forEach((f) => f())
    },
    subscribe(f: () => void) {
      subs.add(f)
      return () => subs.delete(f)
    },
    use<T>(pick: (s: S) => T): T {
      // eslint-disable-next-line react-hooks/rules-of-hooks
      return useSyncExternalStore(this.subscribe, () => pick(state))
    },
  }
}
