(()=>{const $=s=>document.querySelector(s),form=$('#checkout-form');if(!form)return;
const cart=()=>JSON.parse(localStorage.getItem('srdm_cart')||'[]');
const message=(s,bad=false)=>{const el=$('#checkout-message');el.textContent=s;el.classList.toggle('notice-error',bad)};
const money=n=>new Intl.NumberFormat('en-ZA',{style:'currency',currency:'ZAR'}).format(Number(n)||0);
const items=cart(),totalEl=$('#checkout-total');if(totalEl)totalEl.textContent=money(items.reduce((s,p)=>s+Number(p.price||0)*Number(p.quantity||1),0));
if(!items.length){message('Your cart is empty. Add a product before checkout.',true);const b=form.querySelector('button[type=submit]');if(b)b.disabled=true;return}
fetch('/api/auth/me').then(r=>r.json()).then(d=>{if(d.customer){form.elements.full_name.value=d.customer.full_name||'';form.elements.email.value=d.customer.email||'';form.elements.phone.value=d.customer.phone||''}}).catch(()=>{});
form.addEventListener('submit',async e=>{e.preventDefault();const btn=form.querySelector('button[type=submit]');btn.disabled=true;message('Creating your order…');
try{
 const response=await fetch('/api/orders',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({full_name:form.elements.full_name.value,email:form.elements.email.value,phone:form.elements.phone.value,items:cart().map(p=>({product_id:p.product_id,quantity:p.quantity||1}))})});
 const data=await response.json();if(!response.ok)throw Error(data.error||'Unable to create order');
 message('Preparing secure PayFast checkout…');
 const pay=await fetch('/api/payments/payfast',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({order_id:data.order.id})});
 const payment=await pay.json();if(!pay.ok)throw Error(payment.error||'Unable to start payment');
 const gateway=document.createElement('form');gateway.method='POST';gateway.action=payment.url;
 Object.entries(payment.fields).forEach(([name,value])=>{const input=document.createElement('input');input.type='hidden';input.name=name;input.value=String(value);gateway.append(input)});
 document.body.append(gateway);gateway.submit();
}catch(err){message(err.message,true);btn.disabled=false}
});
})();