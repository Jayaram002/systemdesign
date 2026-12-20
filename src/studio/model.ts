export type Review={due:string; interval:number};
export type Report={title:string; score:number; date:string};
export type Progress={done:string[]; saved:string[]; notes:Record<string,string>; recent:string[]; days:string[]; xp:number; reviews:Record<string,Review>; quiz:Record<string,number>; reports:Report[]; dark:boolean; lowGraphics:boolean; name:string};
export const initial:Progress={done:[],saved:[],notes:{},recent:[],days:[],xp:0,reviews:{},quiz:{},reports:[],dark:true,lowGraphics:false,name:''};
export function today(date=new Date()){const p=(n:number)=>String(n).padStart(2,'0');return date.getFullYear()+'-'+p(date.getMonth()+1)+'-'+p(date.getDate());}
export function offsetDate(n:number,date=new Date()){let next=new Date(date);next.setDate(next.getDate()+n);return today(next);}
export function addActivity(p:Progress,xp=0,date=today()):Progress{return {...p,days:[...new Set([...p.days,date])],xp:p.xp+xp};}
export function complete(p:Progress,id:string){return p.done.includes(id)?p:addActivity({...p,done:[...p.done,id]},25);}
export function streak(days:string[],date=new Date()){const d=new Set(days);let n=0,i=d.has(today(date))?0:-1;while(d.has(offsetDate(i,date))){i--;n++;}return n;}
export function nextReview(previous:Review|undefined,correct:boolean,date=new Date()):Review{const interval=correct?Math.min(45,Math.max(2,(previous?.interval??1)*2)):1;return{interval,due:offsetDate(interval,date)};}
export function download(name:string,content:string,mime='text/plain'){const url=URL.createObjectURL(new Blob([content],{type:mime}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
const strings=(x:unknown):string[]=>Array.isArray(x)?x.filter((y):y is string=>typeof y==='string'):[];const obj=(x:unknown):Record<string,unknown>=>x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{};
export function normalize(data:unknown):Progress{
 const x=obj(data);const notes=Object.fromEntries(Object.entries(obj(x.notes)).filter(([,v])=>typeof v==='string')) as Progress['notes'];
 const reviews=Object.fromEntries(Object.entries(obj(x.reviews)).filter(([,v])=>typeof obj(v).due==='string'&&typeof obj(v).interval==='number')) as Progress['reviews'];
 const quiz=Object.fromEntries(Object.entries(obj(x.quiz)).filter(([,v])=>typeof v==='number')) as Progress['quiz'];
 const reports=Array.isArray(x.reports)?x.reports.filter(v=>typeof obj(v).title==='string'&&typeof obj(v).date==='string'&&typeof obj(v).score==='number') as Report[]:[];
 return {done:strings(x.done),saved:strings(x.saved),notes,recent:strings(x.recent),days:strings(x.days),xp:typeof x.xp==='number'&&Number.isFinite(x.xp)?Math.max(0,x.xp):0,reviews,quiz,reports,dark:typeof x.dark==='boolean'?x.dark:true,lowGraphics:x.lowGraphics===true,name:typeof x.name==='string'?x.name.slice(0,80):''};
}
export const rubric=[
 {name:'Requirements',points:20,description:'Specific user actions and a numeric service objective.',keywords:['user','request','scope','latency','availability','slo','requirement','must']},
 {name:'Architecture',points:25,description:'Clear components, ownership, and a traceable request path.',keywords:['api','database','service','queue','client','cache','gateway','partition']},
 {name:'Scaling',points:20,description:'Evidence of volume estimates or a bottleneck and a practical response.',keywords:['rps','throughput','shard','replica','scale','load','cache','hotspot']},
 {name:'Reliability',points:15,description:'Handling of failures, recovery and data correctness.',keywords:['failover','retry','timeout','idempot','recover','backup','monitor','dead letter']},
 {name:'Security',points:10,description:'Access control or sensitive-data safeguards.',keywords:['auth','permission','encryp','tls','token','rate limit','audit']},
 {name:'Cost & trade-offs',points:10,description:'An alternative and an explicit cost or complexity trade-off.',keywords:['cost','trade-off','tradeoff','alternative','budget','storag','complexity']},
];
export function assess(answers:string[]){const all=answers.join(' ').toLowerCase();return rubric.map(r=>{const hits=r.keywords.filter(k=>all.includes(k));return {...r,hits,score:Math.round(r.points*Math.min(1,hits.length/3))};});}

