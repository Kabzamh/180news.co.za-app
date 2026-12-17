/**
 * Newsletter sign-up, shown as a full-width strip above the footer columns:
 * intro on the left, form on the right (stacked on mobile). Posts straight
 * to the newsroom's public `newsroom_subscriptions` table (RLS allows
 * public inserts). A hidden honeypot field quietly discards bot submissions.
 */
import { Check, Mail } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { subscribeNewsletter } from '../lib/newsroom'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Demographics the newsroom asks for at sign-up — all optional. */
const AREAS = [
  'Gauteng',
  'Western Cape',
  'KwaZulu-Natal',
  'Eastern Cape',
  'Free State',
  'Limpopo',
  'Mpumalanga',
  'North West',
  'Northern Cape',
  'Outside South Africa',
]
const AGE_GROUPS = ['Under 18', '18–24', '25–34', '35–44', '45–54', '55–64', '65+', 'Prefer not to say']
const GENDERS = ['Female', 'Male', 'Non-binary', 'Prefer not to say']

type Status = 'idle' | 'busy' | 'done' | 'already' | 'invalid' | 'error'

export function NewsletterSignup() {
  const [email, setEmail] = useState('')
  const [area, setArea] = useState('')
  const [ageGroup, setAgeGroup] = useState('')
  const [gender, setGender] = useState('')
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
    const result = await subscribeNewsletter(value, { area, ageGroup, gender })
    if (result === 'ok') {
      setEmail('')
      setArea('')
      setAgeGroup('')
      setGender('')
      setStatus('done')
    } else {
      setStatus(result)
    }
  }

  if (status === 'done' || status === 'already') {
    return (
      <div role="status">
        <h2 className="flex items-center gap-2.5 text-sm font-black uppercase tracking-[0.06em]">
          <Check size={17} strokeWidth={2.4} className="shrink-0 text-white/75" aria-hidden="true" />
          {status === 'done' ? "You're on the list" : 'Already subscribed'}
        </h2>
        <p className="mt-1 text-[15px] text-white/85">
          {status === 'done'
            ? 'The 180news briefing will land in your inbox.'
            : 'This email address already receives the 180news briefing.'}
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
      <div className="md:max-w-md">
        <h2 className="flex items-center gap-2.5 text-sm font-black uppercase tracking-[0.06em]">
          <Mail size={17} strokeWidth={2.2} className="shrink-0 text-white/75" aria-hidden="true" />
          Newsletter
        </h2>
        <p className="mt-1 text-[15px] text-white/85">The day's top stories, straight to your inbox.</p>
      </div>
      <form onSubmit={submit} className="flex w-full flex-wrap gap-2 md:w-auto md:shrink-0">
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
          className="h-11 min-w-0 flex-1 rounded-lg border border-white/30 bg-white px-3.5 text-[15px] text-ink outline-none placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-white/40 md:w-[300px] md:flex-none"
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
          className="h-11 shrink-0 cursor-pointer rounded-lg bg-brand px-5 text-[15px] font-bold text-white transition-colors hover:bg-brand-strong disabled:cursor-progress disabled:opacity-70"
        >
          {status === 'busy' ? 'Joining…' : 'Subscribe'}
        </button>
        <label className="sr-only" htmlFor="newsletter-area">
          Area
        </label>
        <select
          id="newsletter-area"
          value={area}
          onChange={(e) => setArea(e.target.value)}
          aria-label="Area (optional)"
          className="h-11 min-w-0 flex-1 rounded-lg border border-white/30 bg-white px-3 text-[15px] text-ink outline-none focus:border-brand focus:ring-2 focus:ring-white/40 md:flex-none"
        >
          <option value="">Area (optional)</option>
          {AREAS.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="newsletter-age">
          Age group
        </label>
        <select
          id="newsletter-age"
          value={ageGroup}
          onChange={(e) => setAgeGroup(e.target.value)}
          aria-label="Age group (optional)"
          className="h-11 min-w-0 flex-1 rounded-lg border border-white/30 bg-white px-3 text-[15px] text-ink outline-none focus:border-brand focus:ring-2 focus:ring-white/40 md:flex-none"
        >
          <option value="">Age group (optional)</option>
          {AGE_GROUPS.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="newsletter-gender">
          Gender
        </label>
        <select
          id="newsletter-gender"
          value={gender}
          onChange={(e) => setGender(e.target.value)}
          aria-label="Gender (optional)"
          className="h-11 min-w-0 flex-1 rounded-lg border border-white/30 bg-white px-3 text-[15px] text-ink outline-none focus:border-brand focus:ring-2 focus:ring-white/40 md:flex-none"
        >
          <option value="">Gender (optional)</option>
          {GENDERS.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
        {status === 'invalid' && (
          <p role="alert" className="w-full text-sm font-bold text-white">
            Enter a valid email address.
          </p>
        )}
        {status === 'error' && (
          <p role="alert" className="w-full text-sm font-bold text-white">
            Couldn't subscribe — please try again.
          </p>
        )}
      </form>
    </div>
  )
}
