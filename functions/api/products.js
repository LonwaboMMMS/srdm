const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const present=p=>({...p,image_url:p.image_url?"/api/media/"+encodeURIComponent(p.id)+"/image":""});
const fields="p.id,p.name,p.slug,p.short_description,p.description,p.price,p.billing_type,p.billing_interval,p.billing_interval_count,p.trial_days,p.delivery_type,p.status,p.is_featured,p.show_homepage,p.category_id,p.image_url,c.slug AS category_slug";
export async function onRequest({request,env}){
 if(request.method!=="GET")return json({error:"Method not allowed."},405);
 if(!env.DB)return json({error:"Shop database is not connected."},503);
 try{
  const url=new URL(request.url),id=url.searchParams.get("id"),slug=url.searchParams.get("slug");
  if(id||slug){const key=id?"p.id":"p.slug",value=id||slug;const product=await env.DB.prepare("SELECT "+fields+" FROM shop_products p LEFT JOIN shop_categories c ON c.id=p.category_id WHERE "+key+"=? AND p.status='published'").bind(value).first();return product?json({product:present(product)}):json({error:"Product not found."},404);}
  const category=url.searchParams.get("category"),home=url.searchParams.get("home")==="1";
  let sql="SELECT "+fields+" FROM shop_products p LEFT JOIN shop_categories c ON c.id=p.category_id WHERE p.status='published'";
  const values=[];if(category){sql+=" AND c.slug=?";values.push(category);}if(home)sql+=" AND (p.show_homepage=1 OR p.is_featured=1)";
  sql+=" ORDER BY p.is_featured DESC,p.created_at DESC";const {results}=await env.DB.prepare(sql).bind(...values).all();return json({products:(results||[]).map(present)});
 }catch(error){
  // Keep listings available if the product-image migration has not yet been applied.
  if(/no such column:\s*(?:p\.)?image_url/i.test(String(error?.message||error))){
   try{
    const legacyFields=fields.replace("p.image_url","'' AS image_url");
    const url=new URL(request.url),id=url.searchParams.get("id"),slug=url.searchParams.get("slug");
    if(id||slug){
     const key=id?"p.id":"p.slug",value=id||slug;
     const product=await env.DB.prepare("SELECT "+legacyFields+" FROM shop_products p LEFT JOIN shop_categories c ON c.id=p.category_id WHERE "+key+"=? AND p.status='published'").bind(value).first();
     return product?json({product:present(product),warning:"Product images are not enabled until the database image migration is applied."}):json({error:"Product not found."},404);
    }
    const category=url.searchParams.get("category"),home=url.searchParams.get("home")==="1";
    let sql="SELECT "+legacyFields+" FROM shop_products p LEFT JOIN shop_categories c ON c.id=p.category_id WHERE p.status='published'";
    const values=[];if(category){sql+=" AND c.slug=?";values.push(category);}if(home)sql+=" AND (p.show_homepage=1 OR p.is_featured=1)";
    sql+=" ORDER BY p.is_featured DESC,p.created_at DESC";const {results}=await env.DB.prepare(sql).bind(...values).all();
    return json({products:(results||[]).map(present),warning:"Product images are not enabled until the database image migration is applied."});
   }catch(fallbackError){console.error("[products fallback]",fallbackError);}
  }
  console.error("[products]",error);return json({error:"Unable to load products."},500);
 }
}