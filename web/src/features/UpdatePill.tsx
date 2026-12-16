import { ArrowRight, CircleAlert, Download, Check, RefreshCw, LoaderCircle } from 'lucide-react'
import { cn } from '@/lib/utils'
import { updates, checkUpdate, installUpdate, relaunch, type UpdState } from './update'

const TITLE: Partial<Record<UpdState, string>> = {
  idle: 'Nach Updates suchen',
  avail: 'Update herunterladen und installieren',
  ready: 'Juratower neu starten, um das Update zu nutzen',
  error: 'Erneut versuchen',
}

/** Kleine Update-Anzeige oben rechts in der Fensterleiste. */
export function UpdatePill() {
  const { state, pct, version, next } = updates.use((s) => s)
  const v = version ? 'v' + version : ''
  const busy = state === 'checking' || state === 'loading'
  const strong = state === 'avail' || state === 'ready'

  const onClick = () => {
    if (state === 'avail') installUpdate()
    else if (state === 'ready') relaunch()
    else checkUpdate(true)
  }

  const icon = {
    idle: <RefreshCw />,
    checking: <LoaderCircle className="animate-spin" />,
    latest: <Check />,
    avail: <Download />,
    loading: <LoaderCircle className="animate-spin" />,
    ready: <ArrowRight />,
    error: <CircleAlert />,
  }[state]

  const label = {
    idle: v || 'Updates',
    checking: 'Suche …',
    latest: `Aktuell ${v}`,
    avail: `Update ${next} laden`,
    loading: `Lädt … ${pct} %`,
    ready: 'Neu starten',
    error: 'Fehlgeschlagen · nochmal',
  }[state]

  return (
    <button
      type="button"
      aria-live="polite"
      title={TITLE[state] ?? ''}
      disabled={busy}
      onClick={onClick}
      style={state === 'loading' ? { ['--p' as string]: pct + '%' } : undefined}
      className={cn(
        'absolute top-1/2 right-3.5 flex h-6 -translate-y-1/2 cursor-pointer items-center gap-1.5 overflow-hidden rounded-full border px-2.5 pl-2 text-xs font-medium',
        'border-border bg-card/70 text-muted-foreground transition-[background-color,color,border-color,filter] duration-200',
        'hover:enabled:bg-card hover:enabled:text-foreground disabled:cursor-default',
        '[&_svg]:size-[13px] [&_svg]:shrink-0',
        strong && 'border-primary bg-primary text-primary-foreground hover:enabled:bg-primary hover:enabled:text-primary-foreground hover:enabled:brightness-110',
        state === 'latest' && 'text-ok',
        state === 'error' && 'text-destructive',
        state === 'loading' &&
          'text-foreground [background:linear-gradient(90deg,color-mix(in_srgb,var(--primary)_18%,var(--card))_var(--p),var(--card)_var(--p))]',
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  )
}
