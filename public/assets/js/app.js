const $=s=>document.querySelector(s);
const money=n=>new Intl.NumberFormat('en-ZA',{style:'currency',currency:'ZAR'}).format(Number(n)||0);
const page=document.body.dataset.page,path=location.pathname;
let cartStorageKey='srdm_cart',cartCustomer=false;
const readCart=()=>{try{return JSON.parse(localStorage.getItem(cartStorageKey)||'[]')}catch{return []}};
const saveCart=c=>{localStorage.setItem(cartStorageKey,JSON.stringify(c));if(cartCustomer)return fetch('/api/cart',{method:'PUT',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({items:c.map(p=>({product_id:p.product_id||p.id,quantity:p.quantity||1}))})}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||'Unable to save your cart.');return d}).catch(error=>{console.error('Cart save:',error);alert(error.message)});return Promise.resolve()};
async function setCartAccount(){
 try{
  const session=await fetch('/api/auth/me',{credentials:'same-origin',cache:'no-store'}).then(r=>r.json());
  if(!session.customer?.email)return;
  cartStorageKey='srdm_cart_'+encodeURIComponent(String(session.customer.email).trim().toLowerCase());cartCustomer=true;
  const local=readCart(),response=await fetch('/api/cart',{credentials:'same-origin',cache:'no-store'}),data=await response.json();
  if(!response.ok)throw new Error(data.error||'Unable to load saved cart.');
  let items=data.items||[];
  if(!items.length&&local.length){const saved=await fetch('/api/cart',{method:'PUT',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({items:local.map(p=>({product_id:p.product_id||p.id,quantity:p.quantity||1}))})});const result=await saved.json();if(saved.ok)items=result.items||[]}
  localStorage.setItem(cartStorageKey,JSON.stringify(items));
 }catch(error){console.error('Cart sync:',error)}
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mediaUrl=value=>{const v=String(value||'').trim();return v?(v.startsWith('products/')?'/media/'+v:v):''};
const image=(url,name)=>mediaUrl(url)?'<img src="'+esc(mediaUrl(url))+'" alt="'+esc(name)+'" loading="lazy">':'<span class="rdm-image-placeholder">R</span>';
async function products(params=''){const r=await fetch('/api/products'+params,{credentials:'same-origin',cache:'no-store'});const d=await r.json();if(!r.ok)throw Error(d.error||'Unable to load products');return d.products||[]}
function card(p){return '<a class="product" href="/product.html?id='+encodeURIComponent(p.id)+'"><div class="product-image">'+image(p.image_url,p.name)+'</div><div class="product-body"><span class="tag">'+(p.billing_type==='subscription'?'SUBSCRIPTION':(p.delivery_type||'digital').replaceAll('_',' ').toUpperCase())+'</span><h3>'+esc(p.name)+'</h3><p class="muted" style="display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden">'+esc(p.short_description||'')+'</p><div class="price">'+money(p.price)+(p.billing_type==='subscription'?'<small> / '+esc(p.billing_interval||'monthly')+'</small>':'')+'</div></div></a>'}
function renderCart(){
 const el=$('#cart-items');if(!el)return;
 const c=readCart();let total=0;
 if(!c.length){el.innerHTML='<div class="cart-empty-state"><div class="cart-empty-icon">▱</div><h2>Your cart is empty</h2><p>Looks like you haven’t added anything yet.</p><a class="button" href="/shop">Explore the shop</a></div>';$('#cart-total').textContent=money(0);$('#cart-count').textContent='0 items';return}
 el.innerHTML=c.map((p,i)=>{const qty=Math.max(1,Number(p.quantity)||1),line=Number(p.price||0)*qty;total+=line;return '<article class="cart-line-item"><div class="cart-line-image">'+image(p.image_url,p.name)+'</div><div class="cart-line-info"><span class="eyebrow">'+(p.billing_type==='subscription'?'RECURRING':'DIGITAL PRODUCT')+'</span><h3>'+esc(p.name)+'</h3><p class="muted">'+(p.billing_type==='subscription'?'Billed '+esc(p.billing_interval||'monthly'):'One-time purchase')+'</p><div class="cart-line-actions"><label>Qty <select data-qty="'+i+'">'+[1,2,3,4,5,6,7,8,9,10].map(n=>'<option value="'+n+'" '+(n===qty?'selected':'')+'>'+n+'</option>').join('')+'</select></label><button class="cart-remove" data-remove="'+i+'">Remove</button></div></div><strong class="cart-line-total">'+money(line)+'</strong></article>'}).join('');
 $('#cart-total').textContent=money(total);$('#cart-count').textContent=c.length+' '+(c.length===1?'item':'items');
 el.querySelectorAll('[data-remove]').forEach(b=>b.addEventListener('click',async()=>{const x=readCart();x.splice(Number(b.dataset.remove),1);await saveCart(x);renderCart()}));
 el.querySelectorAll('[data-qty]').forEach(s=>s.addEventListener('change',async()=>{const x=readCart(),i=Number(s.dataset.qty);x[i].quantity=Number(s.value);await saveCart(x);renderCart()}));
}
async function init(){
 await setCartAccount();
 if(['home','shop','category'].includes(page)){const el=$('#products');if(el){try{const category=page==='category'?decodeURIComponent(path.split('/').filter(Boolean).pop()||''):'';const items=await products(category?'?category='+encodeURIComponent(category):page==='home'?'?home=1':'');el.innerHTML=items.length?items.map(card).join(''):'<div class="empty">No published products are available yet.</div>'}catch(e){el.innerHTML='<div class="empty">'+esc(e.message)+'</div>'}}}
 if(page==='cart')renderCart();
 if(page==='checkout'){const total=$('#checkout-total');if(total)total.textContent=money(readCart().reduce((s,p)=>s+Number(p.price||0)*Math.max(1,Number(p.quantity)||1),0));const summary=$('#checkout-items');if(summary){const c=readCart();summary.innerHTML=c.length?c.map(p=>'<div class="checkout-item"><span>'+esc(p.name)+' <small>× '+Math.max(1,Number(p.quantity)||1)+'</small></span><strong>'+money(Number(p.price||0)*Math.max(1,Number(p.quantity)||1))+'</strong></div>').join(''):'<p class="muted">Your cart is empty.</p>'}}
}
init();