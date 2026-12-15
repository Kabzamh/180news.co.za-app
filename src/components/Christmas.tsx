import { festiveGreeting } from '../lib/festive'

/** The season's ribbon above the masthead; nothing to render for the rest of the year. */
export function FestiveRibbon() {
  const greeting = festiveGreeting()
  if (!greeting) return null
  return (
    <div className="relative z-40 bg-gradient-to-r from-[#0b3d2e] via-[#890303] to-[#0b3d2e] px-4 py-1.5 text-center text-[13px] font-bold text-white">
      <span aria-hidden="true">🎄 </span>
      {greeting}
      <span aria-hidden="true"> 🎄</span>
    </div>
  )
}
