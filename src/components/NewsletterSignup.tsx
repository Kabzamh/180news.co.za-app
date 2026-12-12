/**
 * Newsletter sign-up for the footer: posts straight to the newsroom's
 * public `newsroom_subscriptions` table (RLS allows public inserts).
 * A hidden honeypot field quietly discards bot submissions.
 */
import { Check, Mail } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { subscribeNewsletter } from '../lib/newsroom'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type Status = 'idle' | 'busy' | 'done' | 'already' | 'invalid' | 'error'

export function NewsletterSignup() {
  const [email, setEmail] = useState('')
  const [trap, setTrap] = useState('')
  const [status, setStatus] = useState<Status>('idle')

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (status === 'busy') return
    const value = email.trim()
    if (!EMAIL_RE.test(value)) {
      setStatus('invalid')
      return
    }
    if (trap) {
      // A bot filled the hidden field: pretend it worked and store nothing.
      setStatus('done')
      return
    }
    setStatus('busy')
    const result = await subscribeNewsletter(value)
    if (result === 'ok') {
      setEmail('')
      setStatus('done')
    } else {
      setStatus(result)
    }
  }

  if (status === 'done' || status === 'already') {
    return (
      <div className="mt-4 max-w-sm border border-white/25 bg-white/10 px-4 py-3" role="status">
        <h2 className="flex items-center gap-2.5 text-sm font-black uppercase tracking-[0.06em]">
          <Check size={17} strokeWidth={2.4} className="shrink-0 text-white/75" aria-hidden="true" />
          {status === 'done' ? "You're on the list" : 'Already subscribed'}
        </h2>
        <p className="text-[15px] text-white/85">
          {status === 'done'
            ? 'The 180news briefing will land in your inbox.'
            : 'This email address already receives the 180news briefing.'}
        </p>
      </div>
    )
  }

  return (
    <div className="mt-4 max-w-sm border border-white/25 bg-white/10 px-4 py-3">
      <h2 className="flex items-center gap-2.5 text-sm font-black uppercase tracking-[0.06em]">
        <Mail size={17} strokeWidth={2.2} className="shrink-0 text-white/75" aria-hidden="true" />
        Newsletter
      </h2>
      <p className="text-[15px] text-white/85">The day's top stories, straight to your inbox.</p>
      <form onSubmit={submit} className="mt-3 flex flex-wrap gap-2">
        <label className="sr-only" htmlFor="newsletter-email">
          Email address
        </label>
        <input
          id="newsletter-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            if (status === 'invalid' || status === 'error') setStatus('idle')
          }}
          placeholder="you@example.com"
          className="h-11 min-w-0 flex-1 rounded-lg border border-white/30 bg-white px-3.5 text-[15px] text-ink outline-none placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-white/40"
        />
        <input
          type="text"
          name="company"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          value={trap}
          onChange={(e) => setTrap(e.target.value)}
          className="hidden"
        />
        <button
          type="submit"
          disabled={status === 'busy'}
          className="h-11 shrink-0 cursor-pointer rounded-lg bg-brand px-4 text-[15px] font-bold text-white transition-colors hover:bg-brand-strong disabled:cursor-progress disabled:opacity-70"
        >
          {status === 'busy' ? 'Joining…' : 'Subscribe'}
        </button>
      </form>
      {status === 'invalid' && (
        <p role="alert" className="mt-2 text-sm font-bold text-white">
          Enter a valid email address.
        </p>
      )}
      {status === 'error' && (
        <p role="alert" className="mt-2 text-sm font-bold text-white">
          Couldn't subscribe — please try again.
        </p>
      )}
    </div>
  )
}
