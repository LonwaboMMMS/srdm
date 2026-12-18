const SESSION_COOKIE = "__Host-srdm_session";
const json = (data, status=200) => new Response(JSON.stringify(data), {status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const digest = async value => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value)))))
  .replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
function getToken(request) {
  for (const part of (request.headers.get("Cookie") || "").split(";")) {
    const index = part.indexOf("=");
    if (index > 0 && part.slice(0,index).trim() === SESSION_COOKIE) return part.slice(index+1).trim();
  }
  return "";
}
export async function requireAdmin(request, env) {
  if (!env.DB) return { response: json({error:"D1 binding DB is missing."},503) };
  // Cloudflare Pages exposes runtime Secrets and Variables on the same env object.
  // Keep the authorised owner email as a safe fallback if the binding is absent
  // in a deployment; an explicitly configured ADMIN_EMAIL always takes priority.
  const adminEmail = String(env.ADMIN_EMAIL || "lonwabommms@gmail.com").trim().toLowerCase();
  const token = getToken(request);
  if (!token) return { response: json({error:"Administrator sign-in required. Please sign in with your Shop RDM admin account."},401) };
  try {
    const user = await env.DB.prepare("SELECT c.id,c.email,c.status,s.expires_at FROM customer_sessions s JOIN customers c ON c.id=s.customer_id WHERE s.token_hash=?").bind(await digest(token)).first();
    if (!user || user.status !== "active" || Date.parse(user.expires_at) <= Date.now()) return { response: json({error:"Your session has expired. Please sign in again."},401) };
    if (String(user.email).trim().toLowerCase() !== adminEmail) return { response: json({error:"You do not have administrator permission."},403) };
    return { user };
  } catch (error) {
    console.error("Admin session verification failed:", error);
    return { response: json({error:"Unable to verify administrator session."},500) };
  }
}
