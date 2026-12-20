export const palette = {
  client: { title: 'Client', color: '#60a5fa', capacity: 10000, latency: 2, cost: 0 },
  dns: { title: 'DNS', color: '#22d3ee', capacity: 10000, latency: 4, cost: 3 },
  lb: { title: 'Load balancer', color: '#22d3ee', capacity: 3000, latency: 3, cost: 18 },
  gateway: { title: 'API gateway', color: '#22d3ee', capacity: 1500, latency: 8, cost: 30 },
  server: { title: 'Web server', color: '#60a5fa', capacity: 450, latency: 18, cost: 22 },
  service: { title: 'Microservice', color: '#60a5fa', capacity: 220, latency: 25, cost: 28 },
  db: { title: 'Database', color: '#a78bfa', capacity: 260, latency: 24, cost: 47 },
  cache: { title: 'Redis cache', color: '#facc15', capacity: 3200, latency: 2, cost: 19 },
  kafka: { title: 'Kafka broker', color: '#fb923c', capacity: 2200, latency: 12, cost: 34 },
  queue: { title: 'Message queue', color: '#fb923c', capacity: 1100, latency: 11, cost: 13 },
  cdn: { title: 'CDN', color: '#22d3ee', capacity: 5000, latency: 7, cost: 25 },
  firewall: { title: 'Firewall', color: '#22d3ee', capacity: 1600, latency: 3, cost: 12 },
  storage: { title: 'Object storage', color: '#a78bfa', capacity: 1000, latency: 32, cost: 11 },
  model: { title: 'AI model', color: '#f472b6', capacity: 65, latency: 175, cost: 115 },
  vector: { title: 'Vector database', color: '#a78bfa', capacity: 270, latency: 33, cost: 50 },
} as const;
export type Kind = keyof typeof palette;
export type Config = { label: string; kind: Kind; capacity: number; baseLatency: number; monthlyCost: number; replicas: number; cacheHit: number; down: boolean; failover: boolean };
export type Wire = { id: string; source: string; target: string; data?: { blocked?: boolean; latency?: number } };
export type GraphNode = { id: string; position: {x: number; y: number}; data: Config; measured?: {width?:number;height?:number} };
export type Snapshot = { id: string; name: string; nodes: GraphNode[]; edges: Wire[]; traffic: number; autoScale: boolean };
export type NodeMetric = { handled: number; offered: number; utilization: number; replicas: number };
export const makeNode = (kind: Kind, id: string, x: number, y: number): GraphNode => ({
  id, position: {x, y}, data: {
    kind, label: palette[kind].title, capacity: palette[kind].capacity, baseLatency: palette[kind].latency,
    monthlyCost: palette[kind].cost, replicas: 1, cacheHit: 75, down: false, failover: false,
  },
});
export const makeWire = (source: string, target: string): Wire => ({id: source+'>'+target,source,target,data:{latency:4,blocked:false}});
export const initial: Snapshot = {
  id: 'draft', name: 'Web service with a request fan-out',
  nodes: [makeNode('client','client',0,130),makeNode('lb','lb',205,130),makeNode('server','app1',410,36),makeNode('server','app2',410,232),makeNode('cache','cache',620,130),makeNode('db','db',830,130)],
  edges: [['client','lb'],['lb','app1'],['lb','app2'],['app1','cache'],['app2','cache'],['cache','db']].map(([a,b])=>makeWire(a,b)),
  traffic: 440, autoScale: false,
};
const limit = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value));

export function assess(graph: Pick<Snapshot,'nodes'|'edges'|'traffic'|'autoScale'>) {
  const byId = new Map(graph.nodes.map(n=>[n.id,n]));
  const outgoing = new Map<string,Wire[]>();
  const inbound = new Map(graph.nodes.map(n=>[n.id,0]));
  for (const e of graph.edges) {
    if (!byId.has(e.source)||!byId.has(e.target)) continue;
    outgoing.set(e.source,[...(outgoing.get(e.source)??[]),e]);
    inbound.set(e.target,(inbound.get(e.target)??0)+1);
  }
  const inGraph = [...inbound].filter(([,n])=>n===0).map(([id])=>id);
  const clients = graph.nodes.filter(n=>n.data.kind==='client').map(n=>n.id);
  const roots = clients.length?clients:inGraph;
  const metrics: Record<string,NodeMetric> = Object.create(null);
  const loads = new Map<string,number>();
  const eligible = (id:string) => {
    const node = byId.get(id);
    return !!node && (!node.data.down || node.data.failover);
  };
  const requested = Number.isFinite(graph.traffic)?Math.max(0,graph.traffic):0;
  for (const root of roots) loads.set(root, (loads.get(root)??0)+requested/roots.length);
  const accrued = new Map<string,number>(); // rps * latency of paths reaching each component
  let failure = 0, good = 0, delay = 0, cycle = false;
  const work = inGraph.slice();
  while (work.length) {
    const id = work.shift()!;
    const node = byId.get(id)!;
    const d = node.data, offered = loads.get(id)??0;
    const runReplicas = d.down ? (d.failover?1:0) : graph.autoScale && ['server','service','model'].includes(d.kind)
      ? Math.max(d.replicas, limit(Math.ceil(offered/(d.capacity*0.72)),1,12)) : d.replicas;
    const cap = d.capacity*runReplicas;
    const handled = Math.min(cap,offered);
    const load = cap > 0 ? offered / cap : 0;
    metrics[id]={offered,handled,utilization:Math.min(100,load*100),replicas:runReplicas};
    failure += offered-handled;
    const wait = cap>0? d.baseLatency*(1+Math.min(3,0.2*load/Math.max(0.1,1-Math.min(0.95,load)))) : 0;
    const upstream = offered>0 ? (accrued.get(id)??0)/offered : 0;
    const delayHere = wait + upstream + (d.down && d.failover ? 22 : 0);
    const eList = outgoing.get(id)??[];
    const active = eList.filter(e=>!e.data?.blocked && eligible(e.target));
    const hits = eList.length ? (d.kind==='cache' || d.kind==='cdn' ? handled*limit(d.cacheHit,0,100)/100 : 0) : (d.kind==='client'?0:handled);
    const forwarded=handled-hits;
    good += hits; delay += hits*delayHere;
    if (!active.length) failure+=forwarded;
    for (const e of eList) {
      if (active.includes(e)) {
        const share=forwarded/active.length;
        loads.set(e.target,(loads.get(e.target)??0)+share);
        accrued.set(e.target,(accrued.get(e.target)??0)+share*(delayHere+(e.data?.latency??4)));
      }
      const remaining=(inbound.get(e.target)??1)-1;
      inbound.set(e.target,remaining);
      if (!remaining) work.push(e.target);
    }
  }
  cycle = [...inbound.values()].some(n=>n>0);
  // Count unprocessed traffic trapped in a cycle and unrouteable traffic that entered nowhere.
  if (cycle || !roots.length) failure = Math.max(failure,requested-good);
  const costs = graph.nodes.reduce((sum,n)=>sum + n.data.monthlyCost*(Math.max(n.data.replicas,metrics[n.id]?.replicas??0)+(n.data.failover?1:0)),0);
  const busiest = [...graph.nodes].filter(n=>n.data.kind!=='client' && !!metrics[n.id]).sort((a,b)=>metrics[b.id].utilization-metrics[a.id].utilization)[0];
  return { success:Math.max(0,Math.min(requested,good)), latency: good>0 ? delay/good : 0, errors:requested ? Math.min(100,100*failure/requested) : 0, availability:requested?Math.min(100,100*good/requested):100, cost:costs, busiest, metrics, cycle };
}

