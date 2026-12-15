import { useMemo } from 'react'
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

/** Gentle falling snow over the page: decorative, pointer-transparent, and hidden for reduced motion. */
export function FallingSnow() {
  const flakes = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        left: `${(i * 61) % 100}%`, // spread across the width, no clumping
        size: 3 + ((i * 7) % 4) * 1.5, // 3 – 7.5px
        duration: 13 + ((i * 5) % 9), // 13 – 21 seconds
        delay: -((i * 3.7) % 18), // start mid-fall, no waiting at the top
        opacity: 0.45 + ((i * 3) % 5) * 0.1, // 0.45 – 0.85
      })),
    [],
  )
  if (!festiveGreeting()) return null
  return (
    <div className="snow-layer" aria-hidden="true">
      {flakes.map((flake, i) => (
        <span
          key={i}
          className="snowflake"
          style={{
            left: flake.left,
            width: flake.size,
            height: flake.size,
            opacity: flake.opacity,
            animationDuration: `${flake.duration}s`,
            animationDelay: `${flake.delay}s`,
          }}
        />
      ))}
    </div>
  )
}
