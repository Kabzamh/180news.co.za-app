import { useEffect, useState } from 'react'
import { demographicsDone } from '../lib/demographics'
import {
  enablePushNotifications,
  ensurePushSubscription,
  markPushDismissed,
  pushDismissed,
  pushPermission,
} from '../lib/pushNotify'

/**
 * Notification opt-in card, styled like the Google News ask: floats above
 * the page, never blocks browsing. Waits until the demographics card has
 * had its turn (both share the bottom slot), then offers the browser's
 * native permission pop-up. "Not now" hides it for a month; readers who
 * already granted are silently re-subscribed instead of nagged.
 */
export function PushPrompt() {
  const [open, setOpen] = useState(false)
  const [raised, setRaised] = useState(false)
  const [busy, setBusy] = useState(false)
  const [granted, setGranted] = useState(false)

  useEffect(() => {
    const permission = pushPermission()
    if (permission === 'granted') {
      void ensurePushSubscription()
      return
    }
    if (permission !== 'default' || pushDismissed()) return
    let cancelled = false
    const maybeOpen = (force = false) => {
      if (cancelled || pushDismissed() || open) return
      if (pushPermission() !== 'default') return
      // The demographics card owns the bottom slot first; after the force
      // delay we stack above it instead of waiting forever for an answer.
      const waitingOnDemographics = !demographicsDone()
      if (waitingOnDemographics && !force) return
      setRaised(waitingOnDemographics)
      setOpen(true)
    }
    const delay = window.setTimeout(() => maybeOpen(), 8_000)
    const forceDelay = window.setTimeout(() => maybeOpen(true), 45_000)
    const poll = window.setInterval(() => maybeOpen(), 1_500)
    return () => {
      cancelled = true
      window.clearTimeout(delay)
      window.clearTimeout(forceDelay)
      window.clearInterval(poll)
    }
    // `open` intentionally omitted: the guards inside maybeOpen are enough
    // and re-running the effect would restart the timers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function dismiss() {
    markPushDismissed()
    setOpen(false)
  }

  async function allow() {
    if (busy) return
    setBusy(true)
    const result = await enablePushNotifications()
    setBusy(false)
    if (result === 'granted') {
      setGranted(true)
      window.setTimeout(() => setOpen(false), 1_800)
    } else if (result === 'denied') {
      // The browser itself said no — asking again this month is pointless.
      markPushDismissed()
      setOpen(false)
    } else {
      // Unsupported or the newsroom was unreachable: close without the
      // dismiss flag so a later visit can offer it again.
      setOpen(false)
    }
  }

  if (!open) return null

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 z-50 flex justify-center px-3 ${
        raised ? 'bottom-44' : 'bottom-0 pb-3 sm:pb-4'
      }`}
    >
      <div
        role="dialog"
        aria-label="Enable news notifications"
        className="pointer-events-auto w-full max-w-3xl rounded-xl border border-line bg-paper/95 p-4 shadow-[0_-8px_30px_rgba(15,23,42,0.18)] backdrop-blur"
      >
        <div className="flex items-start gap-3">
          <img
            src="/icons/icon-192.png"
            alt=""
            width={40}
            height={40}
            className="mt-0.5 h-10 w-10 shrink-0 rounded-lg"
          />
          <div className="min-w-0 flex-1">
            <p className="font-serif text-base font-bold text-ink">
              {granted ? 'Notifications are on' : 'Never miss a breaking story'}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">
              {granted
                ? "You're all set — we'll pop up the moment 180NEWS publishes."
                : 'Get a pop-up the instant we publish — the Google News way. Only breaking stories, no spam.'}
            </p>
            {!granted && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={allow}
                  disabled={busy}
                  className="rounded-lg bg-navy px-4 py-2 text-sm font-bold text-white hover:bg-navy-deep disabled:opacity-60"
                >
                  {busy ? 'Asking…' : 'Enable notifications'}
                </button>
                <button
                  type="button"
                  onClick={dismiss}
                  className="rounded-lg px-3 py-2 text-sm font-bold text-muted hover:bg-ink/10 hover:text-ink"
                >
                  Not now
                </button>
              </div>
            )}
          </div>
          {!granted && (
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss notification prompt"
              className="shrink-0 rounded-lg px-2 py-1 text-lg leading-none text-muted hover:bg-ink/10 hover:text-ink"
            >
              ✕
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
