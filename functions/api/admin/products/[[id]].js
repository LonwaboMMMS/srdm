const ADMIN_EMAIL = "lonwabommms@gmail.com";
const json = (data, status=200) => new Response(JSON.stringify(data), {status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const clean = v => String(v ?? "").trim();
const slugify = v => clean(v).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
const bool = v => v === true || v === "true" || v === "1" || v === 1 || v === "on";
function authorised(request){return (request.headers.get("Cf-Access-Authenticated-User-Email")||"").trim().toLowerCase()===ADMIN_EMAIL;}
function validate(input){
 const p={name:clean(input.name),slug:slugify(input.slug||input.name),short_description:clean(input.short_description),description:clean(input.description),price:Number(input.price),billing_type:clean(input.billing_type)||"once_off",billing_interval:clean(input.billing_interval)||null,billing_interval_count:Math.max(1,Number.parseInt(input.billing_interval_count,10)||1),trial_days:Math.max(0,Number.parseInt(input.trial_days,10)||0),custom_billing_json:clean(input.custom_billing_json)||null,delivery_type:clean(input.delivery_type)||"digital_download",status:clean(input.status)||"draft",is_featured:bool(input.is_featured)?1:0,show_homepage:bool(input.show_homepage)?1:0,category_id:clean(input.category_id)||null};
 if(!p.name||p.name.length>160)throw new Error("Enter a product name (maximum 160 characters).");
 if(!p.slug||p.slug.length>180)throw new Error("Enter a valid product slug.");
 if(!Number.isFinite(p.price)||p.price<0)throw new Error("Enter a valid price.");
 if(!["once_off","subscription","custom"].includes(p.billing_type))throw new Error("Invalid billing type.");
 if(!["draft","published","unavailable"].includes(p.status))throw new Error("Invalid product status.");
 if(p.billing_type==="subscription"&&!p.billing_interval)throw new Error("Choose a subscription interval.");
 if(p.custom_billing_json){try{JSON.parse(p.custom_billing_json)}catch{throw new Error("Custom billing must contain valid JSON.")}}
 return p;
}
export async function onRequest({request,env,params}){
 if(!env.DB)return json({error:"D1 binding DB is missing."},503);
 if(!authorised(request))return json({error:"Admin access required. Protect /api/admin/* with Cloudflare Access and allow lonwabommms@gmail.com."},403);
 try{
  const id=params.id?decodeURIComponent(params.id):null;
  if(request.method==="GET"){
   const {results}=await env.DB.prepare("SELECT p.*, c.name AS category_name FROM shop_products p LEFT JOIN shop_categories c ON c.id=p.category_id ORDER BY p.created_at DESC").all();
   return json({products:results||[]});
  }
  if(request.method==="POST"||request.method==="PUT"){
   if(request.method==="PUT"&&!id)return json({error:"Product ID is required."},400);
   const p=validate(await request.json()),now=new Date().toISOString();
   if(p.category_id){const category=await env.DB.prepare("SELECT id FROM shop_categories WHERE id=?").bind(p.category_id).first();if(!category)return json({error:"Selected category does not exist."},400);}
   if(request.method==="POST"){
    const newId=crypto.randomUUID();
    await env.DB.prepare("INSERT INTO shop_products (id,name,slug,short_description,description,price,billing_type,billing_interval,billing_interval_count,trial_days,custom_billing_json,delivery_type,status,is_featured,show_homepage,category_id,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(newId,p.name,p.slug,p.short_description,p.description,p.price,p.billing_type,p.billing_interval,p.billing_interval_count,p.trial_days,p.custom_billing_json,p.delivery_type,p.status,p.is_featured,p.show_homepage,p.category_id,now,now).run();
    return json({product:{id:newId,...p,created_at:now,updated_at:now}},201);
   }
   const result=await env.DB.prepare("UPDATE shop_products SET name=?,slug=?,short_description=?,description=?,price=?,billing_type=?,billing_interval=?,billing_interval_count=?,trial_days=?,custom_billing_json=?,delivery_type=?,status=?,is_featured=?,show_homepage=?,category_id=?,updated_at=? WHERE id=?").bind(p.name,p.slug,p.short_description,p.description,p.price,p.billing_type,p.billing_interval,p.billing_interval_count,p.trial_days,p.custom_billing_json,p.delivery_type,p.status,p.is_featured,p.show_homepage,p.category_id,now,id).run();
   if(!result.meta?.changes)return json({error:"Product not found."},404);
   return json({product:{id,...p,updated_at:now}});
  }
  if(request.method==="DELETE"){
   if(!id)return json({error:"Product ID is required."},400);
   const result=await env.DB.prepare("DELETE FROM shop_products WHERE id=?").bind(id).run();
   if(!result.meta?.changes)return json({error:"Product not found."},404);
   return json({success:true});
  }
  return json({error:"Method not allowed."},405);
 }catch(error){
  if(error instanceof SyntaxError)return json({error:"Invalid JSON request."},400);
  if(String(error.message||"").includes("UNIQUE constraint failed"))return json({error:"That product slug is already in use."},409);
  return json({error:error.message||"Product request failed."},400);
 }
}
