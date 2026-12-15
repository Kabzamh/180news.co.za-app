/**
 * GET /s/:code → 302 to the article (vercel.json rewrites /s/:code here).
 *
 * Short links for forwarded articles: the CMS share buttons mint a stable
 * 6-character code through newsroom_short_mint, readers click
 * www.180news.co.za/s/aB3xY9, and this answers with a redirect while
 * newsroom_short_resolve counts the hit. Codes only ever resolve to article
 * paths — nothing user-supplied becomes a redirect target, so this cannot
 * be an open redirect. Bundled to api/short-link.js and copied to
 * api/short/[code].js by `npm run build:api`.
 */

const PROJECT = 'javkaoplhtexqslyphqe'
const REST = `https://${PROJECT}.supabase.co/rest/v1`
/** The legacy anon key: a public credential by design, safe in this code. */
const ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imphdmthb3BsaHRleHFzbHlwaHFlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAxNTYwNTIsImV4cCI6MjEwNTczMjA1Mn0.hQohGkYy6f6UcYd8oNuaU29iRfxljrF0zDG5xqJSXEM'

const SITE = 'https://www.180news.co.za'
const CODE_PATTERN = /^[A-Za-z0-9]{6}$/
// One retry rides out a cold database or a blip on the wire — the failure
// mode that silently landed readers on the front page. Two attempts at four
// seconds stay inside Vercel's function budget.
const RESOLVE_TIMEOUT_MS = 4_000
const RESOLVE_ATTEMPTS = 2

interface Req {
  url?: string
  method?: string
  headers?: Record<string, string | string[] | undefined>
}

interface Res {
  statusCode: number
  setHeader(name: string, value: string): void
  end(body?: string): void
}

function notFoundPage(): string {
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Link not found · 180news</title></head>
<body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;display:grid;place-items:center;min-height:100vh;">
  <div style="max-width:440px;margin:24px;background:#fff;border-radius:16px;padding:32px 28px;box-shadow:0 18px 50px -24px rgba(15,23,42,.4);text-align:center;">
    <p style="margin:0 0 4px;font-size:26px;font-weight:900;color:#0f172a;">180<span style="color:#0f6fa8;">news</span></p>
    <h1 style="margin:14px 0 8px;font-size:19px;color:#0f172a;">This link is not valid</h1>
    <p style="margin:0;font-size:14px;line-height:1.6;color:#475569;">The short link may have been mistyped. Head to the front page for the latest stories.</p>
    <p style="margin:20px 0 0;"><a href="${SITE}/" style="font-size:14px;font-weight:700;color:#0f6fa8;text-decoration:none;">Go to 180news &rarr;</a></p>
  </div>
</body></html>`
}

function extractCode(req: Req): string {
  try {
    const url = new URL(req.url || '/', 'http://localhost')
    const fromPath = /^\/api\/short\/([A-Za-z0-9]{1,16})$/.exec(url.pathname)
    if (fromPath && CODE_PATTERN.test(fromPath[1])) return fromPath[1]
    const fromQuery = url.searchParams.get('code') || ''
    if (CODE_PATTERN.test(fromQuery)) return fromQuery
  } catch {
    /* fall through */
  }
  return ''
}

export default async function handler(req: Req, res: Res): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405
    res.setHeader('Allow', 'GET, HEAD')
    res.end('Method not allowed')
    return
  }

  const code = extractCode(req)
  if (!code) {
    res.statusCode = 404
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(notFoundPage())
    return
  }

  let articleId = ''
  let answered = false // the lookup reached the database and returned
  for (let attempt = 0; attempt < RESOLVE_ATTEMPTS && !answered; attempt += 1) {
    try {
      const call = await fetch(`${REST}/rpc/newsroom_short_resolve`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          apikey: ANON_KEY,
          Authorization: `Bearer ${ANON_KEY}`,
        },
        body: JSON.stringify({ p_code: code }),
        signal: AbortSignal.timeout(RESOLVE_TIMEOUT_MS),
      })
      if (call.ok) {
        answered = true
        const data: unknown = await call.json()
        if (typeof data === 'string') articleId = data
      }
    } catch {
      /* upstream trouble: the loop retries, then we fall through */
    }
  }

  if (articleId && /^[A-Za-z0-9_-]{1,64}$/.test(articleId)) {
    res.statusCode = 302
    res.setHeader('Location', `${SITE}/story/${articleId}`)
    res.setHeader('Cache-Control', 'no-store')
    res.end()
    return
  }

  if (answered) {
    // Unknown code (null) or a stored id that fails validation: real 404.
    res.statusCode = 404
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(notFoundPage())
    return
  }

  // The database could not be reached: land the reader on the front page
  // instead of a dead end — availability over analytics.
  res.statusCode = 302
  res.setHeader('Location', `${SITE}/`)
  res.setHeader('Cache-Control', 'no-store')
  res.end()
}
