import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import logo from './logo.svg?raw'
import { pickQuote } from './quotes'
import './splash.css'

/** Ladeschritte, die der bestehende Code über `jt:boot` meldet. */
type Step = 'start' | 'notes' | 'pdf' | 'anki' | 'done'
const ORDER: Step[] = ['start', 'notes', 'pdf', 'anki', 'done']
/** Jeder Schritt bleibt mindestens so lange stehen, damit man ihn lesen kann. */
const STEP_MS = 420
const STEPS: Record<Step, { pct: number; text: string }> = {
  start: { pct: 14, text: 'Licht an in der Kanzlei …' },
  notes: { pct: 42, text: 'Frau Nowak holt deine Akten …' },
  pdf: { pct: 66, text: 'Skripte werden einsortiert …' },
  anki: { pct: 86, text: 'Dr. Brandt mischt die Karteikarten …' },
  done: { pct: 100, text: 'Bereit.' },
}
/** So lange bleibt er mindestens, damit die Animation durchläuft und das Zitat lesbar ist. */
const MIN_MS = 3000
/** Spätestens dann verschwindet er, auch wenn etwas hängt. */
const MAX_MS = 12000

declare global {
  interface Window {
    __jtBoot?: Step
  }
}

export function Splash() {
  const host = document.getElementById('splash')
  const quote = useMemo(pickQuote, [])
  const [target, setStep] = useState<Step>(window.__jtBoot ?? 'start')
  const [shown, setShown] = useState(0)
  const step = ORDER[shown]
  const [out, setOut] = useState(false)
  const [gone, setGone] = useState(false)
  const [minOver, setMinOver] = useState(false)

  useEffect(() => {
    const onBoot = (e: Event) => setStep((e as CustomEvent<Step>).detail)
    window.addEventListener('jt:boot', onBoot)
    const tMin = window.setTimeout(() => setMinOver(true), MIN_MS)
    const tMax = window.setTimeout(() => setStep('done'), MAX_MS)
    return () => {
      window.removeEventListener('jt:boot', onBoot)
      clearTimeout(tMin)
      clearTimeout(tMax)
    }
  }, [])

  // Angezeigter Schritt läuft dem echten Ladestand hinterher, nie schneller als STEP_MS
  useEffect(() => {
    if (shown >= ORDER.indexOf(target)) return
    const t = window.setTimeout(() => setShown((i) => i + 1), STEP_MS)
    return () => clearTimeout(t)
  }, [shown, target])

  useEffect(() => {
    if (step === 'done' && minOver) setOut(true)
  }, [step, minOver])

  useEffect(() => {
    if (!host) return
    host.classList.toggle('jt-out', out)
    if (!out) return
    const t = window.setTimeout(() => {
      host.remove()
      setGone(true)
    }, 520)
    return () => clearTimeout(t)
  }, [out, host])

  if (!host || gone) return null
  const s = STEPS[step]

  return createPortal(
    <div className="jt-splash" onClick={() => step === 'done' && setOut(true)}>
      <div dangerouslySetInnerHTML={{ __html: logo }} />
      <div className="jt-rise flex flex-col items-center gap-4" style={{ animationDelay: '0.9s' }}>
        <div className="text-[22px] font-semibold tracking-[-0.02em]">Juratower</div>
        <div className="flex flex-col items-center gap-2">
          <div className="jt-bar" role="progressbar" aria-valuenow={s.pct} aria-valuemin={0} aria-valuemax={100}>
            <i style={{ width: s.pct + '%' }} />
          </div>
          <div className="text-xs text-muted-foreground" aria-live="polite">
            {s.text}
          </div>
        </div>
      </div>
      <figure className="jt-quote m-0">
        <div className="jt-rise" style={{ animationDelay: '1.2s' }}>
          <blockquote className="m-0 text-[15px] leading-relaxed text-balance">„{quote.text}“</blockquote>
          {quote.de && <p className="m-0 mt-1.5 text-[13px] text-muted-foreground text-balance">{quote.de}</p>}
          <figcaption className="mt-2.5 text-xs text-muted-foreground">
            <span className="font-medium text-foreground/80">{quote.who}</span>
            {quote.where && <span> · {quote.where}</span>}
          </figcaption>
        </div>
      </figure>
    </div>,
    host,
  )
}
