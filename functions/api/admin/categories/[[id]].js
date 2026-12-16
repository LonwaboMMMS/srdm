const ADMIN_EMAIL = "lonwabommms@gmail.com";
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const slugify = value => String(value || "").toLowerCase().trim().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const clean = value => String(value ?? "").trim();
function authorised(request) {
  return (request.headers.get("Cf-Access-Authenticated-User-Email") || "").toLowerCase() === ADMIN_EMAIL;
}
function validate(input) {
  const name = clean(input.name), slug = slugify(input.slug || name), description = clean(input.description), image_url = clean(input.image_url);
  const status = input.status === "draft" ? "draft" : "active";
  const sort_order = Number.isInteger(Number(input.sort_order)) && Number(input.sort_order) >= 0 ? Number(input.sort_order) : 0;
  if (!name || name.length > 100) throw new Error("Enter a category name (maximum 100 characters).");
  if (!slug || slug.length > 120) throw new Error("Enter a valid category slug.");
  if (description.length > 500) throw new Error("Description must be 500 characters or fewer.");
  if (image_url && !/^https:\/\//i.test(image_url)) throw new Error("Category image must use an HTTPS URL.");
  return { name, slug, description, image_url: image_url || null, status, sort_order };
}
export async function onRequest({ request, env, params }) {
  if (!env.DB) return json({ error: "D1 is not connected. Add a D1 binding named DB in Cloudflare Pages settings." }, 503);
  if (!authorised(request)) return json({ error: "Admin access required. Protect /api/admin/* with Cloudflare Access and allow lonwabommms@gmail.com." }, 403);
  try {
    const id = params.id ? decodeURIComponent(params.id) : null;
    if (request.method === "GET") {
      const { results } = await env.DB.prepare("SELECT id, name, slug, description, image_url, status, sort_order, created_at, updated_at FROM shop_categories ORDER BY sort_order ASC, name COLLATE NOCASE ASC").all();
      return json({ categories: results || [] });
    }
    if (request.method === "POST" || request.method === "PUT") {
      if (request.method === "PUT" && !id) return json({ error: "Category ID is required." }, 400);
      const payload = validate(await request.json());
      const now = new Date().toISOString();
      if (request.method === "POST") {
        const newId = crypto.randomUUID();
        await env.DB.prepare("INSERT INTO shop_categories (id,name,slug,description,image_url,status,sort_order,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)").bind(newId,payload.name,payload.slug,payload.description,payload.image_url,payload.status,payload.sort_order,now,now).run();
        return json({ category: { id: newId, ...payload, created_at: now, updated_at: now } }, 201);
      }
      const result = await env.DB.prepare("UPDATE shop_categories SET name=?, slug=?, description=?, image_url=?, status=?, sort_order=?, updated_at=? WHERE id=?").bind(payload.name,payload.slug,payload.description,payload.image_url,payload.status,payload.sort_order,now,id).run();
      if (!result.meta?.changes) return json({ error: "Category not found." }, 404);
      return json({ category: { id, ...payload, updated_at: now } });
    }
    if (request.method === "DELETE") {
      if (!id) return json({ error: "Category ID is required." }, 400);
      const productsTable = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='shop_products'").first();
      if (productsTable) {
        const columns = await env.DB.prepare("PRAGMA table_info(shop_products)").all();
        if ((columns.results || []).some(column => column.name === "category_id")) {
          const linked = await env.DB.prepare("SELECT COUNT(*) AS total FROM shop_products WHERE category_id=?").bind(id).first();
          if (linked?.total) return json({ error: "This category has " + linked.total + " assigned product(s). Reassign those products before deleting it." }, 409);
        }
      }
      const result = await env.DB.prepare("DELETE FROM shop_categories WHERE id=?").bind(id).run();
      if (!result.meta?.changes) return json({ error: "Category not found." }, 404);
      return json({ success: true });
    }
    return json({ error: "Method not allowed." }, 405);
  } catch (error) {
    if (error instanceof SyntaxError) return json({ error: "Invalid JSON request." }, 400);
    if (error.message?.includes("UNIQUE constraint failed")) return json({ error: "That category name or slug is already in use." }, 409);
    if (error.message?.includes("NOT NULL constraint failed")) return json({ error: "A required category field is missing." }, 400);
    return json({ error: error.message || "Category request failed." }, 400);
  }
}
