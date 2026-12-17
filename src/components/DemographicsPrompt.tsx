import { useEffect, useState, type FormEvent } from 'react'
import {
  AREAS,
  AGE_GROUPS,
  GENDERS,
  demographicsDone,
  markDemographicsDone,
} from '../lib/demographics'
import { getVisitorId, saveVisitorDemographics } from '../lib/newsroom'

/**
 * First-visit, fully optional demographics ask (area, age group, gender).
 * Appears once — answering or dismissing sets the done flag — floats above
 * the page without blocking browsing, and never interrupts a reader who
 * ignores it (the close button and "No thanks" both just set the flag).
 */
export function DemographicsPrompt() {
  const [open, setOpen] = useState(false)
  const [area, setArea] = useState('')
  const [ageGroup, setAgeGroup] = useState('')
  const [gender, setGender] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (demographicsDone()) return
    getVisitorId()
    const timer = window.setTimeout(() => setOpen(true), 1500)
    return () => window.clearTimeout(timer)
  }, [])

  function dismiss() {
    markDemographicsDone()
    setOpen(false)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy || !area || !ageGroup || !gender) return
    setBusy(true)
    const ok = await saveVisitorDemographics({ area, ageGroup, gender })
    setBusy(false)
    if (ok) {
      markDemographicsDone()
      setSaved(true)
      window.setTimeout(() => setOpen(false), 1600)
    } else {
      // Offline or blocked: close without the done flag so we can ask again later.
      setOpen(false)
    }
  }

  if (!open) return null

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-3 sm:pb-4">
      <form
        onSubmit={submit}
        role="dialog"
        aria-label="Tell us where you read from"
        className="pointer-events-auto w-full max-w-3xl rounded-xl border border-line bg-paper/95 p-4 shadow-[0_-8px_30px_rgba(15,23,42,0.18)] backdrop-blur"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-serif text-base font-bold text-ink">Tell us where you read from</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">
              Optional and anonymous — no name, no email. Your answers only shape the Audience report: how many
              visits and article reads come from each area, age group and gender.
            </p>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss demographics prompt"
            className="shrink-0 rounded-lg px-2 py-1 text-lg leading-none text-muted hover:bg-ink/10 hover:text-ink"
          >
            ✕
          </button>
        </div>

        {saved ? (
          <p className="mt-3 text-sm font-bold text-brand">Thanks — noted.</p>
        ) : (
          <>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <label className="text-xs font-bold uppercase tracking-wide text-muted">
                Area
                <select
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  required
                  className="mt-1 h-11 w-full rounded-lg border border-ink/35 bg-white px-3 text-[15px] text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/30"
                >
                  <option value="">Choose…</option>
                  {AREAS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-bold uppercase tracking-wide text-muted">
                Age group
                <select
                  value={ageGroup}
                  onChange={(e) => setAgeGroup(e.target.value)}
                  required
                  className="mt-1 h-11 w-full rounded-lg border border-ink/35 bg-white px-3 text-[15px] text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/30"
                >
                  <option value="">Choose…</option>
                  {AGE_GROUPS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-bold uppercase tracking-wide text-muted">
                Gender
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  required
                  className="mt-1 h-11 w-full rounded-lg border border-ink/35 bg-white px-3 text-[15px] text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/30"
                >
                  <option value="">Choose…</option>
                  {GENDERS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="mt-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={dismiss}
                className="rounded-lg px-3 py-2 text-sm font-bold text-muted hover:text-ink"
              >
                No thanks
              </button>
              <button
                type="submit"
                disabled={busy || !area || !ageGroup || !gender}
                className="rounded-lg bg-brand px-5 py-2 text-sm font-bold text-white transition-colors hover:bg-brand-strong disabled:cursor-progress disabled:opacity-70"
              >
                {busy ? 'Saving…' : 'Save'}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  )
}
