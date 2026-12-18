import {pfSignature} from "../../../_lib/payfast.js";
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const ranges=["197.97.145.144/28","41.74.179.192/27","102.216.36.0/28","102.216.36.128/28","144.126.193.139/32"];
function allowedIp(ip){const parts=String(ip||"").split(".").map(Number);if(parts.length!==4||parts.some(n=>!Number.isInteger(n)||n<0||n>255))return false;const n=parts.reduce((a,b)=>(a*256+b)>>>0,0);return ranges.some(range=>{const [base,bits]=range.split("/"),b=base.split(".").map(Number).reduce((a,v)=>(a*256+v)>>>0,0),mask=bits==="0"?0:(0xffffffff<<(32-Number(bits)))>>>0;return (n&mask)===(b&mask)})}
export async function onRequest({request,env}){
 if(request.method!=="POST")return reply({error:"Method not allowed."},405);
 if(!env.DB)return reply({error:"Database unavailable."},503);
 try{
  const raw=await request.text(),params=new URLSearchParams(raw),data={};
  for(const [key,value] of params.entries())if(key!=="signature")data[key]=value;
  const signature=params.get("signature")||"",expected=await pfSignature(data,env.PAYFAST_PASSPHRASE||"");
  if(!signature||signature!==expected)return reply({error:"Invalid payment signature."},400);
  if(String(params.get("merchant_id"))!==String(env.PAYFAST_MERCHANT_ID||""))return reply({error:"Merchant mismatch."},400);
  const orderId=params.get("m_payment_id"),paymentId=params.get("pf_payment_id"),status=params.get("payment_status");
  if(!orderId||!paymentId)return reply({error:"Missing payment reference."},400);
  const order=await env.DB.prepare("SELECT id,total,payment_status FROM shop_orders WHERE id=?").bind(orderId).first();
  if(!order)return reply({error:"Order not found."},404);
  const gross=Number(params.get("amount_gross"));
  if(!Number.isFinite(gross)||Math.abs(gross-Number(order.total))>0.009)return reply({error:"Payment amount mismatch."},400);
  if(status!=="COMPLETE")return new Response("OK",{status:200,headers:{"Content-Type":"text/plain"}});
  const clientIp=request.headers.get("CF-Connecting-IP")||"";
  if(!allowedIp(clientIp))return reply({error:"Untrusted notification source."},403);
  const host=env.PAYFAST_MODE==="live"?"www.payfast.co.za":"sandbox.payfast.co.za";
  const validation=await fetch("https://"+host+"/eng/query/validate",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams(data).toString()});
  const validationText=(await validation.text()).trim();
  if(!validation.ok||validationText!=="VALID")return reply({error:"PayFast server validation failed."},400);
  if(status==="COMPLETE"){
   await env.DB.prepare("UPDATE shop_orders SET payment_status='paid',order_status='processing',payment_method='PayFast',payment_reference=?,updated_at=? WHERE id=? AND payment_status!='paid'").bind(String(paymentId),new Date().toISOString(),orderId).run();
  }else if(status==="CANCELLED"){
   await env.DB.prepare("UPDATE shop_orders SET payment_status='failed',payment_method='PayFast',payment_reference=?,updated_at=? WHERE id=? AND payment_status='pending'").bind(String(paymentId),new Date().toISOString(),orderId).run();
  }
  return new Response("OK",{status:200,headers:{"Content-Type":"text/plain"}});
 }catch(e){console.error("PayFast ITN:",e);return reply({error:"Unable to process notification."},500)}
}