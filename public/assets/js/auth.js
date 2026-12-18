(()=>{
const $=s=>document.querySelector(s);
const api=async(path,options={})=>{const response=await fetch(path,{credentials:'same-origin',...options,headers:{...(options.body?{'Content-Type':'application/json'}:{}),...(options.headers||{})}});let data={};try{data=await response.json()}catch{}if(!response.ok){const error=new Error(data.error||'Request failed.');error.status=response.status;throw error}return data};
const message=(el,text,error=false)=>{if(!el)return;el.textContent=text;el.hidden=!text;el.classList.toggle('notice-error',error)};
const nextPath=()=>{const n=new URLSearchParams(location.search).get('next');return n&&n.startsWith('/')&&!n.startsWith('//')?n:'/account/'};
const page=document.body.dataset.page;
const authPage=page==='login'||page==='register';
const accountArea=location.pathname.startsWith('/account/');
const showCustomer=c=>{const name=$('#account-name');if(name)name.textContent=c.full_name;const email=$('#account-email');if(email)email.textContent=c.email;const adminSection=$('#admin-access-section');if(adminSection)adminSection.hidden=String(c.email||'').trim().toLowerCase()!=='lonwabommms@gmail.com'};
async function init(){
 let session;
 try{session=await api('/api/auth/me')}catch(error){if(accountArea)message($('#account-page-message'),error.message,true);return}
 if(authPage){if(session.customer)location.replace(nextPath());return}
 if(!accountArea)return;
 if(!session.customer){location.replace('/login/?next='+encodeURIComponent(location.pathname+location.search));return}
 showCustomer(session.customer);
 const logout=$('[data-logout]');if(logout)logout.addEventListener('click',async()=>{logout.disabled=true;try{await api('/api/auth/logout',{method:'POST',body:'{}'});location.replace('/login/')}catch(e){logout.disabled=false;message($('#account-page-message'),e.message,true)}});
 const profile=$('#profile-form');if(profile){profile.elements.full_name.value=session.customer.full_name||'';profile.elements.email.value=session.customer.email||'';profile.elements.phone.value=session.customer.phone||'';profile.addEventListener('submit',async e=>{e.preventDefault();const button=profile.querySelector('button[type=submit]');button.disabled=true;message($('#profile-message'),'Saving…');try{const result=await api('/api/auth/profile',{method:'PUT',body:JSON.stringify({full_name:profile.elements.full_name.value,phone:profile.elements.phone.value})});showCustomer(result.customer);message($('#profile-message'),'Your profile has been updated.')}catch(err){message($('#profile-message'),err.message,true)}finally{button.disabled=false}})}
 const password=$('#password-form');if(password)password.addEventListener('submit',async e=>{e.preventDefault();const button=password.querySelector('button[type=submit]');button.disabled=true;message($('#password-message'),'Updating password…');try{const result=await api('/api/auth/password',{method:'POST',body:JSON.stringify({current_password:password.elements.current_password.value,new_password:password.elements.new_password.value})});password.reset();message($('#password-message'),result.message||'Password updated.')}catch(err){message($('#password-message'),err.message,true)}finally{button.disabled=false}});
}
const form=$('#login-form');if(form)form.addEventListener('submit',async e=>{e.preventDefault();const button=form.querySelector('button[type=submit]');button.disabled=true;message($('#form-message'),'Signing in…');try{await api('/api/auth/login',{method:'POST',body:JSON.stringify({email:form.elements.email.value,password:form.elements.password.value})});location.replace(nextPath())}catch(err){message($('#form-message'),err.message,true);button.disabled=false}});
const register=$('#register-form');if(register)register.addEventListener('submit',async e=>{e.preventDefault();const button=register.querySelector('button[type=submit]');button.disabled=true;message($('#form-message'),'Creating your account…');try{await api('/api/auth/register',{method:'POST',body:JSON.stringify({full_name:register.elements.full_name.value,email:register.elements.email.value,phone:register.elements.phone.value,password:register.elements.password.value})});location.replace(nextPath())}catch(err){message($('#form-message'),err.message,true);button.disabled=false}});
init();
})();