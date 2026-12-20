'use client';

import {useEffect,useRef,useState,type ChangeEvent,type FormEvent} from 'react';
import styles from './AccessPanel.module.css';

type RPC = {
  rpc(name:string,args?:Record<string,unknown>):PromiseLike<{data:unknown;error:null|{message?:string;code?:string}}>;
};
type Props = {client:unknown;isAdmin:boolean;onAccessChange?:()=>void};
type Promo = 'full'|'fixed'|'percent';
type Offer = {enabled:boolean;price_paise:number;payable_paise:number;qr_data_url:string|null;promo_kind:Promo|null;promo_valid:boolean;has_access:boolean};
type Request = {id:string;status:'pending'|'approved'|'rejected';amount_paise:number;created_at:string;reference:string;promo_code?:string|null;user_id?:string};
type Settings = {enabled:boolean;price:string;qr:string|null};
type Review = {request:Request;approve:boolean};
const pricefmt=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2});
const asInr=(paise:number)=>pricefmt.format(paise/100);
const asDate=(date:string)=>Number.isFinite(Date.parse(date))?new Date(date).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' IST':'Date unavailable';
const normalized=(s:string)=>s.trim().toUpperCase();
const promoPattern=/^[A-Z0-9_-]{4,32}$/;
const referencePattern=/^[A-Z0-9]{6,40}$/;
const qrPattern=/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const limit=512*1024;
const digits=(s:string)=>/^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/.test(s.trim());
const asPaise=(s:string)=>{
  if(!digits(s))throw new Error('Enter a valid INR amount with up to two decimal places.');
  const [whole, fraction='']=s.trim().split('.');
  return Number(whole)*100+Number(fraction.padEnd(2,'0'));
};
const safeQr=(s:unknown):s is string=>typeof s==='string'&&s.length<=limit&&qrPattern.test(s);
function toSettings(o:Offer):Settings{return {enabled:o.enabled,price:(o.price_paise/100).toFixed(2),qr:safeQr(o.qr_data_url)?o.qr_data_url:null};}
function readMethods(client:unknown):RPC{
  if (!client || typeof (client as RPC).rpc!=='function') throw new Error('You must sign in to access payment settings.');
  return client as RPC;
}

export default function AccessPanel({client,isAdmin,onAccessChange}:Props) {
  const [offer,setOffer]=useState<Offer|null>(null);
  const [my,setMy]=useState<Request[]>([]),[queue,setQueue]=useState<Request[]>([]);
  const [quote,setQuote]=useState<Offer|null>(null),[applied,setApplied]=useState('');
  const [code,setCode]=useState(''),[reference,setReference]=useState('');
  const [setting,setSetting]=useState<Settings>({enabled:false,price:'',qr:null});
  const [newCode,setNewCode]=useState(''),[kind,setKind]=useState<Promo>('full'),[amount,setAmount]=useState(''),[expiry,setExpiry]=useState(''),[uses,setUses]=useState('');
  const [review,setReview]=useState<Review|null>(null),[checked,setChecked]=useState(false);
  const [busy,setBusy]=useState(false),[result,setResult]=useState(''),[failure,setFailure]=useState('');
  const lock=useRef(false);
  const alive=useRef(false);
  const accessCallback=useRef(onAccessChange);
  accessCallback.current=onAccessChange;

  async function call<T>(name:string,args:Record<string,unknown>={}):Promise<T>{
    const {data,error}=await readMethods(client).rpc(name,args);
    if(error){
      const msg=error.message??'';
      if(error.code==='PGRST202' || error.code==='42883') throw new Error('The server payment setup is not installed yet.');
      if(error.code==='42501' || /not authorized|forbidden/i.test(msg)) throw new Error('Your account does not have permission for this action.');
      if(error.code==='23505' || /already.*(submitted|used)|duplicate/i.test(msg)) throw new Error('This code or reference was already submitted. Refresh status before trying again.');
      if(msg.length<=120&&/(invalid|inactive|already|expired|not found|disabled|pending|reviewed|exhausted|payment|required|amount|reference|discount|unavailable|promo)/i.test(msg)&&!/[\n<>]/.test(msg))throw new Error(msg);
      throw new Error('The server could not finish this action. Refresh and try again.');
    }
    return data as T;
  }
  async function refresh({settings=false,requests=true}:{settings?:boolean;requests?:boolean}={}){
    const values=await Promise.allSettled([
      call<Offer>('monetization_offer',{}),
      requests?call<Request[]>('monetization_my_requests',{}):Promise.resolve(null),
      isAdmin&&requests?call<Request[]>('monetization_admin_requests',{}):Promise.resolve(null),
    ]);
    if(!alive.current)return;
    const [o,m,q]=values;
    if(o.status==='fulfilled'&&o.value){
      setOffer(o.value);setQuote(null);setApplied('');
      if(settings)setSetting(toSettings(o.value));
    }
    if(m.status==='fulfilled'&&Array.isArray(m.value))setMy(m.value);
    if(q.status==='fulfilled'&&Array.isArray(q.value))setQueue(q.value);
    for(const x of values)if(x.status==='rejected')throw x.reason;
  }
  useEffect(()=>{
    alive.current=true;
    let ignore=false;
    refresh({settings:true}).catch((error:unknown)=>{if(!ignore)setFailure(error instanceof Error?error.message:'Access status unavailable.');});
    return ()=>{alive.current=false;ignore=true;};
    // Account remounts this component when the authenticated user changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[client,isAdmin]);

  async function run(fn:()=>Promise<void>){
    if(lock.current)return;
    lock.current=true;setBusy(true);setFailure('');setResult('');
    try {await fn();}
    catch(error){if(alive.current)setFailure(error instanceof Error?error.message:'Unable to complete this action.');}
    finally{lock.current=false;if(alive.current)setBusy(false);}
  }
  async function checkPromo(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    await run(async()=>{
      const c=normalized(code);
      if(!promoPattern.test(c))throw new Error('Enter a 4–32 character promo code using letters, numbers, hyphens or underscores.');
      setQuote(null);setApplied('');
      const next=await call<Offer>('monetization_offer',{p_code:c});
      if(!alive.current)return;
      if(next?.has_access){setOffer(next);accessCallback.current?.();setResult('Full access is already active.');return;}
      if(!next?.promo_valid)throw new Error('That code is invalid, expired or no longer available.');
      setQuote(next);setApplied(c);
      setResult(next.payable_paise===0?'Code valid. Redeem below to unlock full access.':'Code valid. Use the discounted amount shown.');
    });
  }
  async function redeem(){
    await run(async()=>{
      if(!quote?.promo_valid||!applied||quote.payable_paise!==0)throw new Error('Check a full-access code first.');
      const next=await call<{has_access:boolean}>('monetization_redeem',{p_code:applied});
      if(!next?.has_access)throw new Error('Access was not granted. Refresh status and try again.');
      if(!alive.current)return;
      const current = quote ?? offer;
      if(current)setOffer({...current,has_access:true});
      setQuote(null);setApplied('');setCode('');accessCallback.current?.();
      setResult('Code redeemed. Full access is active.');
    });
  }
  async function submitPayment(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    await run(async()=>{
      const value=normalized(reference).replace(/[\s-]+/g,'');
      if(!referencePattern.test(value))throw new Error('Enter the UPI transaction reference, not a UPI ID, mobile number, OTP, or PIN.');
      if(!offer?.enabled||offer.has_access||my.some(r=>r.status==='pending')||(quote??offer).payable_paise<=0||!safeQr((quote??offer).qr_data_url))throw new Error('No new payment reference is needed. Refresh access status.');
      if(normalized(code) && normalized(code)!==applied) throw new Error('Check the promo code before submitting, or clear it to use the full price.');
      const shownAmount=(quote??offer).payable_paise;
      const saved=await call<{id:string;status:Request['status'];amount_paise:number}>('monetization_submit',{p_reference:value,p_code:applied||null});
      if(!saved?.id)throw new Error('The reference was not accepted. Try refreshing your access status.');
      if(!alive.current)return;
      setMy(old=>[{...saved,reference:value,promo_code:applied||null,created_at:new Date().toISOString()},...old.filter(r=>r.id!==saved.id)]);
      setReference('');setQuote(null);setApplied('');setCode('');
      setResult(saved.amount_paise===shownAmount?'Reference submitted for manual review. Full access is not active until the payment is approved.':'Your reference was submitted, but the listed price changed. Contact the administrator with your receipt. Do not pay again while the request is being reviewed.');
    });
  }
  async function chooseQr(e:ChangeEvent<HTMLInputElement>){
    const file=e.target.files?.[0];e.target.value=''; if(!file)return;
    await run(async()=>{
      const allowed=['image/png','image/jpeg','image/webp'];
      if(!allowed.includes(file.type)||file.size<12||file.size>384*1024-64)throw new Error('Choose a PNG, JPG, or WebP file under 384 KB.');
      const b=new Uint8Array(await file.slice(0,12).arrayBuffer());
      const png=b[0]===137 && b[1]===80 && b[2]===78 && b[3]===71 && b[4]===13 && b[5]===10 && b[6]===26 && b[7]===10;
      const jpg=b[0]===255 && b[1]===216 && b[2]===255;
      const webp=String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP';
      if(!((file.type==='image/png'&&png)||(file.type==='image/jpeg'&&jpg)||(file.type==='image/webp'&&webp)))throw new Error('The file contents do not match the image format.');
      const data=await new Promise<string>((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>typeof reader.result==='string'?resolve(reader.result):reject(new Error('Could not read the image.'));
        reader.onerror=()=>reject(new Error('Could not read the image.'));
        reader.readAsDataURL(file);
      });
      if(!safeQr(data))throw new Error('The finished image exceeds the upload limit.');
      await new Promise<void>((resolve,reject)=>{
        const img=new Image();
        img.onload=()=>img.naturalWidth<=2048&&img.naturalHeight<=2048&&img.naturalWidth>=64&&img.naturalHeight>=64?resolve():reject(new Error('The QR image must be 64–2048 pixels per side.'));
        img.onerror=()=>reject(new Error('Choose a readable image.'));
        img.src=data;
      });
      if(!alive.current)return;
      setSetting(s=>({...s,qr:data}));setResult('QR image selected. Save pricing to publish it.');
    });
  }
  async function saveSettings(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    await run(async()=>{
      if(!isAdmin)throw new Error('Administrator required.');
      const price=asPaise(setting.price);
      if(price<100||price>100000000)throw new Error('Set a price between ₹1 and ₹10,00,000.');
      if(setting.enabled&&(price<1||!safeQr(setting.qr)))throw new Error('Set a positive price and upload a QR image before enabling UPI access.');
      const next=await call<{enabled:boolean;price_paise:number;qr_data_url:string|null}>('monetization_admin_settings',{
        p_price_paise:price,p_qr_data_url:setting.qr,p_enabled:setting.enabled,
      });
      if(!next||typeof next.enabled!=='boolean')throw new Error('Pricing was not confirmed.');
      if(!alive.current)return;
      setSetting({enabled:next.enabled,price:(next.price_paise/100).toFixed(2),qr:safeQr(next.qr_data_url)?next.qr_data_url:null});
      setOffer(old=>old?{...old,...next,payable_paise:next.price_paise}:old);
      setQuote(null);setApplied('');accessCallback.current?.();
      setResult('Pricing settings saved.');
    });
  }
  async function createPromo(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    await run(async()=>{
      if(!isAdmin)throw new Error('Administrator required.');
      const c=normalized(newCode);
      if(!promoPattern.test(c))throw new Error('Use 4–32 characters: letters, numbers, hyphens or underscores.');
      const v=kind==='full'?0:kind==='fixed'?asPaise(amount):Number(amount);
      if(kind!=='full'&&(!Number.isInteger(v)||v<=0||(kind==='percent'&&v>99)))throw new Error(kind==='percent'?'Enter a whole discount percentage from 1 to 99.':'Enter a positive discount.');
      if(kind==='fixed'&&v>100000000)throw new Error('The discount must be ₹10,00,000 or less.');
      const max=uses.trim()?Number(uses):null;
      if(max!==null&&(!Number.isInteger(max)||max<1||max>100000))throw new Error('Enter a whole redemption limit from 1 to 100,000, or leave it blank.');
      const date=expiry?new Date(expiry):null;
      if(date&&!Number.isFinite(date.getTime()))throw new Error('Choose a valid expiry date and time.');
      const made=await call<{code:string}>('monetization_admin_promo',{p_code:c,p_kind:kind,p_amount:v,p_expires_at:date?.toISOString()??null,p_max_uses:max});
      if(!made?.code)throw new Error('Code creation was not confirmed.');
      if(!alive.current)return;
      setNewCode('');setAmount('');setExpiry('');setUses('');
      setResult('Promo code '+made.code+' saved.');
    });
  }
  async function decide(){
    await run(async()=>{
      if(!isAdmin||!review||!checked)throw new Error('Confirm your review before making a decision.');
      const {request,approve}=review;
      const outcome=await call<{id:string;status:Request['status'];amount_paise:number}>('monetization_admin_decide',{p_id:request.id,p_approve:approve});
      if(!outcome?.id||outcome.status!==(approve?'approved':'rejected'))throw new Error('The decision was not confirmed. Refresh the review queue.');
      if(!alive.current)return;
      setQueue(q=>q.map(r=>r.id===outcome.id?{...r,status:outcome.status}:r));
      setMy(q=>q.map(r=>r.id===outcome.id?{...r,status:outcome.status}:r));
      setReview(null);setChecked(false);accessCallback.current?.();
      setResult(approve?'Payment approved. Full access was granted to that learner.':'Payment rejected. No access was granted.');
    });
  }
  const effective=quote??offer;
  const pending=my.some(r=>r.status==='pending');
  const hasAccess=isAdmin||!!offer?.has_access;
  return <section className={styles.access} aria-label="Full access and payments">
    <div className={styles.box}>
      <div className={styles.split}><h3>Full access</h3><span className={styles.badge} data-state={hasAccess?'approved':pending?'pending':undefined}>{hasAccess?'Unlocked':pending?'Payment in review':offer?'Locked':'Checking access'}</span></div>
      {hasAccess?<p>{isAdmin?'Administrator access is active.':'Full access is active for this account.'}</p>:offer?.enabled&&effective?<><strong className={styles.price}>{asInr(effective.payable_paise)}</strong>{applied&&effective.payable_paise<effective.price_paise?<p>Promo applied. Standard price: {asInr(effective.price_paise)}.</p>:null}</>:offer?<p>UPI checkout is not available right now.</p>:null}
      {!hasAccess&&offer&&!pending&&<form className={styles.actions} onSubmit={checkPromo}>
        <label className={styles.field}>Promo code<input value={code} onChange={e=>{setCode(e.target.value);setQuote(null);setApplied('');}} maxLength={32} autoComplete="off" autoCapitalize="characters" disabled={busy}/></label>
        <button type="submit" disabled={busy||!code.trim()}>Check code</button>
        {applied&&effective?.payable_paise===0&&<button type="button" className={styles.primary} onClick={redeem} disabled={busy}>Redeem full access</button>}
      </form>}
      {!hasAccess&&!pending&&offer?.enabled&&effective&&effective.payable_paise>0&&safeQr(effective.qr_data_url)&&<>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={styles.qr} src={effective.qr_data_url} alt="UPI QR code provided by the site administrator" width={215} height={215}/>
        <p>Scan in your own UPI app, verify the recipient name, and enter exactly <strong>{asInr(effective.payable_paise)}</strong>. Then submit the transaction reference from the receipt. This site does not charge you or verify payments automatically. Never share a UPI PIN or OTP.</p>
        <form className={styles.actions} onSubmit={submitPayment}>
          <label className={styles.field}>UPI transaction reference<input value={reference} onChange={e=>setReference(e.target.value)} maxLength={44} autoComplete="off" autoCapitalize="characters" required disabled={busy}/></label>
          <button type="submit" className={styles.primary} disabled={busy||!reference.trim()}>Submit for review</button>
        </form>
      </>}
      {pending&&<p>Do not pay again while a reference is pending. Refresh here to check the review status.</p>}
      <div className={styles.actions}><button type="button" disabled={busy} onClick={()=>void run(async()=>{await refresh();accessCallback.current?.();setResult('Access and payment status refreshed.');})}>Refresh status</button></div>
      {my.length>0&&<details open><summary>My payment requests ({my.length})</summary>{my.map(r=><article className={styles.review} key={r.id}>
        <div className={styles.split}><strong>{asInr(r.amount_paise)}</strong><span className={styles.badge} data-state={r.status}>{r.status}</span></div>
        <small>{asDate(r.created_at)}{r.promo_code?' · Promo '+r.promo_code:''}</small><code>{r.reference}</code>
      </article>)}</details>}
    </div>
    {isAdmin&&<div className={styles.box}>
      <h3>Access administration</h3>
      <details><summary>UPI settings and price</summary>
        <form className={styles.box} onSubmit={saveSettings}>
          <label className={styles.check}><input type="checkbox" checked={setting.enabled} onChange={e=>setSetting(s=>({...s,enabled:e.target.checked}))} disabled={busy}/> Enable UPI checkout</label>
          <label className={styles.field}>Price (INR)<input value={setting.price} onChange={e=>setSetting(s=>({...s,price:e.target.value}))} type="text" inputMode="decimal" required disabled={busy} placeholder="e.g. 499.00"/></label>
          <label className={styles.field}>UPI QR image (PNG / JPG / WebP)<input type="file" accept="image/png,image/jpeg,image/webp" onChange={chooseQr} disabled={busy}/></label>
          {setting.qr&&<>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={styles.qr} src={setting.qr} alt="Preview of the learner checkout QR" width={215} height={215}/>
            <div className={styles.actions}><button type="button" disabled={busy} onClick={()=>setSetting(s=>({...s,enabled:false,qr:null}))}>Clear QR and disable</button></div>
          </>}
          <p>Use your own verified receiving QR. Confirm the payee name and avoid embedding a fixed amount if you want discounts to work.</p>
          <div className={styles.actions}><button type="submit" className={styles.primary} disabled={busy}>Save pricing settings</button></div>
        </form>
      </details>
      <details><summary>Create or update a promo code</summary>
        <form className={styles.box} onSubmit={createPromo}>
          <div className={styles.columns}>
            <label className={styles.field}>New or existing code<input value={newCode} onChange={e=>setNewCode(e.target.value)} maxLength={32} autoCapitalize="characters" required disabled={busy}/></label>
            <label className={styles.field}>Type<select value={kind} onChange={e=>{setKind(e.target.value as Promo);setAmount('');}} disabled={busy}><option value="full">Full access (free)</option><option value="percent">Percentage discount</option><option value="fixed">Fixed INR discount</option></select></label>
            {kind!=='full'&&<label className={styles.field}>{kind==='percent'?'Discount (%)':'Discount (INR)'}<input value={amount} onChange={e=>setAmount(e.target.value)} inputMode={kind==='fixed'?'decimal':'numeric'} required disabled={busy}/></label>}
            <label className={styles.field}>Expires (optional, local time)<input type="datetime-local" value={expiry} onChange={e=>setExpiry(e.target.value)} disabled={busy}/></label>
            <label className={styles.field}>Maximum redemptions (optional)<input type="number" min={1} max={100000} step={1} value={uses} onChange={e=>setUses(e.target.value)} disabled={busy}/></label>
          </div>
          <p>Saving an existing code updates its settings and keeps its redemption count. Set a past expiry to stop future use.</p>
          <div className={styles.actions}><button type="submit" className={styles.primary} disabled={busy}>Save promo code</button></div>
        </form>
      </details>
      <details><summary>Review payments ({queue.filter(r=>r.status==='pending').length} pending)</summary>
        <div className={styles.actions}><button type="button" onClick={()=>void run(async()=>{await refresh();setResult('Review queue refreshed.');})} disabled={busy}>Refresh queue</button></div>
        <p>Check the receiving bank or UPI statement yourself. Match the transaction reference, settled amount, and receiving account before approving. Leave unmatched requests pending while you reconcile; don’t ask learners to pay again during review.</p>
        {queue.length===0&&<p>No recent requests.</p>}
        {queue.map(r=><article className={styles.review} key={r.id}>
          <div className={styles.split}><strong>{asInr(r.amount_paise)}</strong><span className={styles.badge} data-state={r.status}>{r.status}</span></div>
          <code>{r.reference}</code><small>{asDate(r.created_at)}{r.promo_code?' · Promo '+r.promo_code:''}</small>
          {r.user_id&&<small>Learner account: {r.user_id}</small>}
          {r.status==='pending'&&review?.request.id!==r.id&&<div className={styles.actions}>
            <button type="button" disabled={busy} onClick={()=>{setReview({request:r,approve:true});setChecked(false);}}>Review to approve</button>
            <button type="button" disabled={busy} onClick={()=>{setReview({request:r,approve:false});setChecked(false);}}>Review to reject</button>
          </div>}
          {r.status==='pending'&&review?.request.id===r.id&&<>
            <label className={styles.check}><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)} disabled={busy}/>{review.approve?'I verified this reference and exact amount in the receiving account, and it is settled.':'I reviewed this request and confirm it should not grant access.'}</label>
            <div className={styles.actions}><button type="button" className={review.approve?styles.primary:styles.danger} onClick={decide} disabled={busy||!checked}>{review.approve?'Approve and unlock access':'Reject request'}</button>
            <button type="button" disabled={busy} onClick={()=>{setChecked(false);setReview(null);}}>Cancel</button></div>
          </>}
        </article>)}
      </details>
    </div>}
    {result&&<p role="status" className={styles.feedback}>{result}</p>}
    {failure&&<p role="alert" className={styles.warn}>{failure}</p>}
  </section>;
}
