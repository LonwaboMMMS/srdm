const SESSION_COOKIE="__Host-srdm_session";
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const digest=async value=>{const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")};
function token(request){for(const part of (request.headers.get("Cookie")||"").split(";")){const i=part.indexOf("=");if(i>0&&part.slice(0,i).trim()===SESSION_COOKIE)return part.slice(i+1).trim()}return null}
async function customer(request,env){const t=token(request);if(!t)return null;const row=await env.DB.prepare("SELECT c.id,c.email,c.full_name,c.phone,c.status,s.expires_at FROM customer_sessions s JOIN customers c ON c.id=s.customer_id WHERE s.token_hash=?").bind(await digest(t)).first();return row&&row.status==="active"&&Date.parse(row.expires_at)>Date.now()?row:null}
const admin=request=>(request.headers.get("Cf-Access-Authenticated-User-Email")||"").trim().toLowerCase()==="lonwabommms@gmail.com";
export async function onRequest({request,env,params}){
 if(!env.DB)return json({error:"D1 database is not connected."},503);
 try{
  if(request.method==="GET"){
   const me=await customer(request,env);if(!me)return json({error:"Please sign in to view your orders."},401);
   const {results}=await env.DB.prepare("SELECT id,order_number,subtotal,total,currency,order_status,payment_status,payment_method,created_at,updated_at FROM shop_orders WHERE customer_id=? ORDER BY created_at DESC").bind(me.id).all();
   const orders=await Promise.all((results||[]).map(async o=>{const items=await env.DB.prepare("SELECT product_name,product_slug,quantity,unit_price,line_total,billing_type,billing_interval,delivery_type FROM shop_order_items WHERE order_id=? ORDER BY created_at").bind(o.id).all();return {...o,items:items.results||[]}}));
   return json({orders});
  }
  if(request.method==="POST"){
   const origin=request.headers.get("Origin");if(origin&&origin!==new URL(request.url).origin)return json({error:"Request origin could not be verified."},403);
   const body=await request.json(),name=String(body.full_name||"").trim(),email=String(body.email||"").trim().toLowerCase(),phone=String(body.phone||"").trim(),cart=Array.isArray(body.items)?body.items:[];
   if(name.length<2||name.length>100||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||phone.length>30)return json({error:"Enter valid contact details."},400);
   if(!cart.length||cart.length>50)return json({error:"Your cart is empty or contains too many items."},400);
   const me=await customer(request,env);if(me&&me.email!==email)return json({error:"Checkout email must match your signed-in account."},400);
   const ids=[...new Set(cart.map(x=>String(x.product_id||"")))];
   if(ids.some(x=>!x)||ids.length!==cart.length)return json({error:"Invalid cart items."},400);
   const placeholders=ids.map(()=>"?").join(",");
   const found=await env.DB.prepare("SELECT id,name,slug,price,billing_type,billing_interval,delivery_type FROM shop_products WHERE status='published' AND id IN ("+placeholders+")").bind(...ids).all();
   const map=new Map((found.results||[]).map(p=>[p.id,p]));if(map.size!==ids.length)return json({error:"One or more products are no longer available. Refresh your cart."},409);
   let total=0;const items=[];
   for(const entry of cart){const p=map.get(String(entry.product_id));const qty=Number(entry.quantity||1);if(!Number.isInteger(qty)||qty<1||qty>20)return json({error:"Invalid product quantity."},400);const line=Math.round(Number(p.price)*qty*100)/100;total+=line;items.push({p,qty,line})}
   total=Math.round(total*100)/100;const now=new Date().toISOString(),id=crypto.randomUUID(),orderNumber="SRDM-"+new Date().toISOString().slice(2,10).replace(/-/g,"")+"-"+crypto.randomUUID().slice(0,6).toUpperCase();
   await env.DB.prepare("INSERT INTO shop_orders(id,order_number,customer_id,customer_name,customer_email,customer_phone,subtotal,total,currency,order_status,payment_status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,'pending','pending',?,?)").bind(id,orderNumber,me?.id||null,name,email,phone,total,total,"ZAR",now,now).run();
   for(const x of items){await env.DB.prepare("INSERT INTO shop_order_items(id,order_id,product_id,product_name,product_slug,quantity,unit_price,line_total,billing_type,billing_interval,delivery_type,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),id,x.p.id,x.p.name,x.p.slug,x.qty,x.p.price,x.line,x.p.billing_type,x.p.billing_interval,x.p.delivery_type,now).run()}
   return json({success:true,order:{id,order_number:orderNumber,total,currency:"ZAR",order_status:"pending",payment_status:"pending"}},201);
  }
  return json({error:"Method not allowed."},405);
 }catch(error){console.error("Orders API:",error);return json({error:"Unable to process the order. Please try again."},500)}
}