const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"public, max-age=60"}});
export async function onRequest({request,env}){
 if(request.method!=="GET")return json({error:"Method not allowed."},405);
 if(!env.DB)return json({error:"Shop database is not connected."},503);
 try{
  const url=new URL(request.url),slug=url.searchParams.get("slug");
  if(slug){
   const product=await env.DB.prepare("SELECT id,name,slug,short_description,description,price,billing_type,billing_interval,billing_interval_count,trial_days,delivery_type,status,is_featured,show_homepage,category_id FROM shop_products WHERE slug=? AND status='published'").bind(slug).first();
   return product?json({product}):json({error:"Product not found."},404);
  }
  const category=url.searchParams.get("category"),home=url.searchParams.get("home")==="1";
  let sql="SELECT id,name,slug,short_description,description,price,billing_type,billing_interval,billing_interval_count,delivery_type,is_featured,show_homepage,category_id FROM shop_products WHERE status='published'";
  const values=[];
  if(category){sql+=" AND category_id=?";values.push(category);}
  if(home)sql+=" AND (show_homepage=1 OR is_featured=1)";
  sql+=" ORDER BY is_featured DESC, created_at DESC";
  const {results}=await env.DB.prepare(sql).bind(...values).all();
  return json({products:results||[]});
 }catch(error){return json({error:"Unable to load products."},500);}
}
