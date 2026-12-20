'use client';
import {useCallback,useEffect,useState} from 'react';
import {getBrowserDb} from './client';
export const billingEnabled=process.env.NEXT_PUBLIC_ENABLE_BILLING==='1';
export type Access={loading:boolean;signedIn:boolean;allowed:boolean;token:string|null};
const initial:Access={loading:billingEnabled,signedIn:false,allowed:!billingEnabled,token:null};
export function useBilling(){
 const [access,setAccess]=useState<Access>(initial);
 const [revision,setRevision]=useState(0);
 const refresh=useCallback(()=>setRevision(v=>v+1),[]);
 useEffect(()=>{
  if(!billingEnabled)return;
  const client=getBrowserDb();
  if(!client){setAccess({...initial,loading:false});return;}
  let live=true;let seq=0;let timer:ReturnType<typeof setTimeout>|undefined;
  const check=async(token:string|null)=>{
   const n=++seq;
   if(!token){if(live)setAccess({loading:false,signedIn:false,allowed:false,token:null});return;}
   if(live)setAccess({loading:true,signedIn:true,allowed:false,token});
   try{
    const [offer,admin]=await Promise.all([client.rpc('monetization_offer',{p_code:null}),client.rpc('systemdesign_is_admin',{})]);
    if(live&&seq===n)setAccess({loading:false,signedIn:true,allowed:admin.data===true||offer.data?.has_access===true,token});
   }catch{if(live&&seq===n)setAccess({loading:false,signedIn:true,allowed:false,token});}
  };
  void client.auth.getSession().then(({data})=>check(data.session?.access_token??null)).catch(()=>{if(live)setAccess({...initial,loading:false});});
  const {data:{subscription}}=client.auth.onAuthStateChange((_,session)=>{
   const token=session?.access_token??null;
   if(timer)clearTimeout(timer);
   // Avoid issuing another Supabase call inside its auth state callback.
   timer=setTimeout(()=>{if(live)void check(token);},0);
  });
  return()=>{live=false;if(timer)clearTimeout(timer);subscription.unsubscribe();};
 },[revision]);
 return {access,refresh};
}

