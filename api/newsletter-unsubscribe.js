// src/server/newsletter-unsubscribe.ts
var PROJECT = "javkaoplhtexqslyphqe";
var REST = `https://${PROJECT}.supabase.co/rest/v1`;
var ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imphdmthb3BsaHRleHFzbHlwaHFlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTAxNTYwNTIsImV4cCI6MjEwNTczMjA1Mn0.hQohGkYy6f6UcYd8oNuaU29iRfxljrF0zDG5xqJSXEM";
var ID_PATTERN = /^\d{1,10}$/;
var TOKEN_PATTERN = /^[0-9a-f]{64}$/;
var RPC_TIMEOUT_MS = 8e3;
function page(title, line) {
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} \xB7 180news</title></head>
<body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;display:grid;place-items:center;min-height:100vh;">
  <div style="max-width:440px;margin:24px;background:#fff;border-radius:16px;padding:32px 28px;box-shadow:0 18px 50px -24px rgba(15,23,42,.4);text-align:center;">
    <p style="margin:0 0 4px;font-size:26px;font-weight:900;color:#0f172a;">180<span style="color:#0f6fa8;">news</span></p>
    <h1 style="margin:14px 0 8px;font-size:19px;color:#0f172a;">${title}</h1>
    <p style="margin:0;font-size:14px;line-height:1.6;color:#475569;">${line}</p>
    <p style="margin:20px 0 0;"><a href="https://www.180news.co.za" style="font-size:14px;font-weight:700;color:#0f6fa8;text-decoration:none;">Back to 180news &rarr;</a></p>
  </div>
</body></html>`;
}
function sendHtml(res, body) {
  res.statusCode = 200;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(body);
}
async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return [...new Uint8Array(signature)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function handler(req, res) {
  const method = req.method || "GET";
  const isPost = method === "POST";
  if (method !== "GET" && method !== "HEAD" && method !== "POST") {
    res.statusCode = 405;
    res.setHeader("Allow", "GET, HEAD, POST");
    res.end("Method not allowed");
    return;
  }
  function finish(getPage, postStatus, postText) {
    if (isPost) {
      res.statusCode = postStatus;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end(postText);
      return;
    }
    getPage();
  }
  const secret = process.env.NEWSLETTER_SECRET || "";
  let id = 0;
  let token = "";
  try {
    const url = new URL(req.url || "/", "http://localhost");
    if (ID_PATTERN.test(url.searchParams.get("id") || "")) id = Number(url.searchParams.get("id"));
    token = (url.searchParams.get("t") || "").toLowerCase();
  } catch {
  }
  const invalid = page(
    "This link is not valid",
    "The unsubscribe link is incomplete or could not be verified. You can manage your subscription any time from the newsletter sign-up on the site."
  );
  if (!secret) {
    finish(() => sendHtml(res, invalid), 500, "Unsubscribe is temporarily unavailable.");
    return;
  }
  if (id < 1 || !TOKEN_PATTERN.test(token)) {
    finish(() => sendHtml(res, invalid), 400, "Invalid link.");
    return;
  }
  const expected = await hmacHex(secret, String(id));
  if (token !== expected) {
    finish(() => sendHtml(res, invalid), 400, "Invalid link.");
    return;
  }
  try {
    const call = await fetch(`${REST}/rpc/newsroom_subscription_unsubscribe`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        apikey: ANON_KEY,
        Authorization: `Bearer ${ANON_KEY}`,
        Prefer: "return=minimal"
      },
      body: JSON.stringify({ p_id: id }),
      signal: AbortSignal.timeout(RPC_TIMEOUT_MS)
    });
    if (!call.ok && call.status !== 204) {
      finish(
        () => sendHtml(
          res,
          page(
            "Something went wrong",
            "We could not update your subscription just now. Please try again in a moment."
          )
        ),
        500,
        "Could not unsubscribe right now."
      );
      return;
    }
  } catch {
    finish(
      () => sendHtml(
        res,
        page("Something went wrong", "We could not update your subscription just now. Please try again in a moment.")
      ),
      500,
      "Could not unsubscribe right now."
    );
    return;
  }
  finish(
    () => sendHtml(
      res,
      page(
        "You're unsubscribed",
        "You will not receive further 180news digests. You can re-subscribe any time from the newsletter sign-up on the site."
      )
    ),
    200,
    "Unsubscribed."
  );
}
export {
  handler as default
};
