const SESSION_COOKIE="__Host-srdm_session";
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const digest=async value=>{const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\\+/g,"-").replace(/\\//g,"_").replace(/=+$/,"")};
function token(request){for(const part of (request.headers.get("Cookie")||"").split(";")){const i=part.indexOf("=");if(i>0&&part.slice(0,i).trim()===SESSION_COOKIE)return part.slice(i+1).trim()}return null}
async function currentCustomer(request,env){const value=token(request);if(!value)return null;const row=await env.DB.prepare("SELECT c.id,c.email,c.status,s.expires_at FROM customer_sessions s JOIN customers c ON c.id=s.customer_id WHERE s.token_hash=?").bind(await digest(value)).first();return row&&row.status==="active"&&Date.parse(row.expires_at)>Date.now()?row:null}
export async function onRequest({request,env}){
 if(!env.DB)return json({error:"D1 database is not connected."},503);
 const origin=request.headers.get("Origin");if(request.method!=="GET"&&origin&&origin!==new URL(request.url).origin)return json({error:"Request origin could not be verified."},403);
 try{
  const me=await currentCustomer(request,env);if(!me)return json({error:"Please sign in to use your saved cart."},401);
  if(request.method==="GET"){
   const {results}=await env.DB.prepare("SELECT p.id AS product_id,p.slug,p.name,p.price,p.billing_type,p.billing_interval,p.image_url,ci.quantity FROM customer_cart_items ci JOIN shop_products p ON p.id=ci.product_id WHERE ci.customer_id=? AND p.status='published' ORDER BY ci.created_at").bind(me.id).all();
   return json({items:results||[]});
  }
  if(request.method==="PUT"){
   const body=await request.json(),items=Array.isArray(body.items)?body.items:[];
   if(items.length>50)return json({error:"Your cart cannot contain more than 50 products."},400);
   const clean=[],seen=new Set();
   for(const item of items){const id=String(item.product_id||item.id||"");const quantity=Number(item.quantity||1);if(!id||seen.has(id)||!Number.isInteger(quantity)||quantity<1||quantity>20)return json({error:"Invalid cart item or quantity."},400);seen.add(id);clean.push({id,quantity})}
   if(clean.length){
    const ids=clean.map(x=>x.id),placeholders=ids.map(()=>"?").join(",");
    const found=await env.DB.prepare("SELECT id FROM shop_products WHERE status='published' AND id IN ("+placeholders+")").bind(...ids).all();
    if((found.results||[]).length!==ids.length)return json({error:"One or more products are unavailable. Refresh your cart."},409);
   }
   const now=new Date().toISOString();
   const statements=[env.DB.prepare("DELETE FROM customer_cart_items WHERE customer_id=?").bind(me.id),...clean.map(item=>env.DB.prepare("INSERT INTO customer_cart_items(customer_id,product_id,quantity,created_at,updated_at) VALUES(?,?,?,?,?)").bind(me.id,item.id,item.quantity,now,now))];
   await env.DB.batch(statements);
   const {results}=await env.DB.prepare("SELECT p.id AS product_id,p.slug,p.name,p.price,p.billing_type,p.billing_interval,p.image_url,ci.quantity FROM customer_cart_items ci JOIN shop_products p ON p.id=ci.product_id WHERE ci.customer_id=? AND p.status='published' ORDER BY ci.created_at").bind(me.id).all();
   return json({success:true,items:results||[]});
  }
  return json({error:"Method not allowed."},405);
 }catch(error){console.error("Customer cart API:",error);return json({error:"Unable to access your saved cart."},500)}
}
