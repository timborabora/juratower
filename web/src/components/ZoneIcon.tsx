import type { CSSProperties } from 'react'

/**
 * Symbol eines Rechtsgebiets im runden Knopf. Die Zeichnungen liegen in public/legacy/js/base.js
 * (ZICON), damit Legacy und React dieselben Pfade nutzen. Die Pfade sind feste Zeichenketten der App.
 */
declare global {
  interface Window {
    ZICON?: Record<string, string>
  }
}

const SIZE = { s: 'zi s', m: 'zi', l: 'zi l' } as const

export function ZoneIcon({ zone, color, size = 'm', glass = false }: { zone: string; color: string; size?: keyof typeof SIZE; glass?: boolean }) {
  const paths = window.ZICON?.[zone]
  if (!paths) return null
  return (
    <span className={SIZE[size] + (glass ? ' glass' : '')} style={{ '--zc': color } as CSSProperties} aria-hidden="true">
      <svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: paths }} />
    </span>
  )
}
