/**
 * Zugriff auf die Tauri-Schnittstelle. Die App setzt `withGlobalTauri`, damit der
 * bestehende Code sie über `window.__TAURI__` erreicht. Neue Teile nutzen sie typisiert
 * über diese Datei. Im Browser (Tests, Vite ohne Tauri) ist sie `null`.
 */
export type DownloadEvent =
  | { event: 'Started'; data: { contentLength?: number } }
  | { event: 'Progress'; data: { chunkLength: number } }
  | { event: 'Finished' }

export interface Update {
  version: string
  downloadAndInstall(onEvent: (e: DownloadEvent) => void): Promise<void>
}

interface TauriGlobal {
  updater?: { check(): Promise<Update | null> }
  process?: { relaunch(): Promise<void> }
  app?: { getVersion(): Promise<string> }
  core: { invoke<T = unknown>(cmd: string, args?: Record<string, unknown>): Promise<T> }
  event?: { listen<T>(name: string, cb: (e: { payload: T }) => void): Promise<() => void> }
}

declare global {
  interface Window {
    __TAURI__?: TauriGlobal
  }
}

export const tauri: TauriGlobal | null = window.__TAURI__ ?? null
