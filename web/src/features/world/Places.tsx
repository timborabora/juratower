import { BookOpen, Database, Landmark, Trees } from 'lucide-react'
import { act, hud, type Hud } from '@/features/today/store'

type Extra = Hud & { fplan?: { heute: number; offen: number; plan: number } }

const GLASS =
  'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-[rgb(22_24_38/.62)] px-3 text-[12.5px] font-medium text-white backdrop-blur-xl transition-colors hover:bg-[rgb(22_24_38/.8)] [&_svg]:size-[15px]'

const PLACES = [
  { id: 'court', label: 'Gericht', Icon: Landmark },
  { id: 'lib', label: 'Bibliothek', Icon: BookOpen },
  { id: 'park', label: 'Park', Icon: Trees },
] as const

/** Knöpfe zu den Gebäuden unten links, am Gericht mit der Zahl der offenen Fälle.
 *  Ohne eigene Daten steht darüber, dass die Akten nur Beispiele sind. */
export function Places() {
  const h = hud.use((s) => s.d) as Extra | null
  if (!h || h.locked) return null
  const cases = h.fplan ? h.fplan.heute + h.fplan.offen : 0
  return (
    <>
      {h.demo && (
        <button type="button" className={GLASS} onClick={() => act()?.openEinst?.('daten')}>
          <Database aria-hidden="true" /> Beispieldaten. Eigene verbinden
        </button>
      )}
      <div className="flex gap-1.5">
        {PLACES.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            className={GLASS}
            onClick={(e) => act()?.openGeb?.(id, e.detail === 0)}
            aria-label={id === 'court' && cases ? `${label}, ${cases} ${cases === 1 ? 'offener Fall' : 'offene Fälle'}` : undefined}
          >
            <Icon aria-hidden="true" />
            {label}
            {id === 'court' && cases > 0 && (
              <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-white px-1 text-[11px] font-semibold text-[#161826] tabular-nums">{cases}</span>
            )}
          </button>
        ))}
      </div>
    </>
  )
}
