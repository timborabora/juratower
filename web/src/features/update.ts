import { createStore } from '@/lib/store'
import { tauri, type Update } from '@/lib/tauri'
import { emit } from '@/legacy'

export type UpdState = 'idle' | 'checking' | 'latest' | 'avail' | 'loading' | 'ready' | 'error'

export const updates = createStore({
  state: 'idle' as UpdState,
  pct: 0,
  version: '',
  next: '' as string,
})

let pending: Update | null = null
let latestTimer = 0

function tell(msg: string | null) {
  emit('update', { version: updates.get().version, msg })
}

export async function checkUpdate(manual = false) {
  const s = updates.get().state
  if (!tauri?.updater || s === 'loading' || s === 'ready') return
  if (manual) updates.set({ state: 'checking' })
  try {
    pending = await tauri.updater.check()
    if (pending) {
      updates.set({ state: 'avail', next: pending.version })
      tell(`Version ${pending.version} ist verfügbar.`)
    } else if (manual) {
      updates.set({ state: 'latest' })
      tell('Du hast die neueste Version.')
      clearTimeout(latestTimer)
      latestTimer = window.setTimeout(() => {
        if (updates.get().state === 'latest') updates.set({ state: 'idle' })
      }, 3500)
    } else {
      updates.set({ state: 'idle' })
    }
  } catch (e) {
    updates.set({ state: manual ? 'error' : 'idle' })
    if (manual) tell('Update-Prüfung fehlgeschlagen: ' + e)
  }
}

export async function installUpdate() {
  if (!pending) return
  updates.set({ state: 'loading', pct: 0 })
  try {
    let got = 0
    let total = 0
    await pending.downloadAndInstall((ev) => {
      if (ev.event === 'Started') total = ev.data.contentLength ?? 0
      else if (ev.event === 'Progress') {
        got += ev.data.chunkLength
        if (total) updates.set({ pct: Math.min(100, Math.round((got / total) * 100)) })
      }
    })
    updates.set({ state: 'ready' })
  } catch (e) {
    console.error(e)
    updates.set({ state: 'error' })
  }
}

export function relaunch() {
  tauri?.process?.relaunch()
}

/** Startet die Prüfung beim Öffnen und danach alle 6 Stunden. */
export function startUpdates() {
  if (!tauri) return
  tauri.app
    ?.getVersion()
    .then((v) => {
      updates.set({ version: v })
      tell(null)
    })
    .catch(() => {})
  window.setTimeout(() => checkUpdate(false), 400)
  window.setInterval(() => checkUpdate(false), 6 * 3600 * 1000)
}
