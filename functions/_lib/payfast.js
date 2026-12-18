const enc=value=>encodeURIComponent(String(value).trim()).replace(/%20/g,"+").replace(/[!'()*]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase());
export async function pfSignature(fields,passphrase){
 const pairs=Object.entries(fields).filter(([,v])=>v!==""&&v!==null&&v!==undefined).map(([k,v])=>k+"="+enc(v));
 if(passphrase)pairs.push("passphrase="+enc(passphrase));
 const digest=await crypto.subtle.digest("MD5",new TextEncoder().encode(pairs.join("&")));
 return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join("");
}
