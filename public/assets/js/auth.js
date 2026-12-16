(()=>{
const $=s=>document.querySelector(s);
const api=async(path,options={})=>{const r=await fetch(path,{credentials:"same-origin",...options,headers:{...(options.body?{"Content-Type":"application/json"}:{}),...(options.headers||{})}});let d={};try{d=await r.json()}catch{}if(!r.ok)throw new Error(d.error||"Request failed.");return d};
const message=(el,text,error=false)=>{if(!el)return;el.textContent=text;el.hidden=!text;el.classList.toggle("notice-error",error)};
const page=document.body.dataset.page;
const authPage=page==="login"||page==="register";
const accountArea=location.pathname.startsWith("/account/");
const nextPath=()=>{const n=new URLSearchParams(location.search).get("next");return n&&n.startsWith("/")&&!n.startsWith("//")?n:"/account/"};
const start=(mode)=>{const url=new URL("/api/auth/start",location.origin);url.searchParams.set("mode",mode);url.searchParams.set("next",nextPath());location.assign(url.toString())};
const showCustomer=c=>{const name=$("#account-name");if(name)name.textContent=c.full_name||"Customer";const email=$("#account-email");if(email)email.textContent=c.email||""};
async function init(){
 if(authPage){
  try{const s=await api("/api/auth/me");if(s.customer)location.replace(nextPath())}catch{}
  const form=$("#login-form");if(form)form.addEventListener("submit",e=>{e.preventDefault();const b=form.querySelector("button");b.disabled=true;message($("#form-message"),"Redirecting to Reverb Identity…");start("login")});
  const register=$("#register-form");if(register)register.addEventListener("submit",e=>{e.preventDefault();const b=register.querySelector("button");b.disabled=true;message($("#form-message"),"Redirecting to secure account registration…");start("register")});
  return;
 }
 if(!accountArea)return;
 let session;try{session=await api("/api/auth/me")}catch(error){message($("#account-page-message"),error.message,true);return}
 if(!session.customer){location.replace("/login/?next="+encodeURIComponent(location.pathname+location.search));return}
 showCustomer(session.customer);
 const logout=$("[data-logout]");if(logout)logout.addEventListener("click",async()=>{logout.disabled=true;try{await api("/api/auth/logout",{method:"POST",body:"{}"});location.replace("/login/")}catch(e){logout.disabled=false;message($("#account-page-message"),e.message,true)}});
 const profile=$("#profile-form");if(profile){profile.elements.full_name.value=session.customer.full_name||"";profile.elements.email.value=session.customer.email||"";profile.elements.phone.value=session.customer.phone||"";profile.addEventListener("submit",async e=>{e.preventDefault();const b=profile.querySelector("button[type=submit]");b.disabled=true;message($("#profile-message"),"Saving…");try{const d=await api("/api/auth/profile",{method:"PUT",body:JSON.stringify({full_name:profile.elements.full_name.value,phone:profile.elements.phone.value})});showCustomer(d.customer);message($("#profile-message"),"Your profile has been updated.")}catch(err){message($("#profile-message"),err.message,true)}finally{b.disabled=false}})}
 const password=$("#password-form");if(password){password.replaceWith(Object.assign(document.createElement("p"),{className:"muted",textContent:"Your password is managed securely by Reverb Identity. Password management will be available through your central Reverb account."}))}
}
init();
})();