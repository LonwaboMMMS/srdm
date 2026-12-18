const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"public, max-age=60"}});
export async function onRequest({request,env}){
 if(request.method!=="GET")return json({error:"Method not allowed."},405);
 if(!env.DB)return json({error:"Shop database is not connected."},503);
 try{
  const url=new URL(request.url),slug=url.searchParams.get("slug");
  if(slug){const product=await env.DB.prepare("SELECT p.id,p.name,p.slug,p.short_description,p.description,p.price,p.billing_type,p.billing_interval,p.billing_interval_count,p.trial_days,p.delivery_type,p.status,p.is_featured,p.show_homepage,p.category_id,c.slug AS category_slug FROM shop_products p LEFT JOIN shop_categories c ON c.id=p.category_id WHERE p.slug=? AND p.status='published'").bind(slug).first();return product?json({product}):json({error:"Product not found."},404);}
  const category=url.searchParams.get("category"),home=url.searchParams.get("home")==="1";
  let sql="SELECT p.id,p.name,p.slug,p.short_description,p.description,p.price,p.billing_type,p.billing_interval,p.billing_interval_count,p.delivery_type,p.is_featured,p.show_homepage,p.category_id,c.slug AS category_slug FROM shop_products p LEFT JOIN shop_categories c ON c.id=p.category_id WHERE p.status='published'";
  const values=[];if(category){sql+=" AND c.slug=?";values.push(category);}if(home)sql+=" AND (p.show_homepage=1 OR p.is_featured=1)";
  sql+=" ORDER BY p.is_featured DESC,p.created_at DESC";const {results}=await env.DB.prepare(sql).bind(...values).all();return json({products:results||[]});
 }catch(error){return json({error:"Unable to load products."},500);}
}