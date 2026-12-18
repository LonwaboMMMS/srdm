const $=s=>document.querySelector(s);
const money=n=>new Intl.NumberFormat("en-ZA",{style:"currency",currency:"ZAR"}).format(Number(n)||0);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let cartStorageKey="srdm_cart",cartCustomer=false;
const readCart=()=>{try{return JSON.parse(localStorage.getItem(cartStorageKey)||"[]")}catch{return []}};
async function syncCustomerCart(){try{const session=await fetch("/api/auth/me",{credentials:"same-origin",cache:"no-store"}).then(r=>r.json());if(!session.customer?.email)return;cartStorageKey="srdm_cart_"+encodeURIComponent(String(session.customer.email).trim().toLowerCase());cartCustomer=true;const local=readCart(),response=await fetch("/api/cart",{credentials:"same-origin",cache:"no-store"}),data=await response.json();if(!response.ok)throw new Error(data.error||"Unable to load saved cart.");let items=data.items||[];if(!items.length&&local.length){const saved=await fetch("/api/cart",{method:"PUT",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({items:local.map(x=>({product_id:x.product_id||x.id,quantity:x.quantity||1}))})});const result=await saved.json();if(saved.ok)items=result.items||[]}localStorage.setItem(cartStorageKey,JSON.stringify(items))}catch(error){console.error("Cart sync:",error)}}
async function loadProduct(){
 await syncCustomerCart();
 const id=new URLSearchParams(location.search).get("id"),content=$("#product-detail");
 if(!id){content.innerHTML='<div class="empty"><h2>Product not found</h2><p>This product link is missing its ID.</p><a href="/shop">Browse the shop</a></div>';return}
 try{
  const response=await fetch("/api/products",{cache:"no-store"});
  if(!response.ok)throw new Error("Unable to load products (HTTP "+response.status+").");
  const data=await response.json();
  const products=Array.isArray(data.products)?data.products:[];
  const p=products.find(item=>String(item.id)===String(id));
  if(!p)throw new Error("Product not found or it is not published.");
  document.title=p.name+" | Shop Reverb Daily";
  const recurring=p.billing_type==="subscription",price=money(p.price);
  const imageValue=String(p.image_url||'').trim(),imageSrc=imageValue?(imageValue.startsWith('products/')?'/media/'+imageValue:imageValue):'';
  const media=imageSrc?'<img class="product-main-image" src="'+esc(imageSrc)+'" alt="'+esc(p.name)+'">':'<div class="product-image-placeholder"><span>R</span><small>PRODUCT IMAGE</small></div>';
  content.innerHTML='<div class="product-breadcrumb">Shop <span>›</span> '+esc(p.name)+'</div><article class="product-detail-grid"><div class="product-gallery"><div class="product-main-media">'+media+'</div></div><section class="product-purchase-panel"><span class="tag">'+(recurring?"SUBSCRIPTION":"ONCE-OFF PURCHASE")+'</span><p class="eyebrow">REVERB DIGITAL STORE</p><h1>'+esc(p.name)+'</h1><p class="product-short-description">'+esc(p.short_description||"")+'</p><div class="product-detail-price">'+price+(recurring?'<small> / '+esc(p.billing_interval||"monthly")+'</small>':'')+'</div><div class="product-availability"><span></span> Available to order</div><button class="product-add-button" id="add-to-cart">Add to cart <span>→</span></button><div class="product-benefits"><div><span>✓</span><p><strong>Secure checkout</strong><small>Payments processed securely</small></p></div></div></section></article><section class="product-description-section"><p class="eyebrow">THE DETAILS</p><h2>About this product</h2><div>'+esc(p.description||p.short_description||"More information about this product will be added soon.")+'</div></section>';
  $("#add-to-cart").addEventListener("click",async()=>{
   const cart=readCart(),existing=cart.find(item=>String(item.product_id||item.id)===String(p.id));
   if(existing)existing.quantity=Math.max(1,Number(existing.quantity)||1)+1;
   else cart.push({product_id:p.id,slug:p.slug,name:p.name,price:Number(p.price),billing_type:p.billing_type,billing_interval:p.billing_interval,quantity:1,image_url:p.image_url||""});
   localStorage.setItem(cartStorageKey,JSON.stringify(cart));
   if(cartCustomer){try{const saved=await fetch("/api/cart",{method:"PUT",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({items:cart.map(x=>({product_id:x.product_id||x.id,quantity:x.quantity||1}))})});const result=await saved.json();if(!saved.ok)throw new Error(result.error||"Unable to save your cart.")}catch(error){alert(error.message);return}}
   location.href="/cart";
  });
 }catch(error){content.innerHTML='<div class="empty"><h2>Unable to display product</h2><p>'+esc(error.message||"Please try again.")+'</p><a href="/shop">Back to the shop</a></div>'}
}
loadProduct();