const SESSION_COOKIE="__Host-srdm_session";
const STATE_COOKIE="__Host-srdm_state";
const VERIFIER_COOKIE="__Host-srdm_verifier";
const SESSION_SECONDS=60*60*24*30;
const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff",...headers}});
const b64u=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
const unb64u=value=>Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((value.length+3)%4)),c=>c.charCodeAt(0));
const random=n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return a;};
const digest=async value=>{const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("");};
const cookie=(name,value,maxAge)=>`${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
function readCookie(request,name){for(const part of (request.headers.get("Cookie")||"").split(";")){const i=part.indexOf("=");if(i>0&&part.slice(0,i).trim()===name)return part.slice(i+1).trim();}return null;}
function safeNext(value){return typeof value==="string"&&value.startsWith("/")&&!value.startsWith("//")&&!value.startsWith("/auth/")?value:"/account/";}
function identity(env){return (env.IDENTITY_ISSUER||"https://identity.reverbdailymedia.co.za").replace(/\/$/,"");}
export async function onRequest({request,env,params}){
 if(!env.DB)return json({error:"Shared Reverb Identity database is not bound as DB."},503);
 const action=String(params.action||"").toLowerCase();
 if(action==="start"&&request.method==="GET"){
  const url=new URL(request.url);const next=safeNext(url.searchParams.get("next"));const mode=url.searchParams.get("mode")==="register"?"register":"login";
  const state=b64u(random(32));const nonce=b64u(random(32));const verifier=b64u(random(32));const challenge=b64u(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(verifier)));
  const expires=new Date(Date.now()+5*60*1000).toISOString();
  await env.DB.prepare("INSERT INTO shop_oauth_states(state_hash,nonce,code_verifier,next_path,expires_at) VALUES(?,?,?,?,?)").bind(await digest(state),nonce,verifier,next,expires).run();
  const callback=new URL("/auth/callback",url.origin).toString();
  const authorize=new URL(identity(env)+"/authorize");authorize.searchParams.set("client_id","shop-rdm");authorize.searchParams.set("redirect_uri",callback);authorize.searchParams.set("response_type","code");authorize.searchParams.set("scope","openid profile email");authorize.searchParams.set("state",state);authorize.searchParams.set("nonce",nonce);authorize.searchParams.set("code_challenge",challenge);authorize.searchParams.set("code_challenge_method","S256");
  const returnTo=authorize.pathname+authorize.search;
  const destination=new URL(identity(env)+(mode==="register"?"/register":"/login"));destination.searchParams.set("return_to",returnTo);
  const headers=new Headers({"location":destination.toString(),"cache-control":"no-store"});headers.append("set-cookie",cookie(STATE_COOKIE,state,300));headers.append("set-cookie",cookie(VERIFIER_COOKIE,verifier,300));return new Response(null,{status:302,headers});
 }
 if(action==="me"&&request.method==="GET"){
  const token=readCookie(request,SESSION_COOKIE);if(!token)return json({customer:null});
  const row=await env.DB.prepare("SELECT s.id AS session_id,s.expires_at,u.id,u.email,u.email_verified_at,u.status,p.display_name,sp.phone FROM shop_sessions s JOIN users u ON u.id=s.user_id LEFT JOIN user_profiles p ON p.user_id=u.id LEFT JOIN shop_customer_profiles sp ON sp.user_id=u.id WHERE s.token_hash=?").bind(await digest(token)).first();
  if(!row||row.status!=="active"||!row.email_verified_at||Date.parse(row.expires_at)<=Date.now()){await env.DB.prepare("DELETE FROM shop_sessions WHERE token_hash=?").bind(await digest(token)).run();return json({customer:null});}
  await env.DB.prepare("UPDATE shop_sessions SET last_seen_at=? WHERE id=?").bind(new Date().toISOString(),row.session_id).run();
  return json({customer:{id:row.id,email:row.email,full_name:row.display_name||"",phone:row.phone||"",email_verified:true}});
 }
 if(action==="profile"&&request.method==="PUT"){
  const origin=request.headers.get("Origin");if(origin&&origin!==new URL(request.url).origin)return json({error:"Request origin could not be verified."},403);
  const token=readCookie(request,SESSION_COOKIE);if(!token)return json({error:"Please sign in to continue."},401);
  const user=await env.DB.prepare("SELECT u.id FROM shop_sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>? AND u.status='active' AND u.email_verified_at IS NOT NULL").bind(await digest(token),new Date().toISOString()).first();
  if(!user)return json({error:"Please sign in to continue."},401);
  const body=await request.json();const name=String(body.full_name||"").trim();const phone=String(body.phone||"").trim();
  if(name.length<2||name.length>100||phone.length>30)return json({error:"Check your name and phone number."},400);
  const now=new Date().toISOString();
  await env.DB.batch([
   env.DB.prepare("INSERT INTO user_profiles(user_id,display_name,created_at,updated_at) VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET display_name=excluded.display_name,updated_at=excluded.updated_at").bind(user.id,name,now,now),
   env.DB.prepare("UPDATE shop_customer_profiles SET phone=?,updated_at=? WHERE user_id=?").bind(phone,now,user.id)
  ]);
  const account=await env.DB.prepare("SELECT u.id,u.email,p.display_name,sp.phone FROM users u LEFT JOIN user_profiles p ON p.user_id=u.id LEFT JOIN shop_customer_profiles sp ON sp.user_id=u.id WHERE u.id=?").bind(user.id).first();
  return json({customer:{id:account.id,email:account.email,full_name:account.display_name||"",phone:account.phone||""}});
 }
 if(action==="logout"&&request.method==="POST"){
  const token=readCookie(request,SESSION_COOKIE);if(token)await env.DB.prepare("DELETE FROM shop_sessions WHERE token_hash=?").bind(await digest(token)).run();
  return json({success:true},200,{"set-cookie":cookie(SESSION_COOKIE,"",0)});
 }
 return json({error:"Endpoint not found."},404);
}
