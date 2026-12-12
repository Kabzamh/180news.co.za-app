/**
 * Regenerate public/sitemap.xml at build time: the stable indexable pages
 * plus every story the newsroom payload currently carries (ids become
 * `/story/my-cms<id>` exactly as the app maps them). If the newsroom can't
 * be reached, the committed sitemap is left untouched — a stale sitemap
 * beats a failed deploy.
 */
import { writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SITE = 'https://www.180news.co.za'
const PROJECT = 'javkaoplhtexqslyphqe'
/* The public anon key — a credential by design, already in the app bundle. */
const ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imphdmthb3BsaHRleHFzbHlwaHFlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAxNTYwNTIsImV4cCI6MjEwNTczMjA1Mn0.hQohGkYy6f6UcYd8oNuaU29iRfxljrF0zDG5xqJSXEM'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'sitemap.xml')

const SECTIONS = [
  ['elections', 'hourly', '0.8'],
  ['south-africa', 'hourly', '0.8'],
  ['politics', 'hourly', '0.8'],
  ['business', 'hourly', '0.8'],
  ['sport', 'hourly', '0.8'],
  ['world', 'hourly', '0.8'],
  ['africa', 'hourly', '0.8'],
  ['tech', 'hourly', '0.8'],
  ['life', 'hourly', '0.8'],
  ['opinion', 'hourly', '0.8'],
  ['vacancies', 'daily', '0.7'],
  ['gigs', 'daily', '0.7'],
]

const STABLE = [
  ['/', 'hourly', '1.0'],
  ['/latest', 'hourly', '0.9'],
  ...SECTIONS.map(([id, freq, pri]) => [`/section/${id}`, freq, pri]),
  ['/about', 'monthly', '0.5'],
  ['/api', 'monthly', '0.4'],
  ['/privacy', 'yearly', '0.3'],
  ['/terms', 'yearly', '0.3'],
]

/** Every story in the homepage payload, keyed by its CMS id. */
async function storyUrls() {
  const res = await fetch(`https://${PROJECT}.supabase.co/rest/v1/rpc/newsroom_public_homepage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` },
    body: '{}',
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) throw new Error(`newsroom responded ${res.status}`)
  const payload = await res.json()
  const found = new Map()
  const push = (entry) => {
    if (!entry || typeof entry !== 'object' || entry.id == null) return
    if (entry.status && entry.status !== 'published') return
    const id = String(entry.id)
    if (!found.has(id)) found.set(id, entry)
  }
  push(payload.lead)
  for (const key of ['headlines', 'latest']) if (Array.isArray(payload[key])) payload[key].forEach(push)
  if (Array.isArray(payload.sections)) {
    for (const block of payload.sections) if (block && Array.isArray(block.stories)) block.stories.forEach(push)
  }
  const today = new Date().toISOString().slice(0, 10)
  return [...found.values()].map((entry) => {
    const mod = String(entry.updated_at || entry.publish_at || entry.created_at || '').slice(0, 10)
    return { loc: `${SITE}/story/my-cms${entry.id}`, lastmod: /^\d{4}-\d{2}-\d{2}$/.test(mod) ? mod : today }
  })
}

function xml(loc, lastmod, freq, pri) {
  return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${freq}</changefreq>\n    <priority>${pri}</priority>\n  </url>`
}

async function main() {
  const today = new Date().toISOString().slice(0, 10)
  let stories = []
  try {
    stories = await storyUrls()
  } catch (error) {
    console.warn(`[sitemap] newsroom unreachable (${error.message}); keeping the committed sitemap`)
    return
  }
  const lines = STABLE.map(([path, freq, pri]) => xml(`${SITE}${path}`, today, freq, pri))
  for (const story of stories) lines.push(xml(story.loc, story.lastmod, 'daily', '0.6'))
  const doc = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${lines.join('\n')}\n</urlset>\n`
  await writeFile(OUT, doc)
  console.log(`[sitemap] wrote ${STABLE.length} pages + ${stories.length} stories`)
}

main()
