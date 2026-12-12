import { useControl } from '../lib/control'
import { useTitle } from '../lib/extras'

export default function Privacy() {
  useTitle('Privacy policy')
  const { settings } = useControl()

  return (
    <div className="wrap max-w-[980px] pt-7 md:pt-10">
      <header className="relative border-t border-line pt-4 before:absolute before:-top-px before:left-0 before:h-1.5 before:w-24 before:bg-brand before:content-['']">
        <h1 className="text-4xl font-black uppercase leading-none tracking-[-0.02em] md:text-5xl">Privacy policy</h1>
      </header>

      <div className="mt-6 max-w-[68ch] space-y-4 text-[17px] leading-relaxed text-body">
        <p>
          180news is a front page for South African and international headlines. This page explains, in plain language, what we collect,
          what we don't, and what you can do about it. It follows South Africa's Protection of Personal Information Act (POPIA).
        </p>
        <p className="text-[15px] text-muted">Effective 12 December 2026.</p>
      </div>

      <section aria-labelledby="no-accounts" className="mt-10">
        <h2 id="no-accounts" className="text-2xl font-extrabold tracking-tight">
          No accounts, no cookies
        </h2>
        <p className="mt-3 max-w-[68ch] text-[16px] leading-relaxed text-body">
          Anyone can read 180news without signing in. We don't set cookies, we don't run advertising networks, and we don't buy or sell
          personal information. What the site remembers is stored in your own browser (see below) — we can't see it from our side.
        </p>
      </section>

      <section aria-labelledby="on-device" className="mt-10">
        <h2 id="on-device" className="text-2xl font-extrabold tracking-tight">
          What stays on your device
        </h2>
        <ul className="mt-3 max-w-[68ch] list-disc space-y-2 pl-5 text-[16px] leading-relaxed text-body">
          <li>Your saved stories and your weather city.</li>
          <li>A copy of the last headlines your browser read, so the page still shows something when a feed is unreachable.</li>
          <li>Your admin sign-in for this device, if you run the newsroom from it.</li>
        </ul>
        <p className="mt-3 max-w-[68ch] text-[16px] leading-relaxed text-body">
          All of it lives in your browser's local storage. Clearing your browser data removes it completely.
        </p>
      </section>

      <section aria-labelledby="newsletter" className="mt-10">
        <h2 id="newsletter" className="text-2xl font-extrabold tracking-tight">
          The newsletter
        </h2>
        <p className="mt-3 max-w-[68ch] text-[16px] leading-relaxed text-body">
          If you subscribe, we store your email address and the date you joined, and use it only to send you the 180news briefing. We
          don't share the list. To change or remove your address, email the newsroom at{' '}
          <a href={`mailto:${settings.email}`} className="font-semibold text-navy underline">
            {settings.email}
          </a>{' '}
          and we'll take care of it.
        </p>
      </section>

      <section aria-labelledby="counts" className="mt-10">
        <h2 id="counts" className="text-2xl font-extrabold tracking-tight">
          Anonymous reading counts
        </h2>
        <p className="mt-3 max-w-[68ch] text-[16px] leading-relaxed text-body">
          We count which stories are read and which adverts are seen, so the newsroom knows what people actually open. A count records
          the story, the page and the time — never your name, email or IP address.
        </p>
      </section>

      <section aria-labelledby="third-parties" className="mt-10">
        <h2 id="third-parties" className="text-2xl font-extrabold tracking-tight">
          What your browser sends to others
        </h2>
        <p className="mt-3 max-w-[68ch] text-[16px] leading-relaxed text-body">
          To build the front page, your browser talks to a few services. Each of them receives your IP address as part of any web
          request, and each has its own privacy policy:
        </p>
        <ul className="mt-3 max-w-[68ch] list-disc space-y-2 pl-5 text-[16px] leading-relaxed text-body">
          <li>The publishers themselves, whose RSS feeds supply the headlines — directly, or through the public rss2json.com relay when a direct read is blocked.</li>
          <li>Open-Meteo, for the weather in the city you chose; and open.er-api.com, for the daily rand reference rates.</li>
          <li>Supabase, which hosts the newsroom API this site reads from — processing data on our behalf, under our instruction.</li>
        </ul>
        <p className="mt-3 max-w-[68ch] text-[16px] leading-relaxed text-body">
          Sports fixtures and lottery results are fetched by our own server, so those sites don't see your browser. Every story links
          out to the publisher that reported it — once you follow a link, their site's policy applies, not ours.
        </p>
      </section>

      <section aria-labelledby="rights" className="mt-10">
        <h2 id="rights" className="text-2xl font-extrabold tracking-tight">
          Your rights
        </h2>
        <p className="mt-3 max-w-[68ch] text-[16px] leading-relaxed text-body">
          Under POPIA you can ask what personal information we hold about you (at the moment, essentially just a newsletter address),
          have it corrected or deleted, and object to its use. Write to{' '}
          <a href={`mailto:${settings.email}`} className="font-semibold text-navy underline">
            {settings.email}
          </a>{' '}
          and we'll respond within a reasonable time.
        </p>
      </section>

      <section aria-labelledby="changes" className="mt-10 mb-12">
        <h2 id="changes" className="text-2xl font-extrabold tracking-tight">
          Changes to this page
        </h2>
        <p className="mt-3 max-w-[68ch] text-[16px] leading-relaxed text-body">
          If what we collect changes, this page changes with it — the effective date at the top shows when it last did. Questions about
          anything here go to{' '}
          <a href={`mailto:${settings.email}`} className="font-semibold text-navy underline">
            {settings.email}
          </a>
          .
        </p>
      </section>
    </div>
  )
}
