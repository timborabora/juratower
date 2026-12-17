import { createPortal } from 'react-dom'
import { pickQuote } from '@/features/splash/quotes'

/** Karte „Spruch des Tages“: derselbe Spruch wie auf dem Startbildschirm dieses Starts. */

export function QuoteCard() {
  const host = document.getElementById('quoteCard')
  if (!host) return null
  const q = pickQuote()
  return createPortal(
    <figure className="m-0 flex flex-col gap-1.5">
      <h3 className="m-0 text-[12px] font-medium text-muted-foreground">Spruch des Tages</h3>
      <blockquote className="m-0 text-[13.5px] leading-snug font-medium">„{q.text}“</blockquote>
      {q.de && <p className="m-0 text-xs leading-snug text-muted-foreground">{q.de}</p>}
      <figcaption className="text-[11.5px] text-muted-foreground">
        {q.who}
        {q.where ? ` · ${q.where}` : ''}
      </figcaption>
    </figure>,
    host,
  )
}
