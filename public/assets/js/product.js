const $=s=>document.querySelector(s);
const money=n=>new Intl.NumberFormat("en-ZA",{style:"currency",currency:"ZAR"}).format(Number(n)||0);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const readCart=()=>{try{return JSON.parse(localStorage.getItem("srdm_cart")||"[]")}catch{return []}};
async function loadProduct(){
 const id=new URLSearchParams(location.search).get("id");
 const content=$("#product-detail");
 if(!id){content.innerHTML='<div class="empty"><h2>Product not found</h2><p>This product link is missing its ID.</p><a href="/shop">Browse the shop</a></div>';return}
 try{
  const response=await fetch("/api/products",{cache:"no-store",credentials:"same-origin"});
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||"Unable to load products.");
  const products=data.products||[];
  const product=products.find(item=>String(item.id)===String(id));
  if(!product){content.innerHTML='<div class="empty"><h2>Product not found</h2><p>This product may be unpublished or the link may be incorrect.</p><a href="/shop">Browse the shop</a></div>';document.title="Product not found | Shop Reverb Daily";return}
  document.title=product.name+" | Shop Reverb Daily";
  const recurring=product.billing_type==="subscription";
  content.innerHTML='<article class="panel" style="max-width:820px;margin:0 auto;padding:clamp(22px,5vw,42px)"><span class="tag">'+(recurring?"SUBSCRIPTION":"ONCE-OFF")+'</span><p class="eyebrow">SHOP REVERB DAILY</p><h1 class="page-title" style="margin:8px 0 14px">'+esc(product.name)+'</h1><p class="muted" style="font-size:16px;line-height:1.7">'+esc(product.description||product.short_description||"")+'</p><div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;margin:26px 0"><strong style="font:700 30px Sora">'+money(product.price)+'</strong>'+(recurring?'<span class="muted">/ '+esc(product.billing_interval||"monthly")+'</span>':'')+'</div><button id="add-to-cart">Add to cart</button><p class="muted" style="font-size:12px;margin-top:18px">Secure checkout and delivery details are shown during checkout.</p></article>';
  $("#add-to-cart").addEventListener("click",()=>{
   const cart=readCart();
   const existing=cart.find(item=>String(item.product_id||item.id)===String(product.id));
   if(existing){existing.quantity=Math.max(1,Number(existing.quantity)||1)+1}
   else{cart.push({product_id:product.id,slug:product.slug,name:product.name,price:Number(product.price),billing_type:product.billing_type,billing_interval:product.billing_interval,quantity:1})}
   localStorage.setItem("srdm_cart",JSON.stringify(cart));
   location.href="/cart";
  });
 }catch(error){content.innerHTML='<div class="empty">'+esc(error.message||"Unable to load this product.")+'</div>'}
}
loadProduct();