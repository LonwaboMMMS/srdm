const TYPES=["image/jpeg","image/png","image/webp","image/avif","image/gif"];
export async function onRequest({request,env,params}){
 if(request.method!=="GET")return new Response("Method not allowed.",{status:405,headers:{Allow:"GET"}});
 if(!env.MEDIA)return new Response("Media storage is not connected.",{status:503});
 const key=String(params.key||"").replace(/^\/+/,"");
 if(!key||key.includes("..")||key.includes("\\"))return new Response("Not found.",{status:404});
 const object=await env.MEDIA.get(key);
 if(!object)return new Response("Not found.",{status:404});
 const type=object.httpMetadata?.contentType||"application/octet-stream";
 if(!TYPES.includes(type))return new Response("Unsupported media type.",{status:415});
 const headers=new Headers();object.writeHttpMetadata(headers);headers.set("ETag",object.httpEtag);headers.set("Cache-Control","public, max-age=31536000, immutable");headers.set("X-Content-Type-Options","nosniff");
 return new Response(request.method==="HEAD"?null:object.body,{headers});
}