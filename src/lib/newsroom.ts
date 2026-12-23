/**
 * The newsroom behind cms.180news.co.za.
 *
 * The CMS publishes to the Supabase newsroom, which serves a public homepage
 * payload: every published story, the lead and headline placements, the
 * section blocks, the adverts, the crawl line and the contact details. This
 * module reads that payload and maps it into the shapes the app already uses,
 * so a change on the desk reaches every reader without a site rebuild.
 *
 * The same homepage payload is served by the PostgREST RPC and by the
 * newsroom-public edge function. The direct PostgREST read goes first (one
 * hop fewer) with the edge function as its fallback, and the section order
 * travels inside the payload itself, so nothing here depends on the edge
 * function being up.
 */
import type { Ad, AdSlotId, Article } from './control'
import { SECTION_BY_ID, isListingSection } from './feed/sources'
import type { MediaRef, SectionId } from './feed/types'

/** Supabase project behind the newsroom (public endpoints only). */
const PROJECT = 'javkaoplhtexqslyphqe'
const EDGE = `https://${PROJECT}.supabase.co/functions/v1/newsroom-public`
export const REST = `https://${PROJECT}.supabase.co/rest/v1`
/** The legacy anon key: a public credential by design, safe in browser code. */
export const ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imphdmthb3BsaHRleHFzbHlwaHFlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAxNTYwNTIsImV4cCI6MjEwNTczMjA1Mn0.hQohGkYy6f6UcYd8oNuaU29iRfxljrF0zDG5xqJSXEM'
/** Where the CMS serves its own images from; some stories store root-relative paths. */
const CMS_ORIGIN = 'https://cms.180news.co.za'

const REST_TIMEOUT_MS = 9_000
const EDGE_TIMEOUT_MS = 4_000
/** Enough for the front page and every section block, without dragging the whole archive in. */
const MAX_ARTICLES = 60

const TITLE_MAX = 140
const IMAGE_CAPTION_MAX = 200
const IMAGE_CREDIT_MAX = 80
const SUMMARY_MAX = 300
const BODY_MAX = 20_000
const AUTHOR_MAX = 60
const TAG_MAX = 24
const TAG_LIMIT = 5

/** One of the newsroom's own social accounts, as the CMS has it. */
export interface SocialAccount {
  /** The platform's key, for example `whatsapp` or `x`. */
  platform: string
  /** The account's https:// link. */
  url: string
}

/** Everything the app takes from the newsroom in one read. */
export interface NewsroomDesk {
  /** Published stories, newest first, in the app's own article shape. */
  articles: Article[]
  /** Front-page section order and visibility as the CMS has it, when available. */
  layout: SectionId[] | null
  /** Adverts by slot; the CMS's copy wins over the one held on this device. */
  ads: Partial<Record<AdSlotId, Ad>>
  /** The CMS's master switch for every advert. */
  adsEnabled: boolean
  contact: { email?: string; phone?: string; ads_phone?: string }
  /** The footer's social accounts; null when the payload carried none. */
  social: SocialAccount[] | null
  /** The line the CMS runs at the head of the crawl. */
  crawlMessage: string | null
  /** Whether the CMS shows the crawl at all (null when the desk doesn't say). */
  crawlEnabled?: boolean | null
  /** How fast the CMS runs the crawl (null when the desk doesn't say). */
  crawlSpeed?: 'slow' | 'normal' | 'fast' | null
}

function timeoutSignal(ms: number): AbortSignal {
  if (typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(ms)
  const controller = new AbortController()
  setTimeout(() => controller.abort(), ms)
  return controller.signal
}

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '')

/** Root-relative CMS image paths become absolute; anything else is kept only as http(s). */
function absoluteImage(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const url = value.trim()
  if (!url) return undefined
  if (/^https?:\/\//i.test(url)) return url
  if (url.startsWith('/')) return `${CMS_ORIGIN}${url}`
  return undefined
}

function cleanUrl(value: unknown): string {
  if (typeof value !== 'string') return ''
  let raw = value.trim()
  if (!raw) return ''
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) raw = `https://${raw}`
  return /^https?:\/\//i.test(raw) ? raw : ''
}

function cleanTags(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const out: string[] = []
  for (const entry of value) {
    if (typeof entry !== 'string') continue
    const tag = entry.replace(/[#/\\?%]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, TAG_MAX)
    if (tag && !out.some((t) => t.toLowerCase() === tag.toLowerCase())) out.push(tag)
    if (out.length >= TAG_LIMIT) break
  }
  return out
}

function parseTime(value: unknown): number | null {
  if (typeof value !== 'string' || !value) return null
  const parsed = Date.parse(value.endsWith('Z') || /[+-]\d\d:\d\d$/.test(value) ? value : `${value}Z`)
  return Number.isFinite(parsed) ? parsed : null
}

/** YouTube and Facebook addresses ride along as links; the story page embeds them. */
function cleanLinks(media: unknown, extra: unknown): string[] {
  const out: string[] = []
  const add = (value: unknown) => {
    const url = cleanUrl(value)
    if (url && /(?:youtube\.com|youtu\.be|facebook\.com|fb\.watch)/i.test(url) && !out.includes(url)) out.push(url)
  }
  if (Array.isArray(media)) {
    for (const clip of media) {
      if (!clip || typeof clip !== 'object' || Array.isArray(clip)) continue
      const item = clip as Record<string, unknown>
      const id = typeof item.youtube_id === 'string' ? item.youtube_id : typeof item.youtubeId === 'string' ? item.youtubeId : ''
      if (id) add(`https://www.youtube.com/watch?v=${id}`)
      else add(item.url)
    }
  }
  if (Array.isArray(extra)) for (const entry of extra) add(entry)
  return out
}

/** A picture for a story whose only visuals are clips: the clip's own still
 * when it carries one, otherwise the YouTube frame for the attached id. The
 * result feeds the cards, the story page and the forwarded-link preview. */
function mediaThumbnail(raw: unknown): string | undefined {
  if (!Array.isArray(raw)) return undefined
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue
    const item = entry as Record<string, unknown>
    const thumb = absoluteImage(item.thumbnail)
    if (thumb) return thumb
    const id = typeof item.youtube_id === 'string' ? item.youtube_id : ''
    if (id) return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
  }
  return undefined
}

/** Photos, video and audio the newsroom attaches to a story: the payload carries
 * each one with its own URL, so the player needs no on-device copy. */
function mapNewsroomMedia(raw: unknown): MediaRef[] {
  if (!Array.isArray(raw)) return []
  const out: MediaRef[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue
    const item = entry as Record<string, unknown>
    // YouTube clips ride as embeds; the story page shows those through links.
    if (typeof item.youtube_id === 'string' && item.youtube_id) continue
    const url = cleanUrl(item.url)
    if (!url) continue
    const kind =
      item.kind === 'audio' ? 'audio' : item.kind === 'video' ? 'video' : item.kind === 'image' ? 'photo' : null
    if (!kind) continue
    const name = text(item.file_name, 120) || text(item.title, 120) || 'Attachment'
    const caption = text(item.caption, 140) || text(item.title, 140)
    const placement =
      item.placement === 'top' || item.placement === 'middle' || item.placement === 'bottom' ? item.placement : undefined
    out.push({
      id: `nm-${out.length}`,
      kind,
      name,
      type: typeof item.content_type === 'string' ? item.content_type : '',
      size: typeof item.size === 'number' && Number.isFinite(item.size) ? item.size : 0,
      ...(caption ? { caption } : {}),
      ...(placement ? { placement } : {}),
      url,
    })
  }
  return out
}

/**
 * One published newsroom story in the shape the rest of the app lists and
 * opens. The id keeps the `my-` prefix every reader-article carries, so the
 * story page, search, saved stories and the export flow all treat it exactly
 * like an article written on the desk — which, from the reader's side, it is.
 */
export function mapNewsroomArticle(raw: unknown, now = Date.now()): Article | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>
  const numericId = typeof r.id === 'number' && Number.isSafeInteger(r.id) ? r.id : null
  const title = text(r.headline, TITLE_MAX)
  const body = text(r.body, BODY_MAX) || text(r.summary, BODY_MAX)
  if (!numericId || numericId < 1 || !title || !body) return null

  const section = typeof r.section === 'string' ? r.section : ''
  if (!Object.prototype.hasOwnProperty.call(SECTION_BY_ID, section)) return null

  const published = parseTime(r.publish_at)
  if (published !== null && published > now + 60_000) return null

  const createdAt = parseTime(r.created_at) ?? published ?? now
  // With no hero photo, a clip's still (or the YouTube frame) is the picture —
  // cards, the story page and Open Graph for forwarded links all read this.
  const image = absoluteImage(r.image_url) ?? mediaThumbnail(r.media)
  const imageCaption = text(r.image_caption, IMAGE_CAPTION_MAX)
  const imageCredit = text(r.image_credit, IMAGE_CREDIT_MAX)
  const links = cleanLinks(r.media, r.links)
  const media = mapNewsroomMedia(r.media)
  const tags = cleanTags(r.tags)
  const placement = typeof r.placement === 'string' ? r.placement : ''

  return {
    id: `my-cms${numericId}`,
    title,
    summary: text(r.summary, SUMMARY_MAX),
    body,
    author: text(r.author_name, AUTHOR_MAX) || '180news Newsroom',
    section: section as SectionId,
    ...(image ? { image } : {}),
    ...(imageCaption ? { imageCaption } : {}),
    ...(imageCredit ? { imageCredit } : {}),
    ...(media.length ? { media } : {}),
    ...(links.length ? { links } : {}),
    ...(tags.length ? { tags } : {}),
    createdAt,
    updatedAt: parseTime(r.updated_at) ?? createdAt,
    hidden: false,
    pinned: placement === 'main',
    headline: placement === 'headline',
    fromNewsroom: true,
  }
}

/** Where an advert sits in the app, by the position the CMS files it under. */
function adTarget(position: string, slot: string): { id: AdSlotId; position: Ad['position'] } | null {
  if (position === 'leaderboard') return { id: 'banner', position: 'abovemenu' }
  if (position === 'mid') return { id: 'home', position: 'middle' }
  if (position === 'bottom') return { id: 'home', position: 'bottom' }
  if (position === 'top') return { id: 'home', position: 'top' }
  if (position === 'sidebar' || slot === 'sidebar') return { id: 'article', position: 'below' }
  if (slot === 'top') return { id: 'header', position: 'header' }
  if (slot === 'mid') return { id: 'home', position: 'middle' }
  if (slot === 'bottom') return { id: 'home', position: 'bottom' }
  if (slot === 'article') return { id: 'article', position: 'inline' }
  return null
}

/** The CMS's enabled adverts, one per app slot; the largest wins a contested slot. */
export function mapNewsroomAds(raw: unknown): Partial<Record<AdSlotId, Ad>> {
  const out: Partial<Record<AdSlotId, Ad>> = {}
  if (!Array.isArray(raw)) return out
  const area = (ad: Ad) => (ad.w ?? 0) * (ad.h ?? 0)
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue
    const r = entry as Record<string, unknown>
    if (r.enabled !== true) continue
    const image = absoluteImage(r.image_url)
    if (!image) continue
    const target = adTarget(text(r.position, 24), text(r.slot, 24))
    if (!target) continue
    const ad: Ad = {
      ...(typeof r.id === 'number' ? { id: r.id } : {}),
      enabled: true,
      position: target.position,
      image,
      ...(typeof r.width === 'number' && r.width > 0 ? { w: r.width } : {}),
      ...(typeof r.height === 'number' && r.height > 0 ? { h: r.height } : {}),
      name: text(r.advertiser, 80) || text(r.slot_name, 80) || 'Advertisement',
      url: cleanUrl(r.link_url),
    }
    const held = out[target.id]
    if (!held || area(ad) > area(held)) out[target.id] = { ...ad, position: held ? held.position : ad.position }
  }
  return out
}

/** The CMS's front-page section order; anything the app does not know is ignored. */
export function mapNewsroomLayout(raw: unknown): SectionId[] | null {
  if (!Array.isArray(raw)) return null
  const out: SectionId[] = []
  for (const entry of raw) {
    if (typeof entry !== 'string') continue
    if (!Object.prototype.hasOwnProperty.call(SECTION_BY_ID, entry)) continue
    if (isListingSection(entry)) continue
    const id = entry as SectionId
    if (!out.includes(id)) out.push(id)
  }
  return out.length ? out : null
}

function collectArticles(payload: Record<string, unknown>): Article[] {
  const found: unknown[] = []
  const push = (value: unknown) => {
    if (value) found.push(value)
  }
  push(payload.lead)
  if (Array.isArray(payload.headlines)) for (const entry of payload.headlines) push(entry)
  if (Array.isArray(payload.latest)) for (const entry of payload.latest) push(entry)
  if (Array.isArray(payload.sections)) {
    for (const block of payload.sections) {
      if (block && typeof block === 'object' && Array.isArray((block as Record<string, unknown>).stories)) {
        for (const story of (block as Record<string, unknown>).stories as unknown[]) push(story)
      }
    }
  }
  const seen = new Set<string>()
  const out: Article[] = []
  for (const raw of found) {
    const article = mapNewsroomArticle(raw)
    if (!article || seen.has(article.id)) continue
    // The payload's lead fronts the app's front page. The app's single-lead rule
    // still lets a reader's own pinned article win on their device, but without
    // one the CMS's choice leads for everyone.
    if (raw === payload.lead) article.pinned = true
    seen.add(article.id)
    out.push(article)
  }
  out.sort((a, b) => (b.publishAt ?? b.createdAt) - (a.publishAt ?? a.createdAt))
  return out.slice(0, MAX_ARTICLES)
}

async function fetchJson(url: string, init: RequestInit, timeoutMs: number): Promise<unknown> {
  const res = await fetch(url, { ...init, signal: timeoutSignal(timeoutMs), headers: { Accept: 'application/json', ...(init.headers ?? {}) } })
  if (!res.ok) throw new Error(`Newsroom responded ${res.status}`)
  const type = res.headers.get('content-type') ?? ''
  if (!type.includes('json')) throw new Error('Newsroom responded something else')
  return res.json()
}

/** Short /s/ link for sharing: mints (or reuses — the RPC is idempotent) a
 * stable 6-character code through newsroom_short_mint, exactly like the public
 * site's sharer. Whenever the newsroom is slow or unreachable the full story
 * link comes back instead, so a share is never blocked by the shortener. */
export async function shortArticleUrl(id: string, fallback: string): Promise<string> {
  if (!id.startsWith('my-cms')) return fallback
  try {
    const code = await fetchJson(
      `${REST}/rpc/newsroom_short_mint`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: ANON_KEY },
        body: JSON.stringify({ p_article_id: id }),
      },
      6_000,
    )
    if (typeof code !== 'string' || !/^[A-Za-z0-9]{6}$/.test(code)) return fallback
    return `https://www.180news.co.za/s/${code}`
  } catch {
    return fallback
  }
}

/** The full homepage payload: PostgREST with the anon key first, edge function second. */
async function fetchHomepage(): Promise<Record<string, unknown> | null> {
  try {
    const data = await fetchJson(
      `${REST}/rpc/newsroom_public_homepage`,
      { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: ANON_KEY }, body: '{}' },
      REST_TIMEOUT_MS,
    )
    if (data && typeof data === 'object' && !Array.isArray(data)) return data as Record<string, unknown>
  } catch {
    /* fall through to the edge function */
  }
  try {
    const data = await fetchJson(`${EDGE}?resource=homepage`, { cache: 'no-store' }, EDGE_TIMEOUT_MS)
    if (data && typeof data === 'object' && !Array.isArray(data)) return data as Record<string, unknown>
  } catch {
    /* the newsroom is unreachable: the app carries on with its own sources */
  }
  return null
}

/** The section order the CMS has set: it is the order of the payload's own section blocks. */
function layoutFromPayload(payload: Record<string, unknown>): SectionId[] | null {
  const sections = payload.sections
  if (!Array.isArray(sections)) return null
  const slugs: string[] = []
  for (const entry of sections) {
    if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
      const slug = (entry as Record<string, unknown>).slug
      if (typeof slug === 'string') slugs.push(slug)
    }
  }
  return mapNewsroomLayout(slugs)
}

/** Read everything the app takes from the newsroom, or null when it is unreachable. */
export async function loadNewsroom(): Promise<NewsroomDesk | null> {
  const payload = await fetchHomepage()
  if (!payload) return null
  const layout = layoutFromPayload(payload)

  const adsEnabled = payload.ads_enabled === true
  const contact =
    payload.contact && typeof payload.contact === 'object' && !Array.isArray(payload.contact)
      ? (payload.contact as Record<string, unknown>)
      : {}
  const crawl = payload.crawl && typeof payload.crawl === 'object' && !Array.isArray(payload.crawl) ? (payload.crawl as Record<string, unknown>) : {}

  // The CMS's social accounts: an absent or malformed list stays null so the
  // footer keeps its own defaults; a list the newsroom emptied stays empty.
  const socialRaw = payload.social && typeof payload.social === 'object' && !Array.isArray(payload.social) ? (payload.social as Record<string, unknown>) : null
  const socialList = socialRaw && Array.isArray(socialRaw.accounts) ? socialRaw.accounts : null
  const social: SocialAccount[] | null = Array.isArray(socialList)
    ? socialList.flatMap((entry) => {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return []
        const e = entry as Record<string, unknown>
        const platform = typeof e.platform === 'string' ? e.platform.trim() : ''
        const url = typeof e.url === 'string' ? e.url.trim() : ''
        if (!platform || e.enabled === false || !/^https:\/\/\S+$/.test(url)) return []
        return [{ platform, url }]
      })
    : null

  return {
    articles: collectArticles(payload),
    layout,
    ads: mapNewsroomAds(payload.ads),
    adsEnabled,
    social,
    contact: {
      ...(text(contact.email, 120) ? { email: text(contact.email, 120) } : {}),
      ...(text(contact.phone, 30) ? { phone: text(contact.phone, 30) } : {}),
      ...(text(contact.ads_phone, 30) ? { ads_phone: text(contact.ads_phone, 30) } : {}),
    },
    // Keep an explicitly empty CMS line as '' (not null) so the newsroom can
    // clear the crawl everywhere; null means the payload carried no line.
    crawlMessage: typeof crawl.message === 'string' ? crawl.message.trim() : null,
    crawlEnabled: typeof crawl.enabled === 'boolean' ? crawl.enabled : null,
    crawlSpeed:
      crawl.speed === 'slow' || crawl.speed === 'normal' || crawl.speed === 'fast' ? crawl.speed : null,
  }
}

/** One published story straight from the newsroom, for links to stories
 * older than the homepage payload's newest window — the front page caps
 * itself, so an archive link would otherwise find nothing. */
export async function loadNewsroomStory(id: string): Promise<Article | null> {
  const match = /^my-cms([1-9][0-9]*)$/.exec(id)
  if (!match) return null
  try {
    const data = await fetchJson(`${EDGE}?resource=article&id=${match[1]}`, { cache: 'no-store' }, REST_TIMEOUT_MS)
    if (data && typeof data === 'object' && !Array.isArray(data)) return mapNewsroomArticle(data)
  } catch {
    /* the newsroom is unreachable: the caller falls back to its own state */
  }
  return null
}

/** One event in the CMS's analytics (newsroom_click_stats). Failures stay invisible to readers. */
const VISITOR_KEY = 'tg_visitor_id'

/**
 * Stable per-device anonymous id for analytics (and, once answered, the
 * reader's demographics row). '' when storage is unavailable — events then
 * send p_visitor_id null and land in the report's "Not shared" bucket.
 */
export function getVisitorId(): string {
  if (typeof localStorage === 'undefined') return ''
  try {
    let id = localStorage.getItem(VISITOR_KEY)
    if (!id) {
      id = `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
      localStorage.setItem(VISITOR_KEY, id)
    }
    return id
  } catch {
    return ''
  }
}

function trackNewsroomEvent(
  kind: 'view' | 'page' | 'ad_impression' | 'ad_click',
  opts: { articleId?: number; path?: string; adId?: number } = {},
): void {
  // Anonymous visitor id (localStorage) ties this event to the reader's
  // optional demographics so the CMS Audience report can break visits and
  // article reads down by area, age group and gender.
  const visitorId = getVisitorId()
  void fetch(`${REST}/rpc/newsroom_track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: ANON_KEY },
    body: JSON.stringify({
      p_article_id: opts.articleId ?? null,
      p_path:
        opts.path ??
        (typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/'),
      p_kind: kind,
      p_ad_id: opts.adId ?? null,
      p_visitor_id: visitorId || null,
    }),
    keepalive: true,
    signal: AbortSignal.timeout ? AbortSignal.timeout(4_000) : undefined,
  }).catch(() => {
    /* a missed count is not worth troubling the reader */
  })
}

/** Counted once per story per session, so the CMS's analytics sees real reads. */
const counted = new Set<string>()

export function trackNewsroomView(item: string | undefined, path: string): void {
  const match = item ? /^my-cms(\d+)$/.exec(item) : null
  if (!match || counted.has(item as string)) return
  counted.add(item as string)
  trackNewsroomEvent('view', { articleId: Number(match[1]), path })
}

/** A reader opening a page of the news app — the CMS's "Page visits" card. */
export function trackPageVisit(path?: string): void {
  trackNewsroomEvent('page', path ? { path } : {})
}

/** An advert shown or clicked — the CMS's impressions, clicks and CPC spend. */
export function trackAdImpression(adId?: number): void {
  trackNewsroomEvent('ad_impression', adId ? { adId } : {})
}

export function trackAdClick(adId?: number): void {
  trackNewsroomEvent('ad_click', adId ? { adId } : {})
}

/** Outcome of a newsletter sign-up: stored, already on the list, or failed. */
export type SubscribeResult = 'ok' | 'already' | 'error'

/**
 * The newsroom API in one click: the public homepage RPC with the anon key
 * (a public credential by design) appended, so the footer's "180news API"
 * link opens straight to the live JSON payload the app itself reads.
 */
export const NEWSROOM_API_HREF = `${REST}/rpc/newsroom_public_homepage?apikey=${ANON_KEY}`

/**
 * Join the newsletter list. `newsroom_subscriptions` allows public inserts
 * (RLS) and carries a unique index on email, so a repeat address comes back
 * as a 409 and is reported as `already` instead of a duplicate row.
 */
export async function subscribeNewsletter(
  email: string,
  demographics?: { area?: string; ageGroup?: string; gender?: string },
): Promise<SubscribeResult> {
  try {
    const res = await fetch(`${REST}/newsroom_subscriptions`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        apikey: ANON_KEY,
        Authorization: `Bearer ${ANON_KEY}`,
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        source: 'www',
        ...(demographics?.area ? { area: demographics.area } : {}),
        ...(demographics?.ageGroup ? { age_group: demographics.ageGroup } : {}),
        ...(demographics?.gender ? { gender: demographics.gender } : {}),
      }),
      signal: timeoutSignal(REST_TIMEOUT_MS),
    })
    if (res.ok) return 'ok'
    if (res.status === 409) return 'already'
    return 'error'
  } catch {
    return 'error'
  }
}

/**
 * Store the reader's optional demographics (area, age group, gender) against
 * their anonymous visitor id so the CMS Audience report can break visits and
 * article reads down by who said what. Goes through the staff-safe definer
 * RPC newsroom_visitor_save — the visitors table itself is not exposed to
 * the browser. A repeat save merges into the existing row. Returns false
 * when storage is unavailable.
 */
export async function saveVisitorDemographics(d: {
  area: string
  ageGroup: string
  gender: string
}): Promise<boolean> {
  const visitorId = getVisitorId()
  if (!visitorId) return false
  try {
    const res = await fetch(`${REST}/rpc/newsroom_visitor_save`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        apikey: ANON_KEY,
        Authorization: `Bearer ${ANON_KEY}`,
      },
      body: JSON.stringify({
        p_visitor_id: visitorId,
        p_area: d.area,
        p_age_group: d.ageGroup,
        p_gender: d.gender,
      }),
      signal: timeoutSignal(REST_TIMEOUT_MS),
    })
    if (!res.ok) return false
    const saved = await res.json().catch(() => null)
    return saved === true
  } catch {
    return false
  }
}


/** A reader's comment as the newsroom serves it for a story page. */
export interface ArticleComment {
  id: number
  name: string
  body: string
  created_at: string
}

/** Approved comments for a newsroom story, newest first; [] when unreachable. */
export async function fetchArticleComments(articleId: number | string): Promise<ArticleComment[]> {
  try {
    const res = await fetch(`${EDGE}?resource=comments&id=${encodeURIComponent(String(articleId))}`, {
      headers: { Accept: 'application/json' },
      signal: timeoutSignal(REST_TIMEOUT_MS),
    })
    if (!res.ok) return []
    const data: unknown = await res.json()
    if (!Array.isArray(data)) return []
    const out: ArticleComment[] = []
    for (const raw of data) {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue
      const row = raw as Record<string, unknown>
      const id = typeof row.id === 'number' ? row.id : null
      const name = typeof row.name === 'string' ? row.name.trim() : ''
      const body = typeof row.body === 'string' ? row.body.trim() : ''
      const created = typeof row.created_at === 'string' ? row.created_at : ''
      if (!id || !name || !body || !created) continue
      out.push({ id, name, body, created_at: created })
    }
    out.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    return out
  } catch {
    return []
  }
}

/** Outcome of posting a comment: held for moderation, live, or an error to show. */
export type CommentSubmitResult = 'approved' | 'pending' | { error: string }

/**
 * Send a reader comment to the newsroom. The CMS's comment settings decide
 * whether it goes straight live or waits in the moderation queue — this
 * only reports back what happened so the page can say the right thing.
 */
export async function postArticleComment(
  articleId: number | string,
  name: string,
  body: string,
): Promise<CommentSubmitResult> {
  try {
    const res = await fetch(`${EDGE}?resource=comment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ id: Number(articleId), name, body }),
      signal: timeoutSignal(REST_TIMEOUT_MS),
    })
    const data: unknown = await res.json().catch(() => null)
    if (res.ok && data && typeof data === 'object' && !Array.isArray(data)) {
      const result = data as Record<string, unknown>
      if (result.status === 'approved' || result.status === 'pending') return result.status
      if (result.ok === true) return 'pending'
    }
    let message = 'Could not send your comment. Please try again shortly.'
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      const err = (data as Record<string, unknown>).error
      if (typeof err === 'string' && err.trim()) message = err.trim()
    }
    return { error: message }
  } catch {
    return { error: 'Could not send your comment. Check your connection and try again.' }
  }
}
