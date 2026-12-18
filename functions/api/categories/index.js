const json = data => new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=60, s-maxage=60" } });
export async function onRequest({ env }) {
  if (!env.DB) return json({ error: "D1 is not connected." });
  const { results } = await env.DB.prepare("SELECT id, name, slug, description, image_url, sort_order FROM shop_categories WHERE status='active' ORDER BY sort_order ASC, name COLLATE NOCASE ASC").all();
  return json({ categories: results || [] });
}
