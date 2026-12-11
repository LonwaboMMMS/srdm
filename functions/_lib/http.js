export const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...headers}});
export const fail=(message,status=400)=>json({error:message},status);
export const readJson=async r=>{try{return await r.json()}catch{return null}};
export const id=()=>crypto.randomUUID();
export const slugify=s=>String(s||'').normalize('NFKD').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');