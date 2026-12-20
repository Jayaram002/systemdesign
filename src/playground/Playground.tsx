'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useState, type ChangeEvent, type DragEvent } from 'react';
import { Background, Controls, Panel, Position, ReactFlow, applyEdgeChanges, applyNodeChanges, type Connection, type Edge, type Node, type ReactFlowInstance } from '@xyflow/react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import '@xyflow/react/dist/style.css';
import styles from './playground.module.css';
import { assess, initial, makeNode, makeWire, palette, type Config, type GraphNode, type Kind, type Snapshot, type Wire } from './engine';

const Lab = dynamic(() => import('../sim/Lab'), {
  ssr: false, loading: () => <p role="status">Loading the 3D architecture…</p>,
});
type FlowNode = Node<Config>;
type FlowEdge = Edge<NonNullable<Wire['data']>>;
type State = { graph: Snapshot; saved: Snapshot[] };
const useGraph = create<State>()(persist<State>(() => ({
  graph: initial,
  saved: [],
}), {name: 'systemdesign-3d-playground-v1', skipHydration: true}));
const edit = (fn: (g:Snapshot)=>Snapshot) => useGraph.setState(s=>({graph:fn(s.graph)}));
const nextID = () => globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)+Math.random().toString(36).slice(2);
const number = (n: number, digits = 0) => new Intl.NumberFormat('en-US', {maximumFractionDigits: digits}).format(n);
function download(blob: Blob, name:string) {
  const url=URL.createObjectURL(blob);
  const el=document.createElement('a');
  el.href=url;
  el.download=name;
  document.body.append(el);
  el.click();
  el.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const fileName = (name:string) => name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80)||'architecture';
const xml = (s:string) => s.replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]??c));
function exportSvg(g:Snapshot) {
  const minX=Math.min(0,...g.nodes.map(n=>n.position.x))-36;
  const minY=Math.min(0,...g.nodes.map(n=>n.position.y))-56;
  const width=Math.max(360,...g.nodes.map(n=>n.position.x+190))-minX+30;
  const height=Math.max(200,...g.nodes.map(n=>n.position.y+86))-minY+42;
  const byId=Object.fromEntries(g.nodes.map(n=>[n.id,n]));
  const rect = (n:GraphNode) => '<g transform="translate('+n.position.x+','+n.position.y+')"><rect fill="#16233e" stroke="'+palette[n.data.kind].color+'" width="170" height="50" rx="10"/><text x="12" y="30" fill="#f8fafc">'+xml(n.data.label.slice(0,24))+'</text></g>';
  const line = (e:Wire) => {
    const a=byId[e.source],b=byId[e.target]; if(!a||!b)return '';
    return '<line x1="'+(a.position.x+170)+'" y1="'+(a.position.y+25)+'" x2="'+b.position.x+'" y2="'+(b.position.y+25)+'" stroke="'+(e.data?.blocked?'#f87171':'#60a5fa')+'" stroke-width="2" marker-end="url(#arrow)"/>';
  };
  const svg='<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="'+[minX,minY,width,height].join(' ')+'" width="'+width+'" height="'+height+'" font-family="system-ui, sans-serif" font-size="14"><title>'+xml(g.name)+'</title><defs><marker id="arrow" markerWidth="9" markerHeight="7" refX="8" refY="3.5" orient="auto"><path d="M0 0L9 3.5L0 7Z" fill="#60a5fa"/></marker></defs><rect x="'+minX+'" y="'+minY+'" width="'+width+'" height="'+height+'" fill="#0b1223"/><text x="'+(minX+24)+'" y="'+(minY+32)+'" fill="#fff" font-size="18">'+xml(g.name)+'</text>'+g.edges.map(line).join('')+g.nodes.map(rect).join('')+'</svg>';
  download(new Blob([svg],{type:'image/svg+xml'}),fileName(g.name)+'.svg');
}
const asRecord=(x:unknown):Record<string,unknown> => x && typeof x==='object' ? x as Record<string,unknown> : {};
function unpack(value:unknown):Snapshot {
  const data = asRecord(value);
  if (!Array.isArray(data.nodes) || !Array.isArray(data.edges) || data.nodes.length>100 || data.edges.length>300) throw new Error('Choose a SystemDesign 3D JSON export with at most 100 components and 300 links.');
  const safe=(v: unknown, alt:number, low:number, high:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(low,Math.min(high,v)):alt;
  const ids=new Set<string>();
  const nodes=data.nodes.map((entry:unknown,i:number)=>{
    const n=asRecord(entry), pos=asRecord(n.position), d=asRecord(n.data);
    if(typeof n.id!=='string' || n.id.length>160 || ids.has(n.id) || typeof d.kind!=='string' || !Object.prototype.hasOwnProperty.call(palette,d.kind)) throw new Error('An imported component has an invalid ID or kind.');
    ids.add(n.id);
    const b=makeNode(d.kind as Kind,n.id,safe(pos.x,180*i,-20000,20000),safe(pos.y,0,-20000,20000));
    b.data={...b.data,label:typeof d.label==='string'?d.label.slice(0,64)||b.data.label:b.data.label,capacity:safe(d.capacity,b.data.capacity,1,100000),baseLatency:safe(d.baseLatency,b.data.baseLatency,0,2000),cacheHit:safe(d.cacheHit,75,0,100),monthlyCost:safe(d.monthlyCost,b.data.monthlyCost,0,10000),replicas:Math.round(safe(d.replicas,1,1,12)),down:d.down===true,failover:d.failover===true};
    return b;
  });
  const links=new Set<string>();
  const edges=data.edges.map((entry:unknown)=>{
    const e=asRecord(entry),d=asRecord(e.data);
    if(typeof e.source!=='string'||typeof e.target!=='string'||!ids.has(e.source)||!ids.has(e.target)||e.source===e.target)throw new Error('An imported link references an invalid component.');
    const w=makeWire(e.source,e.target);
    if(links.has(w.id)) throw new Error('An imported architecture has duplicate links.');
    links.add(w.id);
    return {...w,data:{latency:safe(d.latency,4,0,1000),blocked:d.blocked===true}};
  });
  return {id:'draft',name:typeof data.name==='string'?data.name.slice(0,100)||'Imported architecture':'Imported architecture',nodes,edges,traffic:safe(data.traffic,440,0,10000),autoScale:data.autoScale===true};
}

const kindForLab: Record<Kind,string> = {client:'client',dns:'network',lb:'network',gateway:'network',server:'service',service:'service',db:'database',cache:'cache',kafka:'queue',queue:'queue',cdn:'cache',firewall:'network',storage:'database',model:'service',vector:'database'};

export default function Playground({lowGraphics=false}: {lowGraphics?: boolean} = {}) {
  const graph=useGraph(s=>s.graph), saved=useGraph(s=>s.saved);
  const [ready,setReady]=useState(false),[mode,setMode]=useState<'build'|'3d'|'saved'>('build');
  const [selection,setSelection]=useState(''),[selectedWire,setSelectedWire]=useState('');
  const [from,setFrom]=useState(''),[to,setTo]=useState(''),[other,setOther]=useState('');
  const [flow,setFlow]=useState<ReactFlowInstance<FlowNode,FlowEdge>|null>(null);
  const [notice,setNotice]=useState('');
  const loaded = graph.id === 'draft' ? '' : graph.id;
  useEffect(()=>{ Promise.resolve(useGraph.persist?.rehydrate()).catch(()=>{}).finally(()=>setReady(true)); },[]);
  const out=useMemo(()=>assess(graph),[graph]);
  const chosen=graph.nodes.find(n=>n.id===selection);
  const wire=graph.edges.find(e=>e.id===selectedWire);
  const alternative=saved.find(g=>g.id===other);
  const alt=useMemo(()=>alternative?assess(alternative):null,[alternative]);
  const canvasNodes:FlowNode[]=graph.nodes.map(n=>({...n,sourcePosition:Position.Right,targetPosition:Position.Left,selected:n.id===selection,style:{
    borderColor:n.data.down?'#f87171':palette[n.data.kind].color,borderWidth:n.id===selection?2:1,
    background:'var(--play-canvas-node, #152038)',color:'#f8fafc',borderRadius:10,width:158,
    opacity:n.data.down&&!n.data.failover?0.52:1,fontWeight:600,fontSize:12,
  }}));
  const canvasEdges:FlowEdge[]=graph.edges.map(e=>({...e,selected:e.id===selectedWire,animated:!e.data?.blocked&&!lowGraphics,
    style:{stroke:e.data?.blocked?'#fb7185':'#60a5fa',strokeWidth:e.id===selectedWire?3:2,strokeDasharray:e.data?.blocked?'6 6':undefined}}));
  const custom=useMemo(()=>({nodes:graph.nodes.map(n=>({id:n.id,label:n.data.label+(n.data.down?(n.data.failover?' (standby)':' (offline)'):''),kind:kindForLab[n.data.kind],x:n.position.x,y:n.position.y})),edges:graph.edges.filter(e=>!e.data?.blocked).map(({source,target})=>({source,target}))}),[graph.nodes,graph.edges]);
  function add(kind:Kind,position?:{x:number;y:number}) {
    if (graph.nodes.length>=100) return setNotice('This canvas supports up to 100 components.');
    const n=graph.nodes.length, id=nextID(), x=position?.x??(n%4)*185, y=position?.y??Math.floor(n/4)*125;
    edit(g=>({...g,nodes:[...g.nodes,makeNode(kind,id,x,y)]}));
    setSelection(id); setSelectedWire(''); setNotice(palette[kind].title+' added.');
  }
  function link(source:string,target:string) {
    if(!source||!target||source===target) return setNotice('Choose two different components to connect.');
    if(graph.edges.some(e=>e.source===source&&e.target===target)) return setNotice('These components are already connected in that direction.');
    const e=makeWire(source,target);
    edit(g=>({...g,edges:[...g.edges,e]})); setSelectedWire(e.id);setSelection('');setNotice('Link added.');
  }
  function connect(c:Connection) {link(c.source,c.target);}
  function selectNode(id:string) {setSelection(id);setSelectedWire('');}
  function updateNode(delta:Partial<Config>) { if(chosen)edit(g=>({...g,nodes:g.nodes.map(n=>n.id===chosen.id?{...n,data:{...n.data,...delta}}:n)})); }
  function updateWire(delta:NonNullable<Wire['data']>) { if(wire)edit(g=>({...g,edges:g.edges.map(e=>e.id===wire.id?{...e,data:{...e.data,...delta}}:e)})); }
  function clearSelection(){setSelection('');setSelectedWire('');setFrom('');setTo('');}
  function remove() {
    if(chosen)edit(g=>({...g,nodes:g.nodes.filter(n=>n.id!==chosen.id),edges:g.edges.filter(e=>e.source!==chosen.id&&e.target!==chosen.id)}));
    if(wire)edit(g=>({...g,edges:g.edges.filter(e=>e.id!==wire.id)}));
    clearSelection();
    setNotice('Selection removed.');
  }
  function restore(snapshot:Snapshot) { edit(()=>({...snapshot})); clearSelection();setNotice('Loaded '+snapshot.name+'.');setMode('build'); }
  function reset(empty=false){restore(empty?{...initial,name:'Untitled architecture',nodes:[],edges:[]}:initial);}
  function save(copy=false) {
    const id=copy||!loaded?nextID():loaded;
    const s={...graph,id,name:graph.name.trim()||'Untitled architecture'};
    useGraph.setState(v=>({graph:s,saved:[s,...v.saved.filter(old=>old.id!==id)].slice(0,25)}));setNotice('Saved '+s.name+' to this browser.');
  }
  function erase(id:string){useGraph.setState(v=>({graph:loaded===id?{...v.graph,id:'draft'}:v.graph,saved:v.saved.filter(s=>s.id!==id)}));if(other===id)setOther('');setNotice('Saved copy removed. Current canvas was not changed.');}
  async function importFile(e:ChangeEvent<HTMLInputElement>){
    const f=e.target.files?.[0];e.target.value='';if(!f)return;
    try {if(f.size>1024*1024) throw new Error('The file exceeds 1 MB.');restore(unpack(JSON.parse(await f.text())));}
    catch(err){setNotice(err instanceof Error?err.message:'Could not import this architecture.');}
  }
  function drop(e:DragEvent<HTMLDivElement>) {
    e.preventDefault();
    const kind=e.dataTransfer.getData('application/systemdesign3d') as Kind;
    if(!Object.prototype.hasOwnProperty.call(palette,kind))return;
    const rect=e.currentTarget.getBoundingClientRect();
    const x=(e.clientX-rect.left)/rect.width*620;
    const y=(e.clientY-rect.top)/rect.height*340;
    add(kind,flow?.screenToFlowPosition({x:e.clientX,y:e.clientY}) ?? {x,y});
  }
  const keyRows: { label:string; value:string; reference?:string }[]=[
    {label:'Throughput',value:number(out.success,0)+' /s',reference:alt?number(alt.success,0)+' /s':undefined},
    {label:'Mean latency',value:out.latency?number(out.latency,1)+' ms':'—',reference:alt?(alt.latency?number(alt.latency,1)+' ms':'—'):undefined},
    {label:'Error rate',value:number(out.errors,1)+'%',reference:alt?number(alt.errors,1)+'%':undefined},
    {label:'Request success',value:number(out.availability,1)+'%',reference:alt?number(alt.availability,1)+'%':undefined},
    {label:'Peak utilization',value:out.busiest?number(out.metrics[out.busiest.id].utilization,1)+'%':'—',reference:alt?(alt.busiest?number(alt.metrics[alt.busiest.id].utilization,1)+'%':'—'):undefined},
    {label:'Illustrative cost',value:'$'+number(out.cost,2)+'/mo',reference:alt?'$'+number(alt.cost,2)+'/mo':undefined},
  ];
  const constraints=(name:keyof Config,caption:string,value:number,lo:number,hi:number)=>(
    <label className={styles.field}>{caption}<input type="number" min={lo} max={hi} value={value} onChange={e=>{const v=e.target.valueAsNumber;if(Number.isFinite(v))updateNode({[name]:Math.min(hi,Math.max(lo,v))});}}/></label>
  );
  if(!ready)return <div className={styles.shell} role="status">Loading your local architecture…</div>;
  return <section className={styles.shell} aria-label="System design architecture playground">
    <header className={styles.hero}>
      <div><p className={styles.kicker}>ARCHITECTURE WORKSPACE</p><h2>Build, break, compare.</h2><p>Wire together a design, then change the traffic or fail a dependency to see what happens.</p></div>
      <label className={styles.field}>Architecture name<input value={graph.name} maxLength={100} onChange={e=>edit(g=>({...g,name:e.target.value}))}/></label>
    </header>
    <nav className={styles.actions} aria-label="Playground views">
      <button type="button" aria-pressed={mode==='build'} onClick={()=>setMode('build')}>Graph editor</button>
      <button type="button" aria-pressed={mode==='3d'} onClick={()=>setMode('3d')}>Explore in 3D</button>
      <button type="button" aria-pressed={mode==='saved'} onClick={()=>setMode('saved')}>Saved ({saved.length})</button>
      <span className={styles.spacer}/>
      <button type="button" onClick={()=>save()}>Save</button>
      <button type="button" onClick={()=>save(true)}>Save a copy</button>
      <button type="button" onClick={()=>download(new Blob([JSON.stringify(graph,null,2)],{type:'application/json'}),fileName(graph.name)+'.json')}>Export JSON</button>
      <button type="button" onClick={()=>exportSvg(graph)}>Export SVG</button>
      <label className={styles.upload}>Import JSON<input type="file" accept=".json,application/json" onChange={importFile}/></label>
    </nav>
    <p className={styles.status} role="status">{notice||'Draft changes are stored locally in this browser.'}</p>
    <div className={styles.estimates} aria-label="Simulated estimates">
      {keyRows.map(m=><div key={m.label}><span>{m.label}</span><strong>{m.value}</strong>{m.reference!==undefined?<small>Saved: {m.reference}</small>:null}</div>)}
    </div>
    <p className={styles.caption}>Teaching estimates, not production benchmarks. Links split traffic evenly, caches resolve hits locally, standby capacity is illustrative, and cycles are reported rather than replayed. Availability is estimated successful request share at this load, not an SLA.</p>
    {out.cycle?<p className={styles.warning} role="alert">The graph has a cycle. Remove the loop to estimate a single request lifecycle.</p>:null}
    <div className={styles.settings}>
      <label>Incoming traffic <strong>{number(graph.traffic)} req/s</strong>
        <input type="range" min={0} max={10000} step={10} value={graph.traffic} onChange={e=>edit(g=>({...g,traffic:Number(e.target.value)}))}/>
      </label>
      <label className={styles.check}><input type="checkbox" checked={graph.autoScale} onChange={e=>edit(g=>({...g,autoScale:e.target.checked}))}/> Auto-scale services</label>
      <label className={styles.field}>Compare with saved snapshot<select value={other} onChange={e=>setOther(e.target.value)}><option value="">No comparison</option>{saved.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}</select></label>
    </div>
    {mode==='build'&& <div className={styles.grid}>
      <aside className={styles.palette} aria-label="Component catalog">
        <h3>Components</h3>
        <p>Click to add, or drag onto the canvas.</p>
        {(Object.entries(palette) as [Kind,(typeof palette)[Kind]][]).map(([kind,c])=>
          <button key={kind} type="button" draggable onDragStart={e=>{e.dataTransfer.setData('application/systemdesign3d',kind);e.dataTransfer.effectAllowed='copy';}} onClick={()=>add(kind)}><i style={{background:c.color}} aria-hidden="true"/>{c.title}<span aria-hidden="true">＋</span></button>)}
      </aside>
      <div className={styles.canvasWrap}>
        <div className={styles.canvas} onDragOver={e=>{e.preventDefault();e.dataTransfer.dropEffect='copy';}} onDrop={drop}>
          <ReactFlow<FlowNode,FlowEdge> fitView minZoom={0.15} maxZoom={2} nodes={canvasNodes} edges={canvasEdges} onInit={setFlow}
            onNodeClick={(_,n)=>selectNode(n.id)} onEdgeClick={(_,e)=>{setSelectedWire(e.id);setSelection('');}}
            onPaneClick={clearSelection} onConnect={connect}
            onNodesChange={c=>edit(g=>{
              const updated=applyNodeChanges(c,g.nodes as FlowNode[]), nodes=updated.map(n=>({id:n.id,position:n.position,data:n.data,measured:n.measured}));
              const alive=new Set(nodes.map(n=>n.id));
              return {...g,nodes,edges:g.edges.filter(e=>alive.has(e.source)&&alive.has(e.target))};
            })}
            onEdgesChange={c=>edit(g=>({...g,edges:applyEdgeChanges(c,g.edges as FlowEdge[]).map(e=>({id:e.id,source:e.source,target:e.target,data:e.data}))}))}>
            <Background color="#334563" gap={22} size={1}/>
            <Controls/>
            <Panel position="top-right"><div className={styles.actions}><button type="button" onClick={()=>reset()}>Starter design</button><button type="button" onClick={()=>reset(true)}>New blank</button></div></Panel>
          </ReactFlow>
        </div>
        <div className={styles.linkForm}>
          <label className={styles.field}>From<select value={from} onChange={e=>setFrom(e.target.value)}><option value="">Select component</option>{graph.nodes.map(n=><option key={n.id} value={n.id}>{n.data.label} ({graph.nodes.indexOf(n)+1})</option>)}</select></label>
          <label className={styles.field}>To<select value={to} onChange={e=>setTo(e.target.value)}><option value="">Select component</option>{graph.nodes.map(n=><option key={n.id} value={n.id}>{n.data.label} ({graph.nodes.indexOf(n)+1})</option>)}</select></label>
          <button type="button" disabled={!from||!to||from===to} onClick={()=>link(from,to)}>Connect</button>
        </div>
      </div>
      <aside className={styles.inspect} aria-label="Selected component settings">
        <h3>Inspector</h3>
        <label className={styles.field}>Component<select value={selection} onChange={e=>selectNode(e.target.value)}><option value="">Select component</option>{graph.nodes.map((n,i)=><option key={n.id} value={n.id}>{n.data.label} ({i+1})</option>)}</select></label>
        <label className={styles.field}>Connection<select value={selectedWire} onChange={e=>{setSelectedWire(e.target.value);setSelection('');}}><option value="">Select link</option>{graph.edges.map(e=><option key={e.id} value={e.id}>{graph.nodes.find(n=>n.id===e.source)?.data.label} → {graph.nodes.find(n=>n.id===e.target)?.data.label}</option>)}</select></label>
        {chosen&&<div className={styles.config}>
          <label className={styles.field}>Label<input maxLength={64} value={chosen.data.label} onChange={e=>updateNode({label:e.target.value})}/></label>
          {constraints('capacity','Capacity / s per replica',chosen.data.capacity,1,100000)}
          {constraints('replicas','Replicas',chosen.data.replicas,1,12)}
          {constraints('baseLatency','Service time (ms)',chosen.data.baseLatency,0,2000)}
          {constraints('monthlyCost','Monthly cost ($) per replica',chosen.data.monthlyCost,0,10000)}
          {['cache','cdn'].includes(chosen.data.kind)?constraints('cacheHit','Cache hit rate (%)',chosen.data.cacheHit,0,100):null}
          <label className={styles.check}><input type="checkbox" checked={chosen.data.down} onChange={e=>updateNode({down:e.target.checked})}/> Inject component crash</label>
          <label className={styles.check}><input type="checkbox" checked={chosen.data.failover} onChange={e=>updateNode({failover:e.target.checked})}/> Enable warm standby</label>
          {out.metrics[chosen.id]?<p>{number(out.metrics[chosen.id].offered)} req/s offered · {number(out.metrics[chosen.id].utilization,1)}% utilized · {out.metrics[chosen.id].replicas} active</p>:null}
          {out.metrics[chosen.id]&&graph.edges.some(e=>e.source===chosen.id)&&['cache','cdn'].includes(chosen.data.kind)?<p>{number(out.metrics[chosen.id].handled*chosen.data.cacheHit/100,1)} hits/s · {number(out.metrics[chosen.id].handled*(100-chosen.data.cacheHit)/100,1)} misses/s</p>:null}
        </div>}
        {wire&&<div className={styles.config}>
          <label className={styles.field}>Added network latency (ms)<input type="number" min={0} max={1000} value={wire.data?.latency??4} onChange={e=>{if(Number.isFinite(e.target.valueAsNumber))updateWire({latency:Math.min(1000,Math.max(0,e.target.valueAsNumber))});}}/></label>
          <label className={styles.check}><input type="checkbox" checked={!!wire.data?.blocked} onChange={e=>updateWire({blocked:e.target.checked})}/> Partition this link</label>
        </div>}
        {(chosen||wire)?<button type="button" onClick={remove} className={styles.danger}>Remove {chosen?'component':'connection'}</button>:<p>Select a component or link to test a failure.</p>}
      </aside>
    </div>}
    {mode==='3d'&&<div className={styles.preview}>{graph.nodes.length?<Lab custom={custom} lowGraphics={lowGraphics}/>:<p>Add a component before opening the 3D scene.</p>}</div>}
    {mode==='saved'&&<div className={styles.saved}><h3>Saved architectures</h3>{saved.length?saved.map(s=><article key={s.id}><div><strong>{s.name}</strong><small>{s.nodes.length} components · {s.edges.length} links · {number(s.traffic)} req/s</small></div><div className={styles.actions}><button type="button" onClick={()=>restore(s)}>Open</button><button type="button" onClick={()=>{setOther(s.id);setNotice('Comparing with '+s.name+'.');}}>Compare</button><button type="button" onClick={()=>erase(s.id)}>Remove</button></div></article>):<p>Save an architecture to revisit or compare it later.</p>}</div>}
    </section>;
}
