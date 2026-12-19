(()=> {
const $=s=>document.querySelector(s),form=$('#product-form'),table=$('#admin-products'),message=$('#admin-message');
let products=[],editingId=null;
const money=n=>new Intl.NumberFormat('en-ZA',{style:'currency',currency:'ZAR'}).format(Number(n)||0);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slugify=s=>String(s||'').toLowerCase().trim().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
function notify(s,error=false){message.hidden=!s;message.textContent=s;message.classList.toggle('notice-error',error)}
const mediaUrl=value=>{const v=String(value||'').trim();return v?(v.startsWith('products/')?'/media/'+v:v):''};
function previewImage(url){const box=$('#product-image-preview');if(!box)return;const src=mediaUrl(url);box.innerHTML=src?'<img src="'+esc(src)+'" alt="Product image preview" onerror="this.parentElement.textContent=\'Image could not be loaded\'">':'<span>Product image preview</span>'}
async function api(url,options={}){const r=await fetch(url,{credentials:'same-origin',...options,headers:{'Content-Type':'application/json',...(options.headers||{})}});const d=await r.json().catch(()=>({error:'Unexpected server response'}));if(!r.ok)throw Error(d.error||'Request failed');return d}
function render(){if(!table)return;table.innerHTML=products.length?products.map(p=>'<tr><td>'+esc(p.name)+'</td><td>'+esc(p.billing_type)+'</td><td>'+money(p.price)+'</td><td>'+esc(p.status)+'</td><td><button type="button" data-edit="'+esc(p.id)+'">Edit</button> <button type="button" data-delete="'+esc(p.id)+'">Delete</button></td></tr>').join(''):'<tr><td colspan="5">No products in D1 yet.</td></tr>';table.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>edit(b.dataset.edit));table.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>remove(b.dataset.delete))}
async function load(){try{const d=await api('/api/admin/products');products=d.products||[];render()}catch(e){notify(e.message,true);table.innerHTML='<tr><td colspan="5">'+esc(e.message)+'</td></tr>'}}
function reset(){form.reset();previewImage('');editingId=null;form.elements.status.value='draft';form.elements.billing_type.dispatchEvent(new Event('change'));$('#product-editor-title').textContent='Create product';$('#save-product').textContent='Create product';$('#cancel-product-edit').hidden=true}
function edit(id){const p=products.find(x=>x.id===id);if(!p)return;editingId=id;for(const [k,v] of Object.entries(p))if(form.elements[k])form.elements[k].value=v??'';form.elements.is_featured.checked=!!p.is_featured;form.elements.show_homepage.checked=!!p.show_homepage;previewImage(p.image_url||'');form.elements.billing_type.dispatchEvent(new Event('change'));$('#product-editor-title').textContent='Edit product';$('#save-product').textContent='Update product';$('#cancel-product-edit').hidden=false;form.scrollIntoView({behavior:'smooth',block:'start'})}
async function remove(id){const p=products.find(x=>x.id===id);if(!p||!confirm('Delete “'+p.name+'”? This cannot be undone.'))return;try{await api('/api/admin/products/'+encodeURIComponent(id),{method:'DELETE'});notify('Product deleted.');await load()}catch(e){notify(e.message,true)}}
if(form){
 form.addEventListener('invalid',e=>{const field=e.target;notify('Please check the required field: '+(field.labels?.[0]?.innerText||field.name||'form input'),true)},true);
 $('#save-product').addEventListener('click',()=>{if(!form.checkValidity()){form.reportValidity();notify('Complete the required fields before saving.',true)}});
 const name=form.elements.name,slug=form.elements.slug;
 name.addEventListener('input',()=>{if(!editingId)slug.value=slugify(name.value)});
 form.elements.image_url.addEventListener('input',()=>previewImage(form.elements.image_url.value.trim()));
 const imageFile=$('#product-image-file'),uploadStatus=$('#image-upload-status');
 imageFile.addEventListener('change',async()=>{
  const file=imageFile.files&&imageFile.files[0];if(!file)return;
  if(file.size>10*1024*1024){notify('Image must be smaller than 10 MB.',true);imageFile.value='';return}
  uploadStatus.textContent='Uploading image to R2…';imageFile.disabled=true;
  try{
   const bitmap=await createImageBitmap(file);
   const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
   const canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(bitmap.width*scale));
   canvas.height=Math.max(1,Math.round(bitmap.height*scale));
   const context=canvas.getContext('2d');
   if(!context)throw Error('Your browser could not prepare this image.');
   context.drawImage(bitmap,0,0,canvas.width,canvas.height);
   bitmap.close();
   const compressed=await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Image compression failed.')),'image/webp',0.82));
   if(compressed.size>2*1024*1024)throw Error('Compressed image is still larger than 2 MB. Choose a simpler or smaller image.');
   uploadStatus.textContent='Uploading compressed WebP ('+(file.size/1024).toFixed(0)+' KB → '+(compressed.size/1024).toFixed(0)+' KB)…';
   const fd=new FormData();fd.append('file',compressed,'product-image.webp');
   const response=await fetch('/api/admin/media',{method:'POST',credentials:'same-origin',body:fd});
   const result=await response.json().catch(()=>({error:'Unexpected server response'}));
   if(!response.ok)throw Error(result.error||'Image upload failed.');
   form.elements.image_url.value=result.key;previewImage(result.key);uploadStatus.textContent='Compressed WebP uploaded ('+(compressed.size/1024).toFixed(0)+' KB).';
  }catch(error){uploadStatus.textContent=error.message;notify(error.message,true)}
  finally{imageFile.disabled=false}
 });
 form.elements.billing_type.addEventListener('change',()=>{$('#subscription-fields').hidden=form.elements.billing_type.value!=='subscription';$('#custom-fields').hidden=form.elements.billing_type.value!=='custom';form.elements.billing_interval.required=form.elements.billing_type.value==='subscription'});
 form.addEventListener('submit',async e=>{e.preventDefault();const saveButton=$('#save-product');if(saveButton.disabled)return;const fd=new FormData(form),p=Object.fromEntries(fd.entries()),wasEditing=Boolean(editingId);p.is_featured=fd.has('is_featured');p.show_homepage=fd.has('show_homepage');p.price=Number(p.price);p.billing_interval_count=Number(p.billing_interval_count)||1;p.trial_days=Number(p.trial_days)||0;saveButton.disabled=true;saveButton.textContent=wasEditing?'Updating…':'Creating…';notify(wasEditing?'Updating product…':'Creating product…');try{const result=await api(wasEditing?'/api/admin/products/'+encodeURIComponent(editingId):'/api/admin/products',{method:wasEditing?'PUT':'POST',body:JSON.stringify(p)});if(!result.product)throw Error('The server did not confirm the product update.');notify(wasEditing?'Product updated successfully.':'Product created successfully.');reset();await load()}catch(err){notify(err.message||'Could not save the product. Please try again.',true)}finally{saveButton.disabled=false;saveButton.textContent=editingId?'Update product':'Create product'}});
 $('#cancel-product-edit').addEventListener('click',reset);
}
load();
})();