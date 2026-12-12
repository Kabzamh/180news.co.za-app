import { Link } from 'react-router-dom'
import { useControl } from '../lib/control'
import { useTitle } from '../lib/extras'

export default function Terms() {
  useTitle('Terms of use')
  const { settings } = useControl()

  return (
    <div className="wrap max-w-[980px] pt-7 md:pt-10">
      <header className="relative border-t border-line pt-4 before:absolute before:-top-px before:left-0 before:h-1.5 before:w-24 before:bg-brand before:content-['']">
        <h1 className="text-4xl font-black uppercase leading-none tracking-[-0.02em] md:text-5xl">Terms of use</h1>
      </header>

      <div className="mt-6 max-w-[68ch] space-y-4 text-[17px] leading-relaxed text-body">
        <p>
          These terms govern your use of 180news.co.za. By using the site you agree to them. If you don't agree, please don't use the
          site.
        </p>
        <p className="text-[15px] text-muted">Effective 12 December 2026.</p>
      </div>

      <section aria-labelledby="what-it-is" className="mt-10">
        <h2 id="what-it-is" className="text-2xl font-extrabold tracking-tight">
          What 180news is
        </h2>
        <p className="mt-3 max-w-[68ch] text-[16px] leading-relaxed text-body">
          180news is a front page that gathers headlines from South African and international newsrooms and shows how the day is being
          reported. It is free to read, needs no account, and is meant for personal, non-commercial use.
        </p>
      </section>

      <section aria-labelledby="content" className="mt-10">
        <h2 id="content" className="text-2xl font-extrabold tracking-tight">
          Headlines and images belong to the publishers
        </h2>
        <p className="mt-3 max-w-[68ch] text-[16px] leading-relaxed text-body">
          Every story, headline, summary and picture belongs to the newsroom that produced it. We show it as their feed supplies it and
          link straight to their article — that's the deal: you see a preview here, you read the real thing there. Don't republish our
          pages wholesale, and don't present aggregated headlines as your own reporting.
        </p>
      </section>

      <section aria-labelledby="using" className="mt-10">
        <h2 id="using" className="text-2xl font-extrabold tracking-tight">
          Using the site
        </h2>
        <ul className="mt-3 max-w-[68ch] list-disc space-y-2 pl-5 text-[16px] leading-relaxed text-body">
          <li>Read, save stories, and share links — that's what it's for.</li>
          <li>Don't hammer the site or its API with automated requests beyond ordinary reading, and don't try to disrupt it.</li>
          <li>Don't use the site for anything unlawful, deceptive or harmful.</li>
        </ul>
      </section>

      <section aria-labelledby="no-warranty" className="mt-10">
        <h2 id="no-warranty" className="text-2xl font-extrabold tracking-tight">
          No warranty
        </h2>
        <p className="mt-3 max-w-[68ch] text-[16px] leading-relaxed text-body">
          The site is provided "as is". We aim to keep headlines accurate and the site available, but we can't promise either: feeds go
          down, publishers correct stories, and we don't control the sites we link to. Where a publisher's feed can't be reached we show
          the last copy we have and label it — nothing is invented to fill a gap. Anything you get from linked sites is between you and
          them.
        </p>
      </section>

      <section aria-labelledby="ads" className="mt-10">
        <h2 id="ads" className="text-2xl font-extrabold tracking-tight">
          Adverts
        </h2>
        <p className="mt-3 max-w-[68ch] text-[16px] leading-relaxed text-body">
          Adverts on 180news are placed through our own newsroom and are clearly marked. We don't run behavioural advertising networks
          or sell your attention to third parties — see the{' '}
          <Link to="/privacy" className="font-semibold text-navy underline">
            privacy policy
          </Link>
          .
        </p>
      </section>

      <section aria-labelledby="law" className="mt-10">
        <h2 id="law" className="text-2xl font-extrabold tracking-tight">
          Our liability
        </h2>
        <p className="mt-3 max-w-[68ch] text-[16px] leading-relaxed text-body">
          To the extent the law allows (including POPIA and the Consumer Protection Act), 180news and its team aren't liable for losses
          arising from using the site or the content it aggregates. Nothing in these terms limits liability that can't be limited by
          South African law. These terms are governed by the laws of South Africa.
        </p>
      </section>

      <section aria-labelledby="changes" className="mt-10 mb-12">
        <h2 id="changes" className="text-2xl font-extrabold tracking-tight">
          Changes and contact
        </h2>
        <p className="mt-3 max-w-[68ch] text-[16px] leading-relaxed text-body">
          We'll update this page when the terms change; the effective date at the top shows when that last happened. Questions go to{' '}
          <a href={`mailto:${settings.email}`} className="font-semibold text-navy underline">
            {settings.email}
          </a>
          .
        </p>
      </section>
    </div>
  )
}
