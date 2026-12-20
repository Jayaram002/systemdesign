import { describe, expect, it } from 'vitest';
import { assess, initial, makeNode, makeWire } from './engine';

describe('playground simulation estimates', () => {
  it('splits traffic between replicas and forwards cache misses', () => {
    const result = assess(initial);
    expect(result.success).toBe(440);
    expect(result.errors).toBe(0);
    expect(result.metrics.app1.offered).toBe(220);
    expect(result.metrics.app2.offered).toBe(220);
    expect(result.metrics.db.offered).toBe(110);
  });
  it('redistributes after an app crashes and surfaces overload', () => {
    const nodes = initial.nodes.map(n=>n.id==='app1'?{...n,data:{...n.data,down:true}}:n);
    const result=assess({...initial,nodes,traffic:700});
    expect(result.metrics.app2.offered).toBe(700);
    expect(result.success).toBe(450);
    expect(result.errors).toBeCloseTo(35.714,2);
    const scaled=assess({...initial,nodes,traffic:700,autoScale:true});
    expect(scaled.metrics.app2.replicas).toBe(3);
    expect(scaled.success).toBe(700);
    expect(scaled.cost).toBeGreaterThan(result.cost);
  });
  it('serves cache hits during a database outage and recovers on standby', () => {
    const nodes = initial.nodes.map(n=>n.id==='db'?{...n,data:{...n.data,down:true}}:n);
    expect(assess({...initial,nodes}).success).toBe(330);
    const restored=nodes.map(n=>n.id==='db'?{...n,data:{...n.data,failover:true}}:n);
    expect(assess({...initial,nodes:restored}).success).toBe(440);
  });
  it('detects link partition, routing loops and missing infrastructure', () => {
    const graph={...initial,edges:initial.edges.map(e=>e.source==='lb'?{...e,data:{...e.data,blocked:true}}:e)};
    expect(assess(graph).errors).toBe(100);
    expect(assess({...initial,edges:[...initial.edges,makeWire('db','lb')]}).cycle).toBe(true);
    expect(assess({...initial,nodes:[makeNode('client','solo',0,0)],edges:[]}).success).toBe(0);
    expect(assess({...initial,nodes:[],edges:[]}).errors).toBe(100);
  });
});
