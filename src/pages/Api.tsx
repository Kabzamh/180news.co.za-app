import { Check, Copy, ExternalLink } from 'lucide-react'
import { useEffect, useState } from 'react'
import { SECTION_BY_ID } from '../lib/feed/sources'
import { useTitle } from '../lib/extras'
import { NEWSROOM_API_HREF, loadNewsroom } from '../lib/newsroom'

/**
 * The public API's front door: explains the endpoint the site itself reads,
 * shows a live sample of what it returns, and keeps the raw JSON one click
 * away for anyone who wants it.
 */
export default function Api() {
  useTitle('Public API')
  const [state, setState] = useState<'checking' | 'live' | 'down'>('checking')
  const [sample, setSample] = useState<{ stories: number; sections: string[]; ads: number; crawl: string | null; headlines: string[] } | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let alive = true
    void loadNewsroom().then((desk) => {
      if (!alive) return
      if (!desk) {
        setState('down')
        return
      }
      setState('live')
      setSample({
        stories: desk.articles.length,
        sections: (desk.layout ?? []).map((id) => SECTION_BY_ID[id]?.label ?? id),
        ads: Object.values(desk.ads).filter(Boolean).length,
        crawl: desk.crawlMessage,
        headlines: desk.articles.slice(0, 3).map((a) => a.title),
      })
    })
    return () => {
      alive = false
    }
  }, [])

  const copyUrl = () => {
    void navigator.clipboard.writeText(NEWSROOM_API_HREF).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  const badge =
    state === 'checking'
      ? { label: 'Checking…', tone: 'bg-line text-body' }
      : state === 'live'
        ? { label: 'Live', tone: 'bg-[#dff5e8] text-[#0b5a2e]' }
        : { label: 'Unavailable', tone: 'bg-brand-tint text-brand' }

  return (
    <div className="wrap max-w-[980px] pt-7 md:pt-10">
      <header className="relative border-t border-line pt-4 before:absolute before:-top-px before:left-0 before:h-1.5 before:w-24 before:bg-brand before:content-['']">
        <h1 className="text-4xl font-black uppercase leading-none tracking-[-0.02em] md:text-5xl">180news public API</h1>
      </header>

      <div className="mt-6 max-w-[68ch] space-y-4 text-[17px] leading-relaxed text-body">
        <p>
          This is the endpoint the front page itself reads: one GET returns the whole newsroom payload — published stories, the section
          order, adverts, the crawl line and contact details — as JSON. It's public, free, and needs no sign-up.
        </p>
      </div>

      <section aria-labelledby="endpoint" className="mt-10">
        <h2 id="endpoint" className="text-2xl font-extrabold tracking-tight">
          The endpoint
        </h2>
        <div className="mt-3 border border-line">
          <div className="flex flex-wrap items-center gap-3 border-b border-line bg-wash px-4 py-3">
            <span className="rounded bg-navy px-2 py-0.5 text-[12.5px] font-black text-white">GET</span>
            <span className="min-w-0 flex-1 break-all font-mono text-[13.5px] text-body">{NEWSROOM_API_HREF}</span>
            <button
              type="button"
              onClick={copyUrl}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 border-2 border-navy px-3 text-[13px] font-extrabold text-navy transition-colors hover:bg-navy hover:text-white"
            >
              {copied ? <Check size={15} strokeWidth={2.6} /> : <Copy size={15} strokeWidth={2.4} />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            <a
              href={NEWSROOM_API_HREF}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 bg-brand px-3 text-[13px] font-extrabold text-white transition-colors hover:bg-brand-strong"
            >
              <ExternalLink size={15} strokeWidth={2.4} />
              Open live JSON
            </a>
          </div>
          <div className="px-4 py-3">
            <p className="text-[15px] leading-relaxed text-body">
              Responses are <code className="rounded bg-wash px-1.5 py-0.5 text-[13.5px]">application/json</code>. The key in the URL is
              the project's public anon key — it's already in this site's own code, by design, and only ever reads published content.
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="live" className="mt-10">
        <h2 id="live" className="text-2xl font-extrabold tracking-tight">
          What it's returning right now
        </h2>
        <div className="mt-3 border border-line px-4 py-4">
          <span className={`inline-block rounded-full px-2.5 py-1 text-[12.5px] font-bold ${badge.tone}`}>{badge.label}</span>
          {sample && (
            <ul className="mt-3 grid gap-2 text-[15.5px] text-body sm:grid-cols-2">
              <li>
                <span className="font-extrabold text-ink">{sample.stories}</span> published stories
              </li>
              <li>
                <span className="font-extrabold text-ink">{sample.sections.length}</span> sections in order: {sample.sections.join(' · ') || '—'}
              </li>
              <li>
                <span className="font-extrabold text-ink">{sample.ads}</span> advert slots
              </li>
              <li>
                Crawl line: <span className="font-semibold text-ink">{sample.crawl || '—'}</span>
              </li>
            </ul>
          )}
          {sample && sample.headlines.length > 0 && (
            <div className="mt-4 border-t border-line pt-3">
              <p className="text-[13px] font-black uppercase tracking-[0.05em] text-muted">First stories in the payload</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-[15.5px] text-body">
                {sample.headlines.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ol>
            </div>
          )}
          {state === 'down' && (
            <p className="mt-3 text-[15px] text-body">
              The newsroom API didn't answer just now — try the raw link again in a moment.
            </p>
          )}
        </div>
      </section>

      <section aria-labelledby="example" className="mt-10 mb-12">
        <h2 id="example" className="text-2xl font-extrabold tracking-tight">
          Try it from a terminal
        </h2>
        <pre className="mt-3 overflow-x-auto border border-line bg-wash px-4 py-3 text-[13.5px] leading-relaxed text-body">
          <code>{`curl "${NEWSROOM_API_HREF}"`}</code>
        </pre>
        <p className="mt-3 max-w-[68ch] text-[16px] leading-relaxed text-body">
          Reasonable personal and internal use is welcome. If you're building something bigger, email the newsroom first so we can keep
          the endpoint fast for everyone.
        </p>
      </section>
    </div>
  )
}
