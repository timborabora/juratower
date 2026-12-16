/**
 * Brücke zum bestehenden Code in public/legacy. Der läuft noch als klassische Skripte
 * und wird Stück für Stück durch React-Komponenten ersetzt. Er erreicht die neuen Teile
 * über `window.jt` und hört auf Ereignisse mit dem Präfix `jt:`.
 */
export interface JtApi {
  checkUpdate(manual?: boolean): void
}

declare global {
  interface Window {
    jt?: JtApi
  }
}

export function expose(api: JtApi) {
  window.jt = api
}

/** Meldet dem bestehenden Code eine Änderung, z. B. damit die Einstellungen neu zeichnen. */
export function emit<T>(name: string, detail: T) {
  window.dispatchEvent(new CustomEvent('jt:' + name, { detail }))
}
