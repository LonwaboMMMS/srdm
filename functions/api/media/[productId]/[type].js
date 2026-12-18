const json=(data,status=404)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
export async function onRequestGet({params,env}){
 if(!env.DB||!env.MEDIA)return json({error:"Product media storage is not configured."},503);
 const productId=String(params.productId||""),type=String(params.type||"");
 if(!productId||type!=="image")return json({error:"Media not found."});
 try{
  const product=await env.DB.prepare("SELECT image_url FROM shop_products WHERE id=? AND status='published'").bind(productId).first();
  const key=String(product?.image_url||"").trim();
  if(!key)return json({error:"Product image not found."});
  if(!key.startsWith("products/")||key.includes("..")||key.includes("\\"))return json({error:"Invalid product image key."});
  const object=await env.MEDIA.get(key);
  if(!object)return json({error:"Product image not found in storage."});
  const typeHeader=object.httpMetadata?.contentType||"application/octet-stream";
  if(!["image/jpeg","image/png","image/webp","image/avif","image/gif"].includes(typeHeader))return json({error:"Unsupported image type."},415);
  const headers=new Headers();object.writeHttpMetadata(headers);headers.set("Cache-Control","public, max-age=3600");headers.set("X-Content-Type-Options","nosniff");headers.set("Access-Control-Allow-Origin","*");
  return new Response(object.body,{headers});
 }catch(error){console.error("[api/media product]",error);return json({error:"Unable to retrieve product image."},500);}
}