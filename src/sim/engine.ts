export type Node = { id: string; label: string; kind: string; x?: number; y?: number };
export type Edge = { source: string; target: string };
export type ScenarioGraph = { nodes: Node[]; edges: Edge[] };
export type Scenario = 'client-server' | 'load-balancer' | 'sharding' | 'cap' | 'kafka' | 'cache' | 'gateway' | 'microservices' | 'cdn' | 'pipeline' | 'rag' | 'failover' | 'custom';
export type Settings = { rate:number; servers:number; algorithm:string; offline:string[]; skew:boolean; records:number; partition:boolean; availability:boolean; consumerPaused:boolean; replay:number; cacheHit:number; latency:number; autoscale:boolean; size:number };
export const initial:Settings = { rate:40,servers:3,algorithm:'Round robin',offline:[],skew:false,records:96,partition:false,availability:false,consumerPaused:false,replay:0,cacheHit:80,latency:25,autoscale:false,size:100 };
export const colorOf = (kind:string) => (({client:'#559fff',success:'#55e29b',failure:'#fc718b',queue:'#ffa966',database:'#b98aff',cache:'#f8d666',network:'#58d8ed',service:'#75b2fe',storage:'#b98aff',ai:'#faaefd',security:'#58d8ed'} as Record<string,string>)[kind] || '#75b2fe');
export const descriptions:Record<string,string> = {
 client:'Opens connections and sends user requests or publishes events.',
 network:'Routes traffic between clients and services.',
 service:'Processes a request and applies business rules.',
 database:'Persists or retrieves records. The storage layer can become a bottleneck.',
 cache:'Stores reusable values. A cache miss must use the source of truth.',
 queue:'Buffers messages so consumers can process them independently.',
 storage:'Persists blob or object data outside the application process.',
 ai:'Runs retrieval, scoring, or model inference.',
 security:'Applies access and traffic policies at a trust boundary.'
};
export const scenarioLabels:Record<Scenario,string> = {
 'client-server':'Client and server','load-balancer':'Load balancing','sharding':'Database sharding','cap':'CAP and network partitions','kafka':'Kafka brokers and replay','cache':'Caching and database load','gateway':'API gateway','microservices':'Microservices','cdn':'CDN','pipeline':'Data pipeline','rag':'Retrieval-augmented generation','failover':'Regional failover','custom':'Your architecture'
};
export function identify(value?:string,custom?:ScenarioGraph):Scenario{
 if(custom)return 'custom'; const v=(value||'client-server').toLowerCase();
 if(v in scenarioLabels && v!=='custom')return v as Scenario;
 if(/load|round.robin|connection|hash/.test(v))return 'load-balancer';
 if(/shard|partitioning/.test(v))return 'sharding';
 if(/cap|quorum|split.brain|consensus|raft|replica|consistency/.test(v))return 'cap';
 if(/kafka|queue|stream|pub.sub|broker|message/.test(v))return 'kafka';
 if(/cache|redis|memcache/.test(v))return 'cache';
 if(/gateway|proxy|security|auth|rate.limit/.test(v))return 'gateway';
 if(/micro|monolith|architecture|objects/.test(v))return 'microservices';
 if(/cdn|edge|cloud/.test(v))return 'cdn';
 if(/rag|model|vector|llm|inference/.test(v))return 'rag';
 if(/pipeline|etl|warehous|lake|spark|flink/.test(v))return 'pipeline';
 if(/failover|region|reliability|recovery|redundan/.test(v))return 'failover';
 return 'client-server';
}
export function graphFor(s:Scenario,p:Settings=initial,custom?:ScenarioGraph):ScenarioGraph{
 const n=(id:string,label:string,kind:string,x?:number,y?:number):Node=>({id,label,kind,x,y});
 const e=(source:string,target:string):Edge=>({source,target});
 if(s==='custom')return custom||{nodes:[],edges:[]};
 const browser=n('client','Clients','client',-5,0), store=n('db','Database','database',5,0);
 if(s==='load-balancer'){
   const count=p.autoscale?Math.min(6,Math.max(p.servers,Math.ceil(p.rate/45))):p.servers;
   const apps=Array.from({length:count},(_,i)=>n('app'+i,'Server '+(i+1),'service',2.3,(i-(count-1)/2)*1.45));
   return {nodes:[{...browser,label:'100 simulated users'},n('lb','Load balancer','network',-1.6,0),...apps,store],edges:[e('client','lb'),...apps.flatMap(a=>[e('lb',a.id),e(a.id,'db')])]};
 }
 if(s==='sharding'){
   const sh=Array.from({length:4},(_,i)=>n('sh'+i,'Shard '+(i+1),'database',4,(i-1.5)*1.65));
   return {nodes:[n('client','Writes','client',-5,0),n('router','Shard router','network',-1,0),...sh],edges:[e('client','router'),...sh.map(a=>e('router',a.id))]};
 }
 if(s==='cap'||s==='failover')return {nodes:[n('client','Region A clients','client',-5,-1.3),n('clientB','Region B clients','client',-5,1.3),n('primary',s==='cap'?'Replica A':'Region A','database',2,-1.3),n('replica',s==='cap'?'Replica B':'Region B','database',2,1.3)],edges:[e('client','primary'),e('clientB','replica'),e('primary','replica')]};
 if(s==='kafka')return {nodes:[n('client','Producers','client',-5,0),n('broker','Topic leader','queue',-2,0),n('p0','Partition 0','queue',1,-1.3),n('p1','Partition 1','queue',1,1.3),n('replica','Replica broker','database',-1.6,2.35),n('consumer','Consumer group','service',5,0)],edges:[e('client','broker'),e('broker','p0'),e('broker','p1'),e('broker','replica'),e('p0','consumer'),e('p1','consumer')]};
 if(s==='cache'||s==='cdn')return {nodes:[browser,n('app',s==='cdn'?'Edge router':'Backend','service',-1.7,0),n('cache',s==='cdn'?'Edge cache':'Redis cache','cache',2,-1.6),{...store,label:s==='cdn'?'Origin':'Database',x:2,y:1.6}],edges:[e('client','app'),e('app','cache'),e('app','db')]};
 const middle:Record<string,Node[]> = {
 'client-server':[n('dns','DNS','network',-2.4,0),n('app','Web server','service',1.1,0)],
 gateway:[n('api','API gateway','security',-1.7,0),n('app','Application','service',1.4,0)],
 microservices:[n('api','API gateway','network',-2.5,0),n('service','Service A','service',0,0),n('queue','Event broker','queue',2.4,0)],
 pipeline:[n('queue','Event intake','queue',-2.5,0),n('etl','Transform','service',0,0),n('validation','Data quality','service',2.4,0)],
 rag:[n('retriever','Retriever','service',-2.5,0),n('vectors','Vector index','database',0,0),n('model','LLM inference','ai',2.4,0)]
 };
 const end={...store,label:s==='rag'?'Answer':s==='pipeline'?'Warehouse':'Database',kind:s==='rag'?'success':'database'};
 const nodes=[browser,...(middle[s]||middle['client-server']),end];
 return {nodes,edges:nodes.slice(1).map((x,i)=>e(nodes[i].id,x.id))};
}
export function layout(g:ScenarioGraph):ScenarioGraph {
 if(g.nodes.length===0)return g;
 const finite=g.nodes.filter(n=>Number.isFinite(n.x)&&Number.isFinite(n.y));
 if(finite.length!==g.nodes.length){
   return {...g,nodes:g.nodes.map((n,i)=>({...n,x:((i%4)-Math.min(g.nodes.length-1,3)/2)*3.4,y:(Math.floor(i/4)-Math.floor((g.nodes.length-1)/4)/2)*2.5}))};
 }
 const xs=finite.map(n=>n.x!),ys=finite.map(n=>n.y!);
 if(Math.max(...xs)-Math.min(...xs)<=13&&Math.max(...ys)-Math.min(...ys)<=9&&Math.max(...xs.map(Math.abs),...ys.map(Math.abs))<=8)return g;
 const cx=(Math.max(...xs)+Math.min(...xs))/2,cy=(Math.max(...ys)+Math.min(...ys))/2;
 const k=Math.max(1,(Math.max(...xs)-Math.min(...xs))/11,(Math.max(...ys)-Math.min(...ys))/5);
 return {...g,nodes:g.nodes.map(n=>({...n,x:(n.x!-cx)/k,y:(n.y!-cy)/k}))};
}
export const failed = (s:Scenario,p:Settings,id:string) => p.offline.includes(id)||(s==='kafka'&&id==='consumer'&&p.consumerPaused);
export const blocked = (s:Scenario,p:Settings,e:Edge)=>failed(s,p,e.source)||failed(s,p,e.target)||((s==='cap'||s==='failover')&&p.partition&&e.source==='primary'&&e.target==='replica');
export function shardCounts(records:number,skew:boolean){
 const counts=[0,0,0,0]; for(let i=0;i<records;i++)counts[skew&&i%5!==0?0:i%4]++; return counts;
}
export function measure(s:Scenario,p:Settings,g:ScenarioGraph){
 const services=g.nodes.filter(n=>n.kind==='service'&&!failed(s,p,n.id)).length;
 const capacity=Math.max(1,(services||1)*60);
 let admitted=Math.min(p.rate,capacity);
 let load=p.rate/capacity, story='Compare demand with the capacity of the active application nodes.';
 if(s==='load-balancer'){admitted=services ? admitted:0; story=services?'Traffic goes only to healthy application servers.':'All application servers are down.'}
 if(s==='sharding'){const counts=shardCounts(p.records,p.skew);const max=Math.max(...counts);const fraction=max/Math.max(1,p.records);const peak=p.skew?Math.max(.85,fraction):.25;admitted=Math.min(p.rate,45/peak);load=p.rate*peak/45;story='Largest shard: '+max+' / '+p.records+' stored records. Per-shard write capacity: 45 rps.'}
 if(s==='cap'||s==='failover'){const denied=p.partition&&!p.availability;admitted=denied?Math.min(p.rate*.5,60):Math.min(p.rate,120);load=p.rate/(denied?60:120);story=p.partition?(p.availability?'Local writes continue but replicas can diverge; reconcile after recovery.':'Region B writes are rejected while A cannot be reached.'):'Replicas can exchange updates on the active link.';}
 if(s==='kafka'){admitted=Math.min(p.rate,120);load=p.rate/120;story=p.consumerPaused?'Consumer paused. Producers can still append and unconsumed messages accumulate.':p.replay?'Replay reads an earlier offset. Consumers must handle duplicates.':'Producer writes are split across partitions. Ordering is per partition.';}
 if(s==='cache'||s==='cdn'){const miss=1-p.cacheHit/100;admitted=Math.min(p.rate,180,miss?35/miss:Infinity);load=Math.max(p.rate/180,p.rate*miss/35);story='Estimated origin load: '+Math.round(admitted*miss)+' rps. Hits bypass storage.';}
 if(s==='custom'){const hasServer=g.nodes.some(n=>n.kind==='service');const unavailable=!g.nodes.length||!g.edges.some(e=>!blocked(s,p,e))||(hasServer&&!services);admitted=unavailable?0:Math.min(admitted,g.nodes.some(n=>n.kind==='database'&&p.offline.includes(n.id))?p.rate*.5:Infinity); story='Capacity is estimated from healthy services and edges; this is not a protocol emulator.';}
 if(p.offline.includes('db')&&s!=='custom'&&s!=='kafka'&&s!=='cap')admitted=s==='cache'||s==='cdn'?Math.min(admitted,p.rate*p.cacheHit/100):0;
 if(s==='kafka'&&p.offline.includes('broker'))admitted=0;
 if((s==='cap'||s==='failover')&&p.offline.includes('primary'))admitted=p.availability?Math.min(admitted,p.rate*.5):0;
 const error=p.rate?100*(p.rate-admitted)/p.rate:0;
 const latency=Math.round((s==='cache'||s==='cdn'?8+45*(1-p.cacheHit/100):20)+p.latency+Math.max(0,load-.58)**1.5*110);
 return {rps:Math.round(admitted),latency,error,availability:100-error,cpu:Math.min(100,Math.round(load*100)),monthly:Math.round(g.nodes.reduce((a,n)=>a+(n.kind==='database'?65:n.kind==='service'?32:n.kind==='network'?18:n.kind==='queue'?42:n.kind==='cache'?24:0),0)),story};
}
function codeOf(s:string){let h=0;for(let i=0;i<s.length;i++)h=((h<<5)-h+s.charCodeAt(i))|0;return h>>>0}
export function active(s:Scenario,p:Settings,g:ScenarioGraph,step:number){
 const allowed=g.edges.filter(e=>!blocked(s,p,e));
 if(s==='load-balancer'){
   const choices=g.nodes.filter(n=>n.kind==='service'&&!failed(s,p,n.id));
   let i=step%Math.max(1,choices.length);
   if(p.algorithm==='Weighted round robin')i=Math.min(choices.length-1,Math.max(0, step%(choices.length+2)-2));
   if(p.algorithm==='Least connections')i=choices.reduce((j,n,k)=>((codeOf(n.id+step)%100)<(codeOf(choices[j].id+step)%100)?k:j),0);
   if(p.algorithm==='Hash-based affinity')i=codeOf('client'+(step%100))%Math.max(1,choices.length);
   const a=choices[i]?.id;
   return allowed.filter(e=>e.target==='lb'||e.target===a||e.source===a);
 }
 if(s==='sharding'){const target='sh'+(p.skew&&step%5!==0?0:step%4);return allowed.filter(e=>e.target==='router'||e.target===target)}
 if(s==='cache'||s==='cdn'){const hit=codeOf('request'+step)%100<p.cacheHit;return allowed.filter(e=>e.target==='app'||e.target===(hit?'cache':'db'))}
 if(s==='cap'||s==='failover')return allowed.filter(e=>!(p.partition&&!p.availability&&e.source==='clientB'));
 if(s==='kafka'){const part='p'+step%2;return allowed.filter(e=>e.target===part||e.target==='broker'||e.target==='replica'||e.source===part);}
 return allowed;
}

