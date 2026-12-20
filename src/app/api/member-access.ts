export const paidMode=process.env.NEXT_PUBLIC_ENABLE_BILLING==='1';
function config(){
 const base=process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!base||!key)return null;
 try{const u=new URL(base);if(u.protocol!=='https:'&&!['localhost','127.0.0.1'].includes(u.hostname))return null;return {base:u.origin,key};}catch{return null;}
}
export async function canUsePremium(req:Request){
 if(!paidMode)return true;
 const auth=req.headers.get('authorization');
 const c=config();
 if(!auth||auth.length>4096||!/^Bearer [A-Za-z0-9._-]+$/.test(auth)||!c)return false;
 try{
  const rpc=async (name:string,body:object)=>{
    const r=await fetch(c.base+'/rest/v1/rpc/'+name,{method:'POST',headers:{authorization:auth,apikey:c.key,'content-type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(6000)});
    return r.ok?await r.json():null;
  };
  const [offer,admin]=await Promise.all([rpc('monetization_offer',{p_code:null}),rpc('systemdesign_is_admin',{})]);
  return admin===true||offer?.has_access===true;
 }catch{return false;}
}
