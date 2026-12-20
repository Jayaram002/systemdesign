'use client';
import dynamic from 'next/dynamic';
import { Component, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { SceneProps } from './LabScene';
import { active, blocked, colorOf, descriptions, failed, graphFor, identify, initial, layout, measure, scenarioLabels, shardCounts } from './engine';
import type { Scenario, ScenarioGraph, Settings } from './engine';
import css from './Lab.module.css';

const Scene = dynamic<SceneProps>(()=>import('./LabScene'),{ssr:false,loading:()=> <div className={css.loading} role="status">Loading 3D renderer…</div>});
export type LabProps={scenario?:string;custom?:ScenarioGraph;lowGraphics?:boolean};
class RenderBoundary extends Component<{fallback:ReactNode;children:ReactNode},{broken:boolean}>{
 state={broken:false};
 static getDerivedStateFromError(){return {broken:true}}
 render(){return this.state.broken?this.props.fallback:this.props.children}
}
const svgX=(x=0)=>350+x*49;
const svgY=(y=0)=>174+y*44;
function FlatScene({graph,scenario,settings,routes,chosen,onSelect,running,speed}:SceneProps){
 const svg=useRef<SVGSVGElement>(null);
 const nodes=new Map(graph.nodes.map(n=>[n.id,n]));
 const live=new Set(routes.map(e=>e.source+'>'+e.target));
 useEffect(()=>{if(running)svg.current?.unpauseAnimations?.();else svg.current?.pauseAnimations?.()},[running]);
 return <svg ref={svg} viewBox="0 0 700 345" className={css.svg} aria-label="Interactive 2D architecture diagram">
 {graph.edges.map((e,i)=>{
   const a=nodes.get(e.source),b=nodes.get(e.target);if(!a||!b)return null;
   const on=live.has(e.source+'>'+e.target),down=blocked(scenario,settings,e);
   const x=svgX(a.x),y=svgY(a.y),bx=svgX(b.x),by=svgY(b.y);
   return <g key={i}><line x1={x} y1={y} x2={bx} y2={by} stroke={down?'#fb7188':on?'#789dbf':'#384c69'} strokeWidth={on?2.4:1.4} strokeDasharray={down?'5 5':undefined}/>
   {on&&(running?<><circle r="4.5" fill="#6cb4ff"><animateMotion dur={(1.7/speed)+'s'} path={'M '+x+' '+y+' L '+bx+' '+by} repeatCount="indefinite"/></circle><circle r="3.5" fill="#59e39d"><animateMotion begin=".5s" dur={(2/speed)+'s'} path={'M '+bx+' '+by+' L '+x+' '+y} repeatCount="indefinite"/></circle></>:<circle r="4" fill="#6cb4ff" cx={(x+bx)/2} cy={(y+by)/2}/>)}</g>
 })}
 {graph.nodes.map(n=>{
   const down=failed(scenario,settings,n.id),c=down?'#fb7188':colorOf(n.kind),sel=chosen===n.id;
   return <g role="button" tabIndex={0} aria-label={n.label+(down?' offline':' online')} aria-pressed={sel}
    transform={'translate('+svgX(n.x)+','+svgY(n.y)+')'} key={n.id}
    className={css.planNode} onClick={()=>onSelect(n.id)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(n.id)}}}>
    <rect x="-21" y="-19" width="42" height="38" rx="9" fill="#172743" stroke={c} strokeWidth={sel?4:2}/>
    <circle cy="-4" r="5" fill={c}/><path d="M -8 7 L 8 7" stroke={c} strokeWidth="1.5" strokeLinecap="round"/>
    <text className={css.svgLabel} x="0" y="34" textAnchor="middle">{n.label}</text>
   </g>
 })}
 </svg>;
}
function Slider({label,value,min,max,step=1,display,onChange}:{label:string;value:number;min:number;max:number;step?:number;display:string;onChange:(v:number)=>void}){
 return <label className={css.slider}><span>{label}<b>{display}</b></span><input type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(+e.target.value)}/></label>;
}
function Inspector({current,custom,lowGraphics=false}:{current:Scenario;custom?:ScenarioGraph;lowGraphics?:boolean}){
 const [p,change]=useState<Settings>({...initial});
 const [running,play]=useState(true),[speed,setSpeed]=useState(1),[scene,useScene]=useState<'2d'|'3d'>('2d');
 const [count,tick]=useState(0),[backlog,setBacklog]=useState(0),[chosen,select]=useState(''),[wide,enlarge]=useState(false);
 const [cameraRevision,resetCamera]=useState(0);
 const [stage,setStage]=useState<number|null>(null);
 const [can3d,allow3d]=useState(false);
 const host=useRef<HTMLDivElement>(null);
 const set=(value:Partial<Settings>)=>change(old=>({...old,...value}));
 const offline=(id:string)=>set({offline:p.offline.includes(id)?p.offline.filter(x=>x!==id):[...p.offline,id]});
 const graph=useMemo(()=>layout(graphFor(current,p,custom)),[current,p,custom]);
 const routes=active(current,p,graph,count);
 const m=measure(current,p,graph);
 const node=graph.nodes.find(n=>n.id===chosen)||graph.nodes[0];
 const small=lowGraphics;
 const found=graph.nodes.length>0;
 useEffect(()=>{
   const mq=window.matchMedia('(prefers-reduced-motion: reduce)');
   try{
     const el=document.createElement('canvas');
     const ctx=el.getContext('webgl2');
     if(ctx){allow3d(true);if(!lowGraphics&&!mq.matches)useScene('3d');}
   }catch{}
   if(mq.matches)play(false);
 },[lowGraphics]);
 useEffect(()=>{
   if(!running)return;
   const timer=window.setInterval(()=>{
     tick(x=>x+1);
     if(current==='kafka'&&!p.offline.includes('broker'))setBacklog(x=>p.consumerPaused?Math.min(999999,x+Math.round(m.rps*.75)):Math.max(0,x-Math.max(2,90-m.rps)));
   },1100/speed);
   return ()=>window.clearInterval(timer);
 },[current,running,speed,p.consumerPaused,p.offline,m.rps]);
 useEffect(()=>{
    if(!wide)return;
    const leave=(e:KeyboardEvent)=>{if(e.key==='Escape')enlarge(false)};
    window.addEventListener('keydown',leave);return ()=>window.removeEventListener('keydown',leave);
 },[wide]);
 const changeWide=()=>enlarge(!wide);
 const walk=(n:number)=>{play(false);setStage(x=>Math.max(0,Math.min(Math.max(0,routes.length),x===null?0:x+n)));};
 const selectedRoutes=stage===null?routes:stage===routes.length?routes.slice(-1):routes.slice(stage,stage+1);
 const props:SceneProps={graph,scenario:current,settings:p,routes:selectedRoutes,chosen:node?.id,onSelect:select,running,speed,low:small,cameraRevision};
 const route=selectedRoutes.map(e=>{const a=graph.nodes.find(n=>n.id===e.source)?.label,b=graph.nodes.find(n=>n.id===e.target)?.label;return a&&b?a+' → '+b:null}).filter(Boolean);
 return <div ref={host} className={wide?css.wide:css.lab}>
  <header className={css.header}><div><small>ARCHITECTURE SIMULATOR</small><h2>{scenarioLabels[current]}</h2></div>
  <div className={css.actions}>
    <button type="button" aria-pressed={scene==='2d'} onClick={()=>useScene('2d')}>2D</button>
    <button type="button" aria-pressed={scene==='3d'} disabled={!can3d} title={!can3d?'WebGL 2 is unavailable; use 2D.':undefined} onClick={()=>useScene('3d')}>3D</button>
    <button type="button" aria-pressed={wide} onClick={changeWide}>{wide?'Exit full screen':'Full screen'}</button>
  </div></header>
  <div className={css.viewport}>
    {found?(scene==='3d'&&can3d?<RenderBoundary key={scene} fallback={<><div className={css.notice} role="status">WebGL could not start. Showing the 2D view.</div><FlatScene {...props}/></>}>
      <Scene {...props}/><button type="button" className={css.resetCamera} onClick={()=>resetCamera(n=>n+1)}>Reset camera</button>
    </RenderBoundary>:<FlatScene {...props}/>):<p className={css.loading}>Add a component to see your architecture.</p>}
    <div aria-hidden className={css.hud}><i className={running?css.dot:css.pauseDot}/>{running?'Running':'Paused'} · {scene==='3d'&&can3d?'3D':'2D'}</div>
  </div>
  <div className={css.caption}>
    <span>{scene==='3d'&&can3d?'Drag to orbit • Scroll or pinch to zoom':'Select a node to inspect it'}</span>
    <span><i style={{background:'#6cb4ff'}}/>Request <i style={{background:'#59e39d'}}/>Response <i style={{background:'#fb7188'}}/>Failure</span>
  </div>
  <div className={css.controls}>
    <div className={css.actions}>
      <button type="button" onClick={()=>{setStage(null);play(x=>!x)}}>{running?'Pause':'Play'}</button>
      <button type="button" onClick={()=>walk(-1)} aria-label="Previous step">←</button>
      <button type="button" onClick={()=>walk(1)}>Step forward</button>
      <button type="button" onClick={()=>{tick(0);setStage(null);setBacklog(0);change({...initial});resetCamera(x=>x+1)}}>Restart</button>
      <label>Speed <select value={speed} onChange={e=>setSpeed(+e.target.value)}><option value=".5">0.5×</option><option value="1">1×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></label>
    </div>
    <div className={css.params}>
      <Slider label="Traffic" min={0} max={current==='load-balancer'?300:250} step={5} value={p.rate} display={p.rate+' rps'} onChange={rate=>set({rate})}/>
      <Slider label="Network delay" min={0} max={250} step={5} value={p.latency} display={p.latency+' ms'} onChange={latency=>set({latency})}/>
      {current==='load-balancer'&&<>
       <Slider label="Server count" min={1} max={6} value={p.servers} display={String(p.servers)} onChange={servers=>set({servers})}/>
       <label className={css.option}>Strategy <select value={p.algorithm} onChange={e=>set({algorithm:e.target.value})}>{['Round robin','Weighted round robin','Least connections','Hash-based affinity'].map(a=><option key={a}>{a}</option>)}</select></label>
       <label className={css.option}><input type="checkbox" checked={p.autoscale} onChange={e=>set({autoscale:e.target.checked})}/> Autoscale by demand</label>
      </>}
      {current==='sharding'&&<><label className={css.option}>Shard key <select value={p.skew?'region':'account'} onChange={e=>set({skew:e.target.value==='region'})}><option value="account">Account ID (balanced)</option><option value="region">Region ID (skewed)</option></select></label><button type="button" onClick={()=>set({records:Math.min(10000,p.records+24)})}>Insert 24 records</button></>}
      {(current==='cap'||current==='failover')&&<>
       <button type="button" aria-pressed={p.partition} onClick={()=>set({partition:!p.partition})}>{p.partition?'Restore network link':'Partition network'}</button>
       <label className={css.option}>Partition policy <select value={p.availability?'ap':'cp'} onChange={e=>set({availability:e.target.value==='ap'})}><option value="cp">Prefer consistency</option><option value="ap">Prefer availability</option></select></label>
      </>}
      {current==='kafka'&&<>
       <button type="button" aria-pressed={p.consumerPaused} onClick={()=>set({consumerPaused:!p.consumerPaused})}>{p.consumerPaused?'Restart consumer':'Pause consumer'}</button>
       <button type="button" onClick={()=>{set({replay:p.replay+1});setBacklog(n=>n+50);tick(0)}}>Replay 50 messages</button>
      </>}
      {(current==='cache'||current==='cdn')&&<Slider label="Cache hits" min={0} max={100} step={5} value={p.cacheHit} display={p.cacheHit+'%'} onChange={cacheHit=>set({cacheHit})}/>}
    </div>
  </div>
  <div className={css.lower}>
   <section aria-label="Simulation estimates" className={css.panel}>
    <h3>Estimated metrics</h3>
    <div className={css.metrics}>{[
      ['Throughput',m.rps+' rps'],['Latency',m.latency+' ms'],['Errors',m.error.toFixed(1)+'%'],['Request success',m.availability.toFixed(1)+'%'],['CPU demand',m.cpu+'%'],['Model cost','$'+m.monthly+'/mo']].map(([k,v])=><div key={k}><span>{k}</span><b>{v}</b></div>)}
    </div>
    <p>{m.story}</p>
    {current==='kafka'&&<p><b>{backlog}</b> pending messages in the demonstration buffer.</p>}
    {current==='sharding'&&<div className={css.shards}>{shardCounts(p.records,p.skew).map((n,i)=><span key={i}>Shard {i+1}: <b>{n}</b></span>)}</div>}
    {current==='load-balancer'&&<div className={css.shards}>{graph.nodes.filter(n=>n.kind==='service').map((n,i)=>{
      const healthy=graph.nodes.filter(x=>x.kind==='service'&&!failed(current,p,x.id));
      const first=healthy[0]?.id===n.id;
      const weight=p.algorithm==='Weighted round robin'?(first?3:1):1;
      const usage=failed(current,p,n.id)?0:Math.min(100,Math.round(p.rate*weight/Math.max(1,healthy.length+(p.algorithm==='Weighted round robin'?2:0))/60*100));
      return <span key={n.id}>Server {i+1}: <b>{failed(current,p,n.id)?'Down':usage+'%'}</b></span>;
     })}</div>}
    <p className={css.muted}>Toy capacity and list-price assumptions, not measured production benchmarks. Cost excludes network charges.</p>
   </section>
   <section aria-label="Component inspector" className={css.panel}>
     <h3>Component inspector</h3>
     {found&&node?<><label className={css.option}>Select component <select value={node.id} onChange={e=>select(e.target.value)}>{graph.nodes.map(n=><option key={n.id} value={n.id}>{n.label}</option>)}</select></label>
     <p><b style={{color:failed(current,p,node.id)?'#eb6680':colorOf(node.kind)}}>{node.label}</b> · {failed(current,p,node.id)?'Offline':'Online'}</p><p>{descriptions[node.kind]||'This node participates in the configured request path.'}</p>
     {node.kind!=='client'&&!(current==='kafka'&&node.id==='consumer')&&<button type="button" onClick={()=>offline(node.id)}>{p.offline.includes(node.id)?'Restore component':'Simulate failure'}</button>}
     <p className={css.muted}>{stage===null?'Active routes':stage===routes.length?'Response step':'Request step '+(stage+1)}: {route.length?route.join(' · '):'No active request route.'}</p></>:<p>Add nodes to enable inspection.</p>}
   </section>
  </div>
 </div>;
}
export default function Lab({scenario,custom,lowGraphics}:LabProps){
 const current=identify(scenario,custom);
 return <Inspector key={current} current={current} custom={custom} lowGraphics={lowGraphics}/>;
}

