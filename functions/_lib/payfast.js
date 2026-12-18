export function md5(input){
 const bytes=new TextEncoder().encode(input),len=bytes.length,bitLen=len*8,paddedLen=((len+8)>>>6)*64+64;
 const data=new Uint8Array(paddedLen);data.set(bytes);data[len]=128;
 const dv=new DataView(data.buffer);dv.setUint32(paddedLen-8,bitLen>>>0,true);dv.setUint32(paddedLen-4,Math.floor(bitLen/4294967296),true);
 let a0=0x67452301,b0=0xefcdab89,c0=0x98badcfe,d0=0x10325476;
 const shifts=[7,12,17,22,5,9,14,20,4,11,16,23,6,10,15,21],K=Array.from({length:64},(_,i)=>Math.floor(Math.abs(Math.sin(i+1))*4294967296)>>>0);
 const add=(x,y)=>(x+y)>>>0,rot=(x,n)=>(x<<n)|(x>>>(32-n));
 for(let off=0;off<paddedLen;off+=64){let M=Array.from({length:16},(_,i)=>dv.getUint32(off+i*4,true)),a=a0,b=b0,c=c0,d=d0;
 for(let i=0;i<64;i++){let f,g,s;if(i<16){f=(b&c)|(~b&d);g=i;s=shifts[i%4]}else if(i<32){f=(d&b)|(~d&c);g=(5*i+1)%16;s=shifts[4+i%4]}else if(i<48){f=b^c^d;g=(3*i+5)%16;s=shifts[8+i%4]}else{f=c^(b|~d);g=(7*i)%16;s=shifts[12+i%4]}let t=d;d=c;c=b;b=add(b,rot(add(add(a,f),add(K[i],M[g])),s));a=t;}
 a0=add(a0,a);b0=add(b0,b);c0=add(c0,c);d0=add(d0,d);
 }
 return [a0,b0,c0,d0].map(n=>[0,8,16,24].map(s=>((n>>>s)&255).toString(16).padStart(2,"0")).join("")).join("");
}
export const pfEncode=v=>encodeURIComponent(String(v).trim()).replace(/%20/g,"+").replace(/[!'()*]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase()).replace(/%[0-9a-f]{2}/g,m=>m.toUpperCase());
export function pfSignature(fields,passphrase){const body=Object.entries(fields).filter(([,v])=>v!==""&&v!==null&&v!==undefined).map(([k,v])=>k+"="+pfEncode(v)).join("&");return md5(body+(passphrase?"&passphrase="+pfEncode(passphrase):""));}
