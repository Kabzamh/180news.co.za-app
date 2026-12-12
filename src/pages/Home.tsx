import { ArrowRight } from 'lucide-react'
import { Fragment, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { AdSlot } from '../components/AdSlot'
import { FeedsDown, FrontSkeleton } from '../components/Chrome'
import { FrontBoard } from '../components/FrontBoard'
import { ScheduledPanel } from '../components/ScheduledPanel'
import { SectionHeading } from '../components/SectionHeading'
import { LeadStory, StoryCard, StoryHeadline, StoryRow } from '../components/StoryCard'
import { ListingsBand } from '../components/ListingBits'
import { RandWatch } from '../components/Widgets'
import { HEADLINE_SLOTS, useControl } from '../lib/control'
import { useTitle } from '../lib/extras'
import { SECTION_BY_ID, isListingSection, publisherName } from '../lib/feed/sources'
import type { NewsItem, SectionId } from '../lib/feed/types'
import { clock, timeAgo } from '../lib/format'
import { FRONT_SECTIONS, diversify, useNews } from '../lib/news/store'

interface Block {
  feature: NewsItem[]
  rest: NewsItem[]
}

/** Lay out the front page so no story appears twice. */
function compose(bySection: Record<SectionId, NewsItem[]>, all: NewsItem[], headlines: NewsItem[], featured?: NewsItem) {
  const used = new Set<string>()
  const take = (pool: NewsItem[], n: number, needImage = false): NewsItem[] => {
    const out: NewsItem[] = []
    for (const item of pool) {
      if (out.length >= n) break
      if (used.has(item.id) || (needImage && !item.image)) continue
      used.add(item.id)
      out.push(item)
    }
    return out
  }
  const block = (id: SectionId, featureCount: number, restCount: number, restNeedsImage = false): Block => {
    const pool = diversify(bySection[id])
    let feature = take(pool, featureCount, true)
    if (feature.length < featureCount) feature = [...feature, ...take(pool, featureCount - feature.length)]
    let rest = take(pool, restCount, restNeedsImage)
    if (rest.length < restCount) rest = [...rest, ...take(pool, restCount - rest.length)]
    return { feature, rest }
  }

  const seen = new Set<string>()
  // If the usual front-page sections are switched off, lead with whatever is on.
  const frontPool = FRONT_SECTIONS.flatMap((id) => bySection[id])
  const front = diversify(
    (frontPool.length ? frontPool : all).filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true))),
    10 * 60 * 60 * 1000,
  )
  let lead = featured ? [featured] : take(front, 1, true)
  if (featured) used.add(featured.id)
  if (!lead.length) lead = take(front, 1)
  // Reader articles take the headline slots beside the lead first; feed stories fill the rest.
  const own = take(headlines, HEADLINE_SLOTS)
  const secondary = [...own.slice(0, 2), ...take(front, 2 - Math.min(2, own.length), true)]
  const top = [...own.slice(2), ...take(front, 4 - Math.max(0, own.length - 2), true)]

  return {
    lead: lead[0] as NewsItem | undefined,
    secondary,
    top,
    elections: block('elections', 1, 6),
    southAfrica: block('south-africa', 1, 5),
    politics: block('politics', 0, 4, true),
    business: block('business', 1, 4),
    sport: block('sport', 1, 4, true),
    world: block('world', 1, 4),
    africa: block('africa', 1, 4),
    tech: block('tech', 0, 4, true),
    life: block('life', 0, 4, true),
    opinion: block('opinion', 0, 6),
  }
}

function LatestRail({ items }: { items: NewsItem[] }) {
  const { now } = useNews()
  return (
    <section aria-labelledby="latest-rail" className="lg:border-l lg:border-line lg:pl-6">
      <div className="mb-1 flex items-center justify-between">
        <h2 id="latest-rail" className="flex items-center gap-2.5 text-lg font-black uppercase tracking-[-0.01em]">
          <span className="live-dot size-2 rounded-full bg-brand [--pulse-color:var(--color-brand)]" aria-hidden="true" />
          Latest
        </h2>
        <Link to="/latest" className="-my-2 inline-flex min-h-11 items-center gap-1 text-sm font-bold text-navy hover:underline">
          See all <ArrowRight size={15} strokeWidth={2.5} aria-hidden="true" />
        </Link>
      </div>
      <ol className="grid gap-x-8 md:grid-cols-2 lg:grid-cols-1">
        {items.map((item, i) => (
          <li key={item.id} className={`group relative border-line py-3 ${i === 0 ? 'border-t-2 border-t-ink' : 'border-t'} ${i > 5 ? 'hidden md:block' : ''}`}>
            <p className="text-[12.5px] font-extrabold text-brand">
              {item.published !== null && (
                <time dateTime={new Date(item.published).toISOString()} title={`${clock(item.published)} SAST`}>
                  {timeAgo(item.published, now)}
                </time>
              )}
              <span className="font-semibold text-muted"> · {publisherName(item.sourceId)}</span>
            </p>
            <h3 className="mt-0.5 text-[15px] font-bold leading-[1.3]">
              <Link to={`/story/${item.id}`} className="decoration-brand decoration-2 underline-offset-[3px] after:absolute after:inset-0 after:content-[''] group-hover:underline">
                {item.title}
              </Link>
            </h3>
          </li>
        ))}
      </ol>
    </section>
  )
}

function heading(id: SectionId) {
  const label = SECTION_BY_ID[id].label
  return { id: `home-${id}`, title: label, to: `/section/${id}`, moreLabel: `More ${label}` }
}

type SectionEntry = { kind: 'one'; id: SectionId } | { kind: 'pair'; ids: [SectionId, SectionId] }

/**
 * The order the sections are rendered in — the CMS's homepage layout when the
 * newsroom answered, the usual order otherwise. World and Africa share one
 * row, so they travel together, in whichever order the layout puts them.
 */
function orderedEntries(order: SectionId[]): SectionEntry[] {
  const entries: SectionEntry[] = []
  const done = new Set<SectionId>()
  for (const id of order) {
    if (done.has(id)) continue
    if (id === 'world' || id === 'africa') {
      const other: SectionId = id === 'world' ? 'africa' : 'world'
      const second = order.includes(other) ? other : null
      done.add(id)
      if (second) done.add(second)
      entries.push(second ? { kind: 'pair', ids: [id, second] } : { kind: 'one', id })
    } else {
      done.add(id)
      entries.push({ kind: 'one', id })
    }
  }
  return entries
}

function RowList({ items, dark = false }: { items: NewsItem[]; dark?: boolean }) {
  return (
    <ul className={`divide-y ${dark ? 'divide-white/20' : 'divide-line'}`}>
      {items.map((item) => (
        <li key={item.id} className="py-4 first:pt-0 last:pb-0">
          <StoryRow item={item} dark={dark} />
        </li>
      ))}
    </ul>
  )
}

function CardGrid({ items }: { items: NewsItem[] }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-7 sm:gap-x-6 lg:grid-cols-4">
      {items.map((item) => (
        <li key={item.id}>
          <StoryCard item={item} size="sm" />
        </li>
      ))}
    </ul>
  )
}

/** One big card with a column of headlines – used side by side for World and Africa. */
function Column({ id, block }: { id: SectionId; block: Block }) {
  if (!block.feature.length && !block.rest.length) return null
  return (
    <section aria-labelledby={`home-${id}`}>
      <SectionHeading {...heading(id)} />
      {block.feature[0] && (
        <div>
          <StoryCard item={block.feature[0]} size="lg" summary />
        </div>
      )}
      <ul className="mt-5 divide-y divide-line border-t border-line">
        {block.rest.map((item) => (
          <li key={item.id} className="py-3.5">
            <StoryHeadline item={item} />
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function Home() {
  useTitle()
  const { ready, all, bySection, featured, headlines, status } = useNews()
  const { sections } = useControl()
  const page = useMemo(() => compose(bySection, all, headlines, featured), [bySection, all, headlines, featured])
  // The CMS's homepage layout decides which sections appear, and in what order.
  const order = useMemo(() => sections.filter((s) => !isListingSection(s.id)).map((s) => s.id), [sections])
  const entries = useMemo(() => orderedEntries(order), [order])

  if (!ready) return <FrontSkeleton />
  if (all.length === 0 || !page.lead) return <FeedsDown />

  const { elections, southAfrica, politics, business, sport, world, africa, tech, life, opinion } = page

  /** One section, in whichever place the layout gave it. */
  const sectionBody = (id: SectionId) => {
    switch (id) {
      case 'elections':
        if (!elections.feature[0]) return null
        return (
          <>
            <section aria-labelledby="home-elections" className="mt-10 border-y border-brand/20 bg-brand-tint py-9 md:mt-12 md:py-11">
              <div className="wrap">
                <SectionHeading id="home-elections" title="Elections update" to="/section/elections" moreLabel="See all">
                  {status.kind === 'live' && (
                    <span className="mr-auto hidden items-center gap-2 text-[12.5px] font-extrabold uppercase tracking-[0.04em] text-brand sm:inline-flex">
                      <span className="live-dot size-2 rounded-full bg-brand [--pulse-color:var(--color-brand)]" aria-hidden="true" />
                      Live
                    </span>
                  )}
                </SectionHeading>
                <div className="grid items-start gap-x-8 gap-y-7 lg:grid-cols-12">
                  <div className="lg:col-span-5">
                    <StoryCard item={elections.feature[0]} size="lg" summary />
                  </div>
                  <ul className="grid gap-x-8 border-t border-brand/20 sm:grid-cols-2 lg:col-span-7">
                    {elections.rest.map((item) => (
                      <li key={item.id} className="border-b border-brand/20 py-3.5">
                        <StoryHeadline item={item} />
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
            <AdSlot id="home" at="elections" className="wrap mt-10 md:mt-12" />
          </>
        )
      case 'south-africa':
        if (!southAfrica.feature[0]) return null
        return (
          <section aria-labelledby="home-south-africa" className="wrap mt-12 md:mt-16">
            <SectionHeading {...heading('south-africa')} />
            <div className="grid items-start gap-x-8 gap-y-6 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <StoryCard item={southAfrica.feature[0]} size="lg" summary />
              </div>
              <div className="lg:col-span-5">
                <RowList items={southAfrica.rest} />
              </div>
            </div>
          </section>
        )
      case 'politics':
        if (!politics.rest.length) return null
        return (
          <section aria-labelledby="home-politics" className="wrap mt-12 md:mt-16">
            <SectionHeading {...heading('politics')} />
            <CardGrid items={politics.rest} />
          </section>
        )
      case 'business':
        if (!business.feature[0]) return null
        return (
          <>
            <section aria-labelledby="home-business" className="wrap mt-12 md:mt-16">
              <SectionHeading {...heading('business')} />
              <div className="grid items-start gap-x-8 gap-y-8 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <StoryCard item={business.feature[0]} size="lg" summary />
                </div>
                <ul className="divide-y divide-line lg:col-span-4">
                  {business.rest.map((item) => (
                    <li key={item.id} className="py-3.5 first:pt-0">
                      <StoryHeadline item={item} />
                    </li>
                  ))}
                </ul>
                <div className="lg:col-span-3">
                  <RandWatch />
                </div>
              </div>
            </section>
            <AdSlot id="home" at="middle" className="wrap mt-12 md:mt-16" />
          </>
        )
      case 'sport':
        if (!sport.feature[0]) return null
        return (
          <section aria-labelledby="home-sport" className="on-dark dot-band mt-12 py-10 text-white md:mt-16 md:py-14">
            <div className="wrap">
              <SectionHeading {...heading('sport')} dark />
              <div className="grid items-start gap-x-8 gap-y-8 lg:grid-cols-12">
                <div className="lg:col-span-6">
                  <StoryCard item={sport.feature[0]} size="lg" summary dark />
                </div>
                <ul className="grid grid-cols-2 gap-x-4 gap-y-7 sm:gap-x-6 lg:col-span-6">
                  {sport.rest.map((item) => (
                    <li key={item.id}>
                      <StoryCard item={item} size="sm" dark />
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        )
      case 'world':
      case 'africa': {
        // World and Africa share one row, but only for as long as the layout keeps both.
        const other: SectionId = id === 'world' ? 'africa' : 'world'
        const ids: SectionId[] = order.includes(other) ? [id, other] : [id]
        const blocks: Record<'world' | 'africa', Block> = { world, africa }
        const pick = (x: SectionId) => blocks[x as 'world' | 'africa']
        if (!ids.some((x) => pick(x).feature.length || pick(x).rest.length)) return null
        if (ids.length === 1) {
          return (
            <div className="wrap mt-12 md:mt-16">
              <Column id={ids[0]} block={pick(ids[0])} />
            </div>
          )
        }
        return (
          <div className="wrap mt-12 grid gap-x-10 gap-y-12 md:mt-16 md:grid-cols-2">
            <Column id={ids[0]} block={pick(ids[0])} />
            <Column id={ids[1]} block={pick(ids[1])} />
          </div>
        )
      }
      case 'tech':
        if (!tech.rest.length) return null
        return (
          <section aria-labelledby="home-tech" className="wrap mt-12 md:mt-16">
            <SectionHeading {...heading('tech')} />
            <CardGrid items={tech.rest} />
          </section>
        )
      case 'life':
        if (!life.rest.length) return null
        return (
          <section aria-labelledby="home-life" className="wrap mt-12 md:mt-16">
            <SectionHeading {...heading('life')} />
            <CardGrid items={life.rest} />
          </section>
        )
      case 'opinion':
        if (!opinion.rest.length) return null
        return (
          <section aria-labelledby="home-opinion" className="mt-12 bg-wash py-10 md:mt-16 md:py-12">
            <div className="wrap">
              <SectionHeading {...heading('opinion')} />
              <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2 md:grid-cols-3">
                {opinion.rest.map((item) => (
                  <li key={item.id} className="group relative border-l-4 border-brand bg-paper p-5">
                    <h3 className="text-lg font-extrabold leading-[1.22] tracking-[-0.01em] text-balance">
                      <Link to={`/story/${item.id}`} className="decoration-brand decoration-2 underline-offset-[3px] after:absolute after:inset-0 after:content-[''] group-hover:underline">
                        {item.title}
                      </Link>
                    </h3>
                    {item.summary && <p className="mt-2 line-clamp-3 text-[15px] leading-relaxed text-body">{item.summary}</p>}
                    <p className="mt-3 text-[12.5px] text-muted">
                      {item.author && <span className="font-bold text-ink">{item.author} · </span>}
                      <span className="font-extrabold uppercase tracking-[0.04em] text-brand">{publisherName(item.sourceId)}</span>
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )
      default:
        return null
    }
  }

  return (
    <div className="pt-6 md:pt-8">
      <h1 className="sr-only">180news — top stories</h1>

      <ScheduledPanel />

      {/* Splash: lead, two seconds and four more on the left; the live wire on the right */}
      <div className="wrap grid gap-x-8 gap-y-10 lg:grid-cols-12">
        <div className="lg:col-span-9">
          <div className="grid gap-x-6 gap-y-8 lg:grid-cols-9">
            <div className="lg:col-span-6">
              <LeadStory item={page.lead} />
            </div>
            {page.secondary.length > 0 && (
              <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:gap-x-6 lg:col-span-3 lg:grid-cols-1 lg:content-start">
                {page.secondary.map((item) => (
                  <li key={item.id}>
                    <StoryCard item={item} size="md" />
                  </li>
                ))}
              </ul>
            )}
          </div>
          {page.top.length > 0 && (
            <section aria-label="More top stories" className="mt-8 border-t border-line pt-6">
              <CardGrid items={page.top} />
            </section>
          )}
        </div>
        <div className="lg:col-span-3">
          <LatestRail items={all.slice(0, 9)} />
        </div>
      </div>

      <AdSlot id="home" at="top" className="wrap mt-10 md:mt-12" />

      {/* Lotto results beside the soccer fixtures and scores */}
      <FrontBoard className="wrap mt-10 md:mt-12" />

      {/* The sections themselves, in the order the CMS has them on the homepage. */}
      {entries.map((entry) =>
        entry.kind === 'pair' ? (
          <Fragment key={entry.ids.join('-')}>{sectionBody(entry.ids[0])}</Fragment>
        ) : (
          <Fragment key={entry.id}>{sectionBody(entry.id)}</Fragment>
        ),
      )}

      <ListingsBand className="wrap mt-12 md:mt-16" />

      <AdSlot id="home" at="bottom" className="wrap mt-12 md:mt-16" />
    </div>
  )
}
