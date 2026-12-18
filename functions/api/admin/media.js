import { requireAdmin } from "../../_lib/admin-auth.js";
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const TYPES={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/avif":"avif","image/gif":"gif"};
export async function onRequest({request,env}){
 const auth=await requireAdmin(request,env);if(auth.response)return auth.response;
 if(request.method!=="POST")return json({error:"Method not allowed."},405);
 if(!env.MEDIA)return json({error:"R2 binding MEDIA is missing. Connect the srdm-media bucket in Cloudflare Pages settings."},503);
 try{
  const form=await request.formData();const file=form.get("file");
  if(!file||typeof file.arrayBuffer!=="function")return json({error:"Choose an image to upload."},400);
  if(!TYPES[file.type])return json({error:"Use a JPG, PNG, WebP, AVIF or GIF image."},415);
  if(file.size<1||file.size>10*1024*1024)return json({error:"Image must be smaller than 10 MB."},413);
  const key="products/"+crypto.randomUUID()+"."+TYPES[file.type];
  await env.MEDIA.put(key,await file.arrayBuffer(),{httpMetadata:{contentType:file.type,cacheControl:"public, max-age=31536000, immutable"},customMetadata:{uploadedBy:"shop-rdm-admin"}});
  return json({success:true,key,url:"/media/"+key},201);
 }catch(error){console.error("Product image upload failed:",error);return json({error:"Image upload failed. Please try again."},500)}
}