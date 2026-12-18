import { requireAdmin } from "../../_lib/admin-auth.js";
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
export async function onRequest({request,env}){
 const auth=await requireAdmin(request,env);
 if(auth.response)return auth.response;
 if(request.method!=="GET")return json({error:"Method not allowed."},405);
 try{const {results}=await env.DB.prepare("SELECT o.*, (SELECT COUNT(*) FROM shop_order_items i WHERE i.order_id=o.id) AS item_count FROM shop_orders o ORDER BY o.created_at DESC LIMIT 500").all();return json({orders:results||[]})}catch(e){return json({error:"Unable to load orders."},500)}
}