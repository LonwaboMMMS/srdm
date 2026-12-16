const SESSION_COOKIE="__Host-srdm_session";
const STATE_COOKIE="__Host-srdm_state";
const VERIFIER_COOKIE="__Host-srdm_verifier";
const SESSION_SECONDS=60*60*24*30;
const b64u=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
const unb64u=value=>Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((value.length+3)%4)),c=>c.charCodeAt(0));
const digest=async value=>{const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("");};
function readCookie(request,name){for(const part of (request.headers.get("Cookie")||"").split(";")){const i=part.indexOf("=");if(i>0&&part.slice(0,i).trim()===name)return part.slice(i+1).trim();}return null;}
const expire=name=>`${name}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
const identity=env=>(env.IDENTITY_ISSUER||"https://identity.reverbdailymedia.co.za").replace(/\/$/,"");
const fail=(message)=>{const headers=new Headers({"content-type":"text/plain; charset=utf-8","cache-control":"no-store"});headers.append("set-cookie",expire(STATE_COOKIE));headers.append("set-cookie",expire(VERIFIER_COOKIE));return new Response(message,{status:400,headers});};
async function verifyIdToken(token,env,nonce){
 const parts=String(token||"").split(".");if(parts.length!==3)throw new Error("Invalid identity token.");
 const header=JSON.parse(new TextDecoder().decode(unb64u(parts[0])));const claims=JSON.parse(new TextDecoder().decode(unb64u(parts[1])));
 if(header.alg!=="ES256"||!header.kid)throw new Error("Unsupported identity token signature.");
 const issuer=identity(env);const response=await fetch(issuer+"/jwks.json",{headers:{"accept":"application/json"}});
 if(!response.ok)throw new Error("Unable to retrieve identity signing keys.");
 const jwks=await response.json();const jwk=(jwks.keys||[]).find(k=>k.kid===header.kid&&k.kty==="EC"&&k.crv==="P-256");
 if(!jwk)throw new Error("Identity signing key not found.");
 const key=await crypto.subtle.importKey("jwk",jwk,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
 const valid=await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},key,unb64u(parts[2]),new TextEncoder().encode(parts[0]+"."+parts[1]));
 if(!valid)throw new Error("Identity token signature is invalid.");
 const now=Math.floor(Date.now()/1000);
 if(claims.iss!==issuer||claims.aud!=="shop-rdm"||!claims.sub||!claims.email||claims.email_verified!==true||!Number.isFinite(claims.exp)||claims.exp<=now||!Number.isFinite(claims.iat)||claims.iat>now+60||claims.nonce!==nonce)throw new Error("Identity token claims are invalid.");
 return claims;
}
export async function onRequest({request,env}){
 if(request.method!=="GET")return fail("Invalid callback request.");
 if(!env.DB)return new Response("Shared database is not connected.",{status:503});
 const url=new URL(request.url);const state=url.searchParams.get("state");const code=url.searchParams.get("code");
 if(url.searchParams.has("error"))return fail("Sign-in was cancelled or could not be completed. Please try again.");
 const stateCookie=readCookie(request,STATE_COOKIE);const verifier=readCookie(request,VERIFIER_COOKIE);
 if(!state||!code||!stateCookie||state!==stateCookie||!verifier)return fail("Your sign-in session expired. Please start again.");
 const stateHash=await digest(state);
 const stored=await env.DB.prepare("SELECT nonce,code_verifier,next_path,expires_at FROM shop_oauth_states WHERE state_hash=?").bind(stateHash).first();
 if(!stored||stored.expires_at<=new Date().toISOString()||stored.code_verifier!==verifier)return fail("Your sign-in session expired. Please start again.");
 await env.DB.prepare("DELETE FROM shop_oauth_states WHERE state_hash=?").bind(stateHash).run();
 const issuer=identity(env);const redirectUri=new URL("/auth/callback",url.origin).toString();
 const form=new URLSearchParams({grant_type:"authorization_code",client_id:"shop-rdm",code,redirect_uri:redirectUri,code_verifier:verifier});
 const tokenResponse=await fetch(issuer+"/token",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded","accept":"application/json"},body:form});
 if(!tokenResponse.ok)return fail("Reverb Identity could not complete sign-in. Please try again.");
 const tokens=await tokenResponse.json();
 try{
  const claims=await verifyIdToken(tokens.id_token,env,stored.nonce);
  const now=new Date().toISOString();const sessionToken=b64u(crypto.getRandomValues(new Uint8Array(32)));const sessionHash=await digest(sessionToken);const expires=new Date(Date.now()+SESSION_SECONDS*1000).toISOString();
  await env.DB.batch([
   env.DB.prepare("INSERT INTO shop_customer_profiles(user_id,created_at,updated_at) VALUES(?,?,?) ON CONFLICT(user_id) DO NOTHING").bind(claims.sub,now,now),
   env.DB.prepare("INSERT INTO shop_sessions(id,user_id,token_hash,expires_at,created_at,last_seen_at) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),claims.sub,sessionHash,expires,now,now)
  ]);
  const headers=new Headers({"location":stored.next_path||"/account/","cache-control":"no-store","set-cookie":`${SESSION_COOKIE}=${sessionToken}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_SECONDS}`});
  headers.append("set-cookie",expire(STATE_COOKIE));headers.append("set-cookie",expire(VERIFIER_COOKIE));
  return new Response(null,{status:302,headers});
 }catch(error){console.error("Shop OIDC callback:",error?.message||error);return fail("We could not verify your Reverb Identity account. Please try again.");}
}
