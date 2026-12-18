const TYPES=["image/jpeg","image/png","image/webp","image/avif","image/gif"];
export async function onRequest({request,env,params}){
 if(request.method!=="GET"&&request.method!=="HEAD")return new Response("Method not allowed.",{status:405,headers:{Allow:"GET, HEAD"}});
 if(!env.MEDIA)return new Response("Media storage is not connected.",{status:503});
 // Derive the full object key from the URL so nested keys such as
 // /media/products/example.jpg work regardless of catch-all param shape.
 const pathname=new URL(request.url).pathname;
 let key=pathname.startsWith("/media/")?pathname.slice("/media/".length):String(params.key||"");
 try{key=decodeURIComponent(key)}catch{return new Response("Not found.",{status:404})}
 key=key.replace(/^\/+ /,"").replace(/^\/+/, "");
 if(!key||key.includes("..")||key.includes("\\")||key.startsWith("/"))return new Response("Not found.",{status:404});
 try{
  const object=await env.MEDIA.get(key);
  if(!object)return new Response("Image not found in R2.",{status:404});
  const type=object.httpMetadata?.contentType||"application/octet-stream";
  if(!TYPES.includes(type))return new Response("Unsupported media type.",{status:415});
  const headers=new Headers();object.writeHttpMetadata(headers);headers.set("ETag",object.httpEtag);headers.set("Cache-Control","public, max-age=31536000, immutable");headers.set("X-Content-Type-Options","nosniff");
  return new Response(request.method==="HEAD"?null:object.body,{headers});
 }catch(error){console.error("R2 media retrieval failed:",error);return new Response("Unable to retrieve image from R2.",{status:500})}
}