import { createPortal } from 'react-dom'
import { UpdatePill } from '@/features/UpdatePill'
import { Splash } from '@/features/splash/Splash'
import { Timeline } from '@/features/topbar/Timeline'
import { Dock } from '@/features/topbar/Dock'
import { TodayCard } from '@/features/today/TodayCard'
import { QuoteCard } from '@/features/today/QuoteCard'
import { HoverCard } from '@/features/world/HoverCard'
import { Places } from '@/features/world/Places'
import { LearnCard } from '@/features/today/LearnCard'
import { Widgets } from '@/features/today/Widgets'
import { LearnLog } from '@/features/learnlog/LearnLog'

/**
 * Die Oberfläche wird Stück für Stück auf React umgezogen. Bis dahin bleibt das
 * bestehende Markup in index.html, und React hängt seine Teile per Portal an die
 * passenden Stellen. Die 3D-Kanzlei läuft unverändert mit Three.js.
 */
function Slot({ host, children }: { host: string; children: React.ReactNode }) {
  const el = document.getElementById(host)
  return el ? createPortal(children, el) : null
}

export function App() {
  return (
    <>
      <Splash />
      <Slot host="winR">
        <UpdatePill />
      </Slot>
      <Slot host="tl">
        <Timeline />
      </Slot>
      <Slot host="dock">
        <Dock />
      </Slot>
      <TodayCard />
      <QuoteCard />
      <LearnCard />
      <Widgets />
      <Slot host="orte">
        <Places />
      </Slot>
      <HoverCard />
      <LearnLog />
    </>
  )
}
