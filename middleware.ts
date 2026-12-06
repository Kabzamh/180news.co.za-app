/**
 * Vercel Middleware: injects article-specific Open Graph / Twitter Card
 * meta tags into the HTML for /story/:id routes.
 *
 * Social media crawlers (Facebook, X, WhatsApp, etc.) do not execute
 * JavaScript, so client-side meta tag injection is invisible to them.
 * This middleware intercepts story-page requests, fetches the article from
 * the Supabase public API, and rewrites the static index.html with the
 * correct OG tags before the crawler sees it.
 */

const PUBLIC_API = "https://javkaoplhtexqslyphqe.supabase.co/functions/v1/newsroom-public";
const SITE_NAME = "180news";

/** Fetch a published CMS article by numeric ID. Returns the raw API response. */
async function fetchArticle(numericId: string): Promise<Record<string, unknown> | null> {
  try {
    const r = await fetch(`${PUBLIC_API}?resource=article&id=${numericId}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!r.ok) return null;
    const data = await r.json();
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;
    return data as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Resolve a CMS image URL to an absolute URL. */
function resolveImageUrl(raw: unknown): string | undefined {
  if (!raw || typeof raw !== "string") return undefined;
  const s = raw.trim();
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith("//")) return "https:" + s;
  if (s.startsWith("/")) return "https://cms.180news.co.za" + s;
  return undefined;
}

/** Fetch and return the static index.html from the same origin. */
async function getIndexHtml(req: Request): Promise<string> {
  const origin = new URL(req.url).origin;
  try {
    const r = await fetch(`${origin}/index.html`, { cache: "no-store" });
    if (r.ok) return r.text();
  } catch {}
  return `<!doctype html><html lang="en-ZA"><head><meta charset="UTF-8" /><title>${SITE_NAME}</title><meta property="og:site_name" content="${SITE_NAME}" /><meta property="og:type" content="website" /><meta property="og:image" content="${origin}/og.png" /><meta name="twitter:card" content="summary_large_image" /></head><body><div id="root"></div></body></html>`;
}

/** Escape a string for use in an HTML attribute value. */
function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

/** Rewrite meta tags in the HTML for a specific article. */
function injectArticleMeta(html: string, article: Record<string, unknown>, numericId: string, origin: string): string {
  const id = `my-cms${numericId.padStart(7, "0")}`;
  const url = `${origin}/story/${id}`;

  const headline = ((article.headline || article.title || "") as string) || "";
  const summary = ((article.summary || "") as string) || "";
  const description = (summary || headline).slice(0, 300);
  const title = headline || `${SITE_NAME} story`;

  const imageRaw = article.image_url || article.imageUrl ||
    (typeof article.image === "object" ? (article.image as Record<string, unknown>)?.url : article.image);
  const imageUrl = resolveImageUrl(imageRaw) || `${origin}/og.png`;

  const replacements: [RegExp, string][] = [
    [/<title>[^<]*<\/title>/, `<title>${esc(title)} | ${SITE_NAME}</title>`],
    [/<link rel="canonical" href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${url}" />`],
    [/<meta property="og:title" content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${esc(title)}" />`],
    [/<meta property="og:description" content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${esc(description)}" />`],
    [/<meta property="og:url" content="[^"]*"\s*\/?>/, `<meta property="og:url" content="${url}" />`],
    [/<meta property="og:type" content="[^"]*"\s*\/?>/, `<meta property="og:type" content="article" />`],
    [/<meta property="og:image" content="[^"]*"\s*\/?>/, `<meta property="og:image" content="${esc(imageUrl)}" />`],
    [/<meta property="og:image:secure_url" content="[^"]*"\s*\/?>/, `<meta property="og:image:secure_url" content="${esc(imageUrl)}" />`],
    [/<meta property="og:image:type" content="[^"]*"\s*\/?>/, `<meta property="og:image:type" content="image/jpeg" />`],
    [/<meta property="og:image:alt" content="[^"]*"\s*\/?>/, `<meta property="og:image:alt" content="${esc(title)}" />`],
    [/<meta name="twitter:title" content="[^"]*"\s*\/?>/, `<meta name="twitter:title" content="${esc(title)}" />`],
    [/<meta name="twitter:description" content="[^"]*"\s*\/?>/, `<meta name="twitter:description" content="${esc(description)}" />`],
    [/<meta name="twitter:image" content="[^"]*"\s*\/?>/, `<meta name="twitter:image" content="${esc(imageUrl)}" />`],
  ];

  let result = html;
  for (const [pattern, replacement] of replacements) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

export default async function middleware(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const origin = url.origin;

  // Always fetch the base HTML — we return it for pass-through cases too.
  const html = await getIndexHtml(req);

  // Only attempt article injection for /story/:id routes with a numeric CMS ID.
  const match = url.pathname.match(/^\/story\/(.+)$/);
  if (!match) {
    return new Response(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=0, must-revalidate",
      },
    });
  }

  const storyId = match[1];
  const numericMatch = storyId.match(/(\d+)$/);
  if (!numericMatch) {
    return new Response(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=0, must-revalidate",
      },
    });
  }
  const numericId = String(parseInt(numericMatch[1], 10));

  const article = await fetchArticle(numericId);
  if (!article) {
    return new Response(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=0, must-revalidate",
      },
    });
  }

  const modifiedHtml = injectArticleMeta(html, article, numericId, origin);

  return new Response(modifiedHtml, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}

export const config = {
  matcher: "/story/:id*",
};
