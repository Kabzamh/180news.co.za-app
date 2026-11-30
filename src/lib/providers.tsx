async function fetchCmsJson(url: string): Promise<unknown> {
  const requested = new URL(url);
  // Accept both the old CMS /api/public format and the direct Supabase
  // edge function URLs. When given a CMS URL, rewrite to the edge function.
  const isCmsUrl = requested.origin === CMS && requested.pathname === "/api/public";
  const isEdgeUrl = requested.origin === "https://javkaoplhtexqslyphqe.supabase.co" && requested.pathname === "/functions/v1/newsroom-public";
  if (!isCmsUrl && !isEdgeUrl) throw new Error("Invalid newsroom URL");
  const endpoint = isCmsUrl ? new URL(NEWSROOM_PUBLIC_API) : requested;
  if (isCmsUrl) endpoint.search = requested.search;
  const r = await fetch(endpoint, { headers: { Accept: "application/json" }, cache: "no-store" });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
