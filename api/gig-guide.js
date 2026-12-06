// /api/gig-guide.js
const API_URL = "https://saeventfind.co.za/api/events?category=Music%20%26%20Nightlife&pageSize=30";
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36 180news/1.0 (+https://180news.co.za)";

function escapeXml(s) {
  if (!s) return "";
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
function stripHtml(s) {
  if (!s) return "";
  return String(s).replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ").trim();
}
function fmtDate(iso) {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  return d.toUTCString();
}
function buildDescription(ev) {
  const parts = [];
  const dateStr = ev.start_at ? new Date(ev.start_at).toLocaleDateString("en-ZA", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
  if (dateStr) parts.push(dateStr);
  if (ev.venue) parts.push(ev.venue);
  if (ev.city) parts.push(ev.city);
  if (ev.price_type === "paid" && ev.price_from) parts.push(`Tickets from R${ev.price_from.toLocaleString()}`);
  else if (ev.price_type === "free") parts.push("Free entry");
  if (ev.organiser) parts.push(`Organiser: ${ev.organiser}`);
  if (ev.ticket_url) parts.push(`Book: ${ev.ticket_url}`);
  if (ev.description) parts.push(stripHtml(ev.description));
  return escapeXml(parts.filter(Boolean).join(" | "));
}

export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/rss+xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=600, stale-while-revalidate=1200");
  if (req.method && req.method !== "GET" && req.method !== "HEAD") {
    res.statusCode = 405; res.setHeader("Allow", "GET, HEAD"); res.end("Method not allowed"); return;
  }
  try {
    const upstream = await fetch(API_URL, { headers: { "User-Agent": UA, Accept: "application/json" }, redirect: "follow", signal: AbortSignal.timeout(10000) });
    if (!upstream.ok) { res.statusCode = 502; res.end("<rss version="2.0"><channel><title>Gig Guide</title></channel></rss>"); return; }
    const data = await upstream.json();
    const events = Array.isArray(data.events) ? data.events : [];
    const items = events.map((ev) => {
      const link = ev.official_source_url || ev.ticket_url || `https://saeventfind.co.za/events/${ev.slug}`;
      const title = escapeXml(ev.title);
      const pubDate = fmtDate(ev.start_at) || new Date().toUTCString();
      const desc = buildDescription(ev);
      const img = ev.image_url ? `      <enclosure url="${escapeXml(ev.image_url)}" type="image/jpeg" />
` : "";
      return `    <item>
      <title>${title}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="false">gig-${ev.id}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${desc}</description>
${img}    </item>`;
    }).join("
");
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>180news Gig Guide — South African Music &amp; Entertainment Events</title>
    <link>https://saeventfind.co.za</link>
    <description>Upcoming music events, concerts, festivals and entertainment across South Africa — with dates, venues and ticket prices.</description>
    <language>en-za</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>`;
    res.statusCode = 200;
    res.end(xml);
  } catch (err) {
    res.statusCode = 500;
    res.setHeader("Cache-Control", "public, s-maxage=60");
    res.end("<rss version="2.0"><channel><title>Gig Guide</title><description>Temporarily unavailable.</description></channel></rss>");
  }
}
