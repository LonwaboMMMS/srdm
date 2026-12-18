import {pfSignature} from "../../_lib/payfast.js";
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
export async function onRequest({request,env}){
 if(request.method!=="POST")return json({error:"Method not allowed."},405);
 if(!env.DB)return json({error:"D1 database is not connected."},503);
 const origin=request.headers.get("Origin");if(origin&&origin!==new URL(request.url).origin)return json({error:"Invalid request origin."},403);
 const merchantId=env.PAYFAST_MERCHANT_ID,merchantKey=env.PAYFAST_MERCHANT_KEY,passphrase=env.PAYFAST_PASSPHRASE;
 if(!merchantId||!merchantKey||!passphrase)return json({error:"PayFast is not configured yet. Please contact the store."},503);
 try{
  const body=await request.json(),orderId=String(body.order_id||"");
  if(!orderId)return json({error:"Order reference is required."},400);
  const order=await env.DB.prepare("SELECT id,order_number,customer_name,customer_email,total,currency,payment_status FROM shop_orders WHERE id=?").bind(orderId).first();
  if(!order)return json({error:"Order not found."},404);
  if(order.payment_status==="paid")return json({error:"This order has already been paid."},409);
  const items=await env.DB.prepare("SELECT billing_type FROM shop_order_items WHERE order_id=?").bind(orderId).all();
  if((items.results||[]).some(x=>x.billing_type==="subscription"))return json({error:"Subscription checkout is not enabled yet. Please contact the store."},400);
  if(Number(order.total)<5)return json({error:"PayFast requires a minimum payment of R5.00."},400);
  const base=new URL(request.url).origin,parts=String(order.customer_name).trim().split(/\\s+/),first=parts.shift()||"Customer",last=parts.join(" ")||first;
  const fields={
   merchant_id:String(merchantId),merchant_key:String(merchantKey),
   return_url:base+"/checkout/success/?order="+encodeURIComponent(order.order_number),
   cancel_url:base+"/checkout/?payment=cancelled&order="+encodeURIComponent(order.order_number),
   notify_url:base+"/api/payments/payfast/itn",
   name_first:first,name_last:last,email_address:order.customer_email,
   m_payment_id:order.id,amount:Number(order.total).toFixed(2),
   item_name:"Shop RDM "+order.order_number,item_description:"Shop Reverb Daily Media order "+order.order_number
  };
  const signature=pfSignature(fields,passphrase);
  await env.DB.prepare("UPDATE shop_orders SET payment_method='PayFast',updated_at=? WHERE id=?").bind(new Date().toISOString(),order.id).run();
  return json({success:true,url:env.PAYFAST_MODE==="live"?"https://www.payfast.co.za/eng/process":"https://sandbox.payfast.co.za/eng/process",fields:{...fields,signature}});
 }catch(e){console.error("PayFast initiation:",e);return json({error:"Unable to start PayFast checkout."},500)}
}