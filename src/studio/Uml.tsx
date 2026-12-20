'use client';
import {useMemo,useState} from 'react';
import {Button} from '@/components/ui/button';
type Link={from:string;to:string;label:string};
export default function Uml({source}:{source:string}){
 const graph=useMemo(()=>{
  const nodes=new Set<string>();const links:Link[]=[];const members:Record<string,string[]>={};
  let current='';
  for(const line of source.split('\n').slice(1)){
   const row=line.trim();
   const cls=row.match(/^(?:class|participant)\s+(\w+)/);
   if(cls){nodes.add(cls[1]);if(row.endsWith('{')){current=cls[1];members[current]=[];}continue;}
   if(row==='}'){current='';continue;}if(current){members[current].push(row);continue;}
   const link=row.match(/^(\[\*\]|\w+)\s*(?:"[^"]*"\s*)?(-->>|->>|--> |-->|<\|\.\.|<\|--|\*--|\.\.>)\s*(?:"[^"]*"\s*)?(\[\*\]|\w+)(?::\s*(.*))?/);
   if(link){let [,from,edge,to,label]=link;from=from==='[*]'?'Entry / exit':from;to=to==='[*]'?'Entry / exit':to;nodes.add(from);nodes.add(to);links.push({from,to,label:label||({'<|..':'implements','<|--':'extends','*--':'composition','..>':'depends on'}[edge]??'sends to')});}
  }
  return {nodes:[...nodes],links,members};
 },[source]);
 const [active,setActive]=useState(0);const [picked,setPicked]=useState('');
 const link=graph.links[active];
 return <div className="uml"><div className="eyebrow">INTERACTIVE OBJECT MODEL</div><div className="uml-nodes" aria-label="Objects">{graph.nodes.map(n=><button key={n} aria-pressed={n===picked} onClick={()=>setPicked(n)} className={'btn btn-outline '+((n===link?.from||n===link?.to||n===picked)?'uml-active':'')}><strong>{n}</strong>{graph.members[n]?.map(x=><code key={x}>{x}</code>)}</button>)}</div>
 {graph.links.length>0&&<div className="uml-path"><div aria-live="polite"><strong>{link?.from}</strong> → <strong>{link?.to}</strong> · {link?.label}</div><Button size="sm" variant="outline" onClick={()=>setActive((active+1)%graph.links.length)}>Next relationship ({active+1}/{graph.links.length})</Button></div>}
 {picked&&<p className="muted">Selected object: {picked}{graph.members[picked]?.length?' · '+graph.members[picked].length+' members':''}.</p>}</div>;
}
