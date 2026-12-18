const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
export async function onRequest({request,env}){
 if(!env.DB)return json({error:"D1 binding DB is missing."},503);
 if((request.headers.get("Cf-Access-Authenticated-User-Email")||"").trim().toLowerCase()!=="lonwabommms@gmail.com")return json({error:"Admin access required."},403);
 if(request.method!=="GET")return json({error:"Method not allowed."},405);
 try{const {results}=await env.DB.prepare("SELECT o.*, (SELECT COUNT(*) FROM shop_order_items i WHERE i.order_id=o.id) AS item_count FROM shop_orders o ORDER BY o.created_at DESC LIMIT 500").all();return json({orders:results||[]})}catch(e){return json({error:"Unable to load orders."},500)}
}