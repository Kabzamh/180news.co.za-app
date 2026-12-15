// src/server/short-link.ts
var PROJECT = "javkaoplhtexqslyphqe";
var REST = `https://${PROJECT}.supabase.co/rest/v1`;
var ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imphdmthb3BsaHRleHFzbHlwaHFlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAxNTYwNTIsImV4cCI6MjEwNTczMjA1Mn0.hQohGkYy6f6UcYd8oNuaU29iRfxljrF0zDG5xqJSXEM";
var SITE = "https://www.180news.co.za";
var CODE_PATTERN = /^[A-Za-z0-9]{6}$/;
var RESOLVE_TIMEOUT_MS = 4e3;
var RESOLVE_ATTEMPTS = 2;
function notFoundPage() {
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Link not found \xB7 180news</title></head>
<body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;display:grid;place-items:center;min-height:100vh;">
  <div style="max-width:440px;margin:24px;background:#fff;border-radius:16px;padding:32px 28px;box-shadow:0 18px 50px -24px rgba(15,23,42,.4);text-align:center;">
    <p style="margin:0 0 4px;font-size:26px;font-weight:900;color:#0f172a;">180<span style="color:#0f6fa8;">news</span></p>
    <h1 style="margin:14px 0 8px;font-size:19px;color:#0f172a;">This link is not valid</h1>
    <p style="margin:0;font-size:14px;line-height:1.6;color:#475569;">The short link may have been mistyped. Head to the front page for the latest stories.</p>
    <p style="margin:20px 0 0;"><a href="${SITE}/" style="font-size:14px;font-weight:700;color:#0f6fa8;text-decoration:none;">Go to 180news &rarr;</a></p>
  </div>
</body></html>`;
}
function extractCode(req) {
  try {
    const url = new URL(req.url || "/", "http://localhost");
    const fromPath = /^\/api\/short\/([A-Za-z0-9]{1,16})$/.exec(url.pathname);
    if (fromPath && CODE_PATTERN.test(fromPath[1])) return fromPath[1];
    const fromQuery = url.searchParams.get("code") || "";
    if (CODE_PATTERN.test(fromQuery)) return fromQuery;
  } catch {
  }
  return "";
}
async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.statusCode = 405;
    res.setHeader("Allow", "GET, HEAD");
    res.end("Method not allowed");
    return;
  }
  const code = extractCode(req);
  if (!code) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(notFoundPage());
    return;
  }
  let articleId = "";
  let answered = false;
  for (let attempt = 0; attempt < RESOLVE_ATTEMPTS && !answered; attempt += 1) {
    try {
      const call = await fetch(`${REST}/rpc/newsroom_short_resolve`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          apikey: ANON_KEY,
          Authorization: `Bearer ${ANON_KEY}`
        },
        body: JSON.stringify({ p_code: code }),
        signal: AbortSignal.timeout(RESOLVE_TIMEOUT_MS)
      });
      if (call.ok) {
        answered = true;
        const data = await call.json();
        if (typeof data === "string") articleId = data;
      }
    } catch {
    }
  }
  if (articleId && /^[A-Za-z0-9_-]{1,64}$/.test(articleId)) {
    res.statusCode = 302;
    res.setHeader("Location", `${SITE}/story/${articleId}`);
    res.setHeader("Cache-Control", "no-store");
    res.end();
    return;
  }
  if (answered) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(notFoundPage());
    return;
  }
  res.statusCode = 302;
  res.setHeader("Location", `${SITE}/`);
  res.setHeader("Cache-Control", "no-store");
  res.end();
}
export {
  handler as default
};
