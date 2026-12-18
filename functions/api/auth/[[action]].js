const SESSION_COOKIE = "__Host-srdm_session";
const SESSION_SECONDS = 60 * 60 * 24 * 30;
const ITERATIONS = 100000;
const json = (data, status=200, headers={}) => new Response(JSON.stringify(data), {status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store",...headers}});
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const unb64 = value => Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((value.length+3)%4)),c=>c.charCodeAt(0));
const random = size => {const bytes=new Uint8Array(size);crypto.getRandomValues(bytes);return bytes;};
const digest = async value => b64(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value)));
async function passwordHash(password,salt){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveBits"]);const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:unb64(salt),iterations:ITERATIONS,hash:"SHA-256"},key,256);return b64(bits);}
const cookie = (token,maxAge=SESSION_SECONDS) => `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
function getCookie(request,name){const raw=request.headers.get("Cookie")||"";for(const part of raw.split(";")){const i=part.indexOf("=");if(i>0&&part.slice(0,i).trim()===name)return part.slice(i+1).trim();}return null;}
function safeMutation(request){const origin=request.headers.get("Origin");if(origin&&origin!==new URL(request.url).origin)return false;return request.headers.get("Sec-Fetch-Site")!=="cross-site";}
function normaliseEmail(value){return String(value||"").trim().toLowerCase();}
function validEmail(value){return value.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);}
async function rateLimit(request,env,email,limit=8){const ip=request.headers.get("CF-Connecting-IP")||"unknown";const key=await digest(ip+"|"+email);const now=Math.floor(Date.now()/1000);const row=await env.DB.prepare("SELECT attempts, window_started_at FROM auth_rate_limits WHERE rate_key=?").bind(key).first();if(row&&now-row.window_started_at<900&&row.attempts>=limit)return false;if(!row||now-row.window_started_at>=900)await env.DB.prepare("INSERT INTO auth_rate_limits(rate_key,attempts,window_started_at) VALUES(?,1,?) ON CONFLICT(rate_key) DO UPDATE SET attempts=1,window_started_at=excluded.window_started_at").bind(key,now).run();else await env.DB.prepare("UPDATE auth_rate_limits SET attempts=attempts+1 WHERE rate_key=?").bind(key).run();return true;}
async function createSession(env,customerId){const token=b64(random(32));const tokenHash=await digest(token);const now=new Date();const expires=new Date(now.getTime()+SESSION_SECONDS*1000).toISOString();await env.DB.prepare("INSERT INTO customer_sessions(id,customer_id,token_hash,expires_at,created_at,last_seen_at) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),customerId,tokenHash,expires,now.toISOString(),now.toISOString()).run();return token;}
async function currentCustomer(request,env){const token=getCookie(request,SESSION_COOKIE);if(!token)return null;const tokenHash=await digest(token);const row=await env.DB.prepare("SELECT c.id,c.email,c.full_name,c.phone,c.avatar_url,c.status,c.created_at,s.id AS session_id,s.expires_at FROM customer_sessions s JOIN customers c ON c.id=s.customer_id WHERE s.token_hash=?").bind(tokenHash).first();if(!row)return null;if(row.status!=="active"||Date.parse(row.expires_at)<=Date.now()){await env.DB.prepare("DELETE FROM customer_sessions WHERE token_hash=?").bind(tokenHash).run();return null;}await env.DB.prepare("UPDATE customer_sessions SET last_seen_at=? WHERE id=?").bind(new Date().toISOString(),row.session_id).run();return row;}
const publicCustomer = c => ({id:c.id,email:c.email,full_name:c.full_name,phone:c.phone||"",avatar_url:c.avatar_url||null,created_at:c.created_at});
export async function onRequest({request,env,params}){
 if(!env.DB)return json({error:"Customer account database is not connected. Add the D1 binding named DB and apply the customer migration."},503);
 const action=String(params.action||"").toLowerCase();
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers:{"Allow":"GET, POST, PUT, OPTIONS"}});
 if(["register","login","logout","profile","password","avatar"].includes(action)&&!safeMutation(request))return json({error:"Request origin could not be verified."},403);
 try{
  if(action==="me"&&request.method==="GET"){const customer=await currentCustomer(request,env);return json({customer:customer?publicCustomer(customer):null});}
  if(action==="register"&&request.method==="POST"){
   const body=await request.json();const fullName=String(body.full_name||"").trim();const email=normaliseEmail(body.email);const phone=String(body.phone||"").trim();const password=String(body.password||"");
   if(fullName.length<2||fullName.length>100)return json({error:"Enter your full name."},400);
   if(!validEmail(email))return json({error:"Enter a valid email address."},400);
   if(phone.length>30)return json({error:"Phone number is too long."},400);
   if(password.length<8||password.length>128)return json({error:"Password must be between 8 and 128 characters."},400);
   if(!await rateLimit(request,env,email))return json({error:"Too many attempts. Please wait 15 minutes and try again."},429);
   const salt=b64(random(16));const hash=await passwordHash(password,salt);const id=crypto.randomUUID();const now=new Date().toISOString();
   try{await env.DB.prepare("INSERT INTO customers(id,email,password_hash,password_salt,full_name,phone,status,created_at,updated_at) VALUES(?,?,?,?,?,?,'active',?,?)").bind(id,email,hash,salt,fullName,phone,now,now).run();}
   catch(error){if(String(error.message||"").includes("UNIQUE"))return json({error:"An account with this email already exists. Sign in instead."},409);throw error;}
   const token=await createSession(env,id);return json({customer:{id,email,full_name:fullName,phone,avatar_url:null,created_at:now}},201,{"Set-Cookie":cookie(token)});
  }
  if(action==="login"&&request.method==="POST"){
   const body=await request.json();const email=normaliseEmail(body.email);const password=String(body.password||"");
   if(!validEmail(email)||!password)return json({error:"Enter your email and password."},400);
   if(!await rateLimit(request,env,email))return json({error:"Too many sign-in attempts. Please wait 15 minutes and try again."},429);
   const customer=await env.DB.prepare("SELECT id,email,password_hash,password_salt,full_name,phone,avatar_url,status,created_at FROM customers WHERE email=?").bind(email).first();
   if(!customer||customer.status!=="active")return json({error:"Email or password is incorrect."},401);
   const hash=await passwordHash(password,customer.password_salt);if(hash!==customer.password_hash)return json({error:"Email or password is incorrect."},401);
   const token=await createSession(env,customer.id);return json({customer:publicCustomer(customer)},200,{"Set-Cookie":cookie(token)});
  }
  if(action==="logout"&&request.method==="POST"){
   const token=getCookie(request,SESSION_COOKIE);if(token)await env.DB.prepare("DELETE FROM customer_sessions WHERE token_hash=?").bind(await digest(token)).run();
   return json({success:true},200,{"Set-Cookie":cookie("",0)});
  }
  const customer=await currentCustomer(request,env);if(!customer)return json({error:"Please sign in to continue."},401);
  if(action==="avatar"&&(request.method==="POST"||request.method==="DELETE")){
   if(request.method==="DELETE"){
    if(customer.avatar_url&&String(customer.avatar_url).startsWith("/media/avatars/")){const oldKey=String(customer.avatar_url).slice("/media/".length);try{await env.MEDIA?.delete(oldKey)}catch(error){console.warn("Previous avatar cleanup failed:",error)}}
    await env.DB.prepare("UPDATE customers SET avatar_url=NULL,updated_at=? WHERE id=?").bind(new Date().toISOString(),customer.id).run();
    return json({success:true,avatar_url:null});
   }
   if(!env.MEDIA)return json({error:"Profile photo storage is not connected. Check the Pages R2 binding named MEDIA."},503);
   const types={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/avif":"avif"};
   if(request.headers.get("Content-Type")?.includes("application/json")){
    const body=await request.json();
    if(body.mode!=="discard")return json({error:"Unsupported profile photo operation."},400);
    const key=String(body.stage_key||"");
    if(!key.startsWith("avatars/"+customer.id+"/"))return json({error:"Invalid temporary photo reference."},400);
    await env.MEDIA.delete(key);return json({success:true});
   }
   const form=await request.formData();const file=form.get("photo");const mode=String(form.get("mode")||"final");
   if(!(file instanceof File)||!file.size)return json({error:"Choose an image first."},400);
   if(!types[file.type])return json({error:"Use a JPG, PNG, WebP or AVIF image."},415);
   if(mode==="stage"){
    if(file.size>12*1024*1024)return json({error:"Choose an image smaller than 12 MB."},413);
    const key="avatars/"+customer.id+"/"+crypto.randomUUID()+"."+types[file.type];
    await env.MEDIA.put(key,await file.arrayBuffer(),{httpMetadata:{contentType:file.type,cacheControl:"private, max-age=300"}});
    return json({success:true,stage_key:key});
   }
   if(mode!=="final")return json({error:"Unsupported profile photo operation."},400);
   if(file.size>1*1024*1024)return json({error:"Your cropped profile photo must be 1 MB or smaller."},413);
   const key=String(form.get("stage_key")||"");
   if(!key.startsWith("avatars/"+customer.id+"/")||key.split("/").length!==3)return json({error:"Your temporary photo has expired. Please choose it again."},400);
   const previous=customer.avatar_url&&String(customer.avatar_url).startsWith("/media/avatars/")?String(customer.avatar_url).slice("/media/".length):null;
   await env.MEDIA.put(key,await file.arrayBuffer(),{httpMetadata:{contentType:"image/jpeg",cacheControl:"public, max-age=31536000, immutable"}});
   const avatarUrl="/media/"+key;
   await env.DB.prepare("UPDATE customers SET avatar_url=?,updated_at=? WHERE id=?").bind(avatarUrl,new Date().toISOString(),customer.id).run();
   if(previous&&previous!==key){try{await env.MEDIA.delete(previous)}catch(error){console.warn("Previous avatar cleanup failed:",error)}}
   return json({success:true,avatar_url:avatarUrl});
  }
  if(action==="profile"&&request.method==="PUT"){
   const body=await request.json();const fullName=String(body.full_name||"").trim();const phone=String(body.phone||"").trim();
   if(fullName.length<2||fullName.length>100)return json({error:"Name must be between 2 and 100 characters."},400);
   if(phone.length>30)return json({error:"Phone number is too long."},400);
   const now=new Date().toISOString();await env.DB.prepare("UPDATE customers SET full_name=?,phone=?,updated_at=? WHERE id=?").bind(fullName,phone,now,customer.id).run();
   return json({customer:{...publicCustomer(customer),full_name:fullName,phone}});
  }
  if(action==="password"&&request.method==="POST"){
   const body=await request.json();const current=String(body.current_password||"");const next=String(body.new_password||"");
   const row=await env.DB.prepare("SELECT password_hash,password_salt FROM customers WHERE id=?").bind(customer.id).first();
   if(!current||await passwordHash(current,row.password_salt)!==row.password_hash)return json({error:"Your current password is incorrect."},401);
   if(next.length<10||next.length>128)return json({error:"New password must be between 10 and 128 characters."},400);
   const salt=b64(random(16));const hash=await passwordHash(next,salt);await env.DB.prepare("UPDATE customers SET password_hash=?,password_salt=?,updated_at=? WHERE id=?").bind(hash,salt,new Date().toISOString(),customer.id).run();
   await env.DB.prepare("DELETE FROM customer_sessions WHERE customer_id=?").bind(customer.id).run();const token=await createSession(env,customer.id);
   return json({success:true,message:"Password updated. Other sessions have been signed out."},200,{"Set-Cookie":cookie(token)});
  }
  return json({error:"Endpoint not found."},404);
 }catch(error){console.error("Customer auth error:",error);return json({error:"Something went wrong. Please try again."},500);}
}
