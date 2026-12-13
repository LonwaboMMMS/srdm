const $=s=>document.querySelector(s);
const money=n=>new Intl.NumberFormat('en-ZA',{style:'currency',currency:'ZAR'}).format(Number(n)||0);
const read=()=>JSON.parse(localStorage.getItem('srdm_products')||'[]');
const save=items=>localStorage.setItem('srdm_products',JSON.stringify(items));
const form=$('#product-form');
if(form){
 const nameInput=form.elements.name;
 const slugInput=form.elements.slug;
 const makeSlug=value=>value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
 nameInput.addEventListener('input',()=>{slugInput.value=makeSlug(nameInput.value)});
 $('#billing-type').onchange=e=>{$('#subscription-fields').hidden=e.target.value!=='subscription';$('#custom-fields').hidden=e.target.value!=='custom';$('#billing-interval').required=e.target.value==='subscription'};
 form.onsubmit=e=>{e.preventDefault();const f=new FormData(form),p=Object.fromEntries(f.entries());p.slug=(p.slug||p.name).toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');p.price=Number(p.price);p.is_featured=f.has('is_featured');p.show_homepage=f.has('show_homepage');p.created_at=new Date().toISOString();const items=read();if(items.some(x=>x.slug===p.slug)){$('#admin-message').textContent='A product with this slug already exists.';return}items.push(p);save(items);$('#admin-message').textContent='Product saved in this browser only. It is not yet shared with visitors or stored online.';form.reset();$('#subscription-fields').hidden=true;$('#custom-fields').hidden=true;render()};
}
function render(){const el=$('#admin-products');if(!el)return;const items=read();el.innerHTML=items.length?items.map(p=>`<tr><td>${String(p.name).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}</td><td>${p.billing_type}</td><td>${money(p.price)}</td><td>${p.status}</td></tr>`).join(''):'<tr><td colspan="4">No products saved on this browser yet.</td></tr>'}
render();
