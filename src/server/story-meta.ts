import shell from '../../dist/index.html'
import { loadNewsroom, loadNewsroomStory } from '../lib/newsroom'

/**
 * GET /api/story-meta?id=my-cms9124
 *
 * Answers a story URL with the site's own HTML, but with the Open Graph and
 * Twitter tags rewritten to that story's headline, standfirst and picture, so
 * WhatsApp, Facebook and X show the article's thumbnail when the link is
 * forwarded. vercel.json sends /story/:id here before the SPA rewrite;
 * bundled to api/story-meta.js by `npm run build:api`, which runs after the
 * vite build so the page shell can be inlined as a string.
 *
 * The shell never travels over the network at runtime, and the newsroom
 * lookup is held to a short budget: a story page answers even when the
 * newsroom is slow, and the X-OG response header says what happened.
 */

interface Req {
  url?: string
  method?: string
  query?: Record<string, string | string[] | undefined>
  headers?: Record<string, string | string[] | undefined>
}

interface Res {
  statusCode: number
  setHeader(name: string, value: string): void
  end(body?: string): void
}

interface StoryMeta {
  title: string
  description: string
  image: string | null
}

const SITE = 'https://www.180news.co.za'
const FALLBACK_IMAGE = `${SITE}/og.png`
const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/
const HOST_PATTERN = /^[a-z0-9.-]{1,100}$/i
const LOOKUP_BUDGET_MS = 3_000

/** Keep a headline or standfirst safe inside an HTML attribute. */
function escapeAttr(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function clampText(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  return value.replace(/\s+/g, ' ').trim().slice(0, max)
}

/** The story behind this id: the live newsroom first, the shipped file as fallback. */
async function findStory(id: string, origin: string): Promise<StoryMeta | null> {
  try {
    const desk = await loadNewsroom()
    const hit = desk?.articles.find((article) => article.id === id)
    if (hit) {
      return { title: hit.title, description: clampText(hit.summary || hit.body, 300), image: hit.image ?? null }
    }
  } catch {
    /* the newsroom is unreachable: carry on with the file that ships with the site */
  }
  // The payload only carries the newest stories; an older link is looked up
  // one by one so forwarded shares of the archive keep their preview.
  try {
    const single = await loadNewsroomStory(id)
    if (single) {
      return { title: single.title, description: clampText(single.summary || single.body, 300), image: single.image ?? null }
    }
  } catch {
    /* fall through to the file that ships with the site */
  }
  try {
    const res = await fetch(`${origin}/published.json`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(2_000),
    })
    if (res.ok) {
      const file = (await res.json()) as { articles?: unknown }
      const list = Array.isArray(file.articles) ? file.articles : []
      const raw = list.find(
        (entry): entry is Record<string, unknown> =>
          !!entry && typeof entry === 'object' && (entry as Record<string, unknown>).id === id,
      )
      if (raw) {
        return {
          title: clampText(raw.title, 200),
          description: clampText(raw.summary || raw.body, 300),
          image: typeof raw.image === 'string' && raw.image ? raw.image : null,
        }
      }
    }
  } catch {
    /* fall through to the site's own meta */
  }
  return null
}

/**
 * Set one meta tag's content in place; the shell already carries the static
 * set, and scrapers read the first occurrence, so a tag must never appear
 * twice. A tag the shell lacks is added just before </head>.
 */
function setMeta(html: string, pattern: RegExp, tag: string, value: string): string {
  if (pattern.test(html)) return html.replace(pattern, (_m, a: string, b: string) => `${a}${value}${b}`)
  return html.replace('</head>', () => `    ${tag}\n  </head>`)
}

/** Swap the static tags for the story's own. */
function withStoryMeta(html: string, id: string, meta: StoryMeta): string {
  const url = `${SITE}/story/${id}`
  const title = escapeAttr(`${meta.title} | 180news`)
  const description = escapeAttr(meta.description || 'Read this story on 180news, live South African news.')
  const image = escapeAttr(meta.image && /^https?:\/\//i.test(meta.image) ? meta.image : FALLBACK_IMAGE)

  let out = html.replace(/<title>[^<]*<\/title>/, () => `<title>${title}</title>`)
  out = setMeta(out, /(<meta property="og:title" content=")[^"]*(")/, `<meta property="og:title" content="${title}" />`, title)
  out = setMeta(out, /(<meta property="og:description" content=")[^"]*(")/, `<meta property="og:description" content="${description}" />`, description)
  out = setMeta(out, /(<meta property="og:image" content=")[^"]*(")/, `<meta property="og:image" content="${image}" />`, image)
  out = setMeta(out, /(<meta property="og:type" content=")[^"]*(")/, '<meta property="og:type" content="article" />', 'article')
  out = setMeta(out, /(<meta property="og:url" content=")[^"]*(")/, `<meta property="og:url" content="${url}" />`, url)
  out = setMeta(out, /(<meta name="twitter:card" content=")[^"]*(")/, '<meta name="twitter:card" content="summary_large_image" />', 'summary_large_image')
  out = setMeta(out, /(<meta name="twitter:title" content=")[^"]*(")/, `<meta name="twitter:title" content="${title}" />`, title)
  out = setMeta(out, /(<meta name="twitter:description" content=")[^"]*(")/, `<meta name="twitter:description" content="${description}" />`, description)
  out = setMeta(out, /(<meta name="twitter:image" content=")[^"]*(")/, `<meta name="twitter:image" content="${image}" />`, image)
  return out
}

export default async function handler(req: Req, res: Res): Promise<void> {
  const started = Date.now()
  let id = ''
  try {
    res.setHeader('X-Content-Type-Options', 'nosniff')

    if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
      res.statusCode = 405
      res.setHeader('Allow', 'GET, HEAD')
      res.end(JSON.stringify({ error: 'Method not allowed' }))
      return
    }

    // The id arrives three ways depending on how the request was routed:
    // ?id= directly, /api/story-meta/:id after the story rewrite, or the
    // search params of the original URL.
    const fromQuery = typeof req.query?.id === 'string' ? req.query.id : ''
    let parsed = ''
    let pathname = '/'
    try {
      const target = new URL(req.url ?? '/', 'http://localhost')
      parsed = target.searchParams.get('id') ?? ''
      pathname = target.pathname
    } catch {
      parsed = ''
    }
    const fromPath = /^\/api\/story-meta\/([A-Za-z0-9_-]{1,64})$/.exec(pathname)?.[1] ?? ''
    id = fromQuery || parsed || fromPath
    if (!ID_PATTERN.test(id)) id = ''

    const hostHeader = typeof req.headers?.host === 'string' ? req.headers.host : ''
    const origin = HOST_PATTERN.test(hostHeader) ? `https://${hostHeader}` : SITE

    // The shell is inlined at build time: no runtime fetch, no way for the
    // page to fail because of it. Only the story lookup has a time budget.
    let html = shell
    let state = 'noid'
    if (id) {
      let timer: ReturnType<typeof setTimeout> | undefined
      const budget = new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), LOOKUP_BUDGET_MS)
      })
      const meta = await Promise.race([findStory(id, origin), budget])
      if (timer) clearTimeout(timer)
      if (meta && meta.title) {
        html = withStoryMeta(shell, id, meta)
        state = 'hit'
      } else {
        state = 'miss'
      }
    }

    res.statusCode = 200
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300')
    res.setHeader('X-OG', `${state} id=${id || '-'} ms=${Date.now() - started}`)
    res.end(html)
  } catch (err) {
    // A story page must never die with its meta: serve the plain shell and
    // leave a breadcrumb in a header for whoever is debugging at 2am.
    const detail = (err instanceof Error ? err.message : 'unknown').replace(/[\r\n]+/g, ' ').slice(0, 100)
    try {
      res.statusCode = 200
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      res.setHeader('X-OG', `err id=${id || '-'} ms=${Date.now() - started} ${detail}`)
      res.end(shell)
    } catch {
      res.statusCode = 500
      res.end('')
    }
  }
}
