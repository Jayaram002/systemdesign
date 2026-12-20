import { describe,expect,it } from 'vitest';
import { active,blocked,graphFor,identify,initial,layout,measure,shardCounts } from './engine';

describe('architecture simulator',()=>{
 it('reroutes away from unavailable load-balanced services',()=>{
   const g=graphFor('load-balancer',initial);
   expect(active('load-balancer',{...initial,offline:['app0']},g,1).some(e=>e.target==='app0')).toBe(false);
   expect(measure('load-balancer',{...initial,offline:['app0','app1','app2']},g).rps).toBe(0);
 });
 it('adds servers when demand crosses an autoscaling threshold',()=>{
   expect(graphFor('load-balancer',{...initial,rate:280,autoscale:true}).nodes.filter(x=>x.kind==='service')).toHaveLength(6);
 });
 it('shows the hotspot caused by a skewed shard key',()=>{
   expect(shardCounts(96,false)).toEqual([24,24,24,24]);
   expect(shardCounts(96,true)[0]).toBeGreaterThan(80);
 });
 it('suppresses cross-partition replication and differs by write policy',()=>{
   const g=graphFor('cap',initial),cp={...initial,partition:true},ap={...cp,availability:true};
   expect(blocked('cap',cp,g.edges[2])).toBe(true);
   expect(measure('cap',cp,g).rps).toBe(20);
   expect(measure('cap',ap,g).rps).toBe(40);
 });
 it('keeps Kafka producer routing but removes paused consumer routes',()=>{
   const g=graphFor('kafka',initial);
   const r=active('kafka',{...initial,consumerPaused:true},g,0);
   expect(r.some(e=>e.target==='broker')).toBe(true);
   expect(r.some(e=>e.target==='consumer')).toBe(false);
 });
 it('reduces origin throughput pressure with a high cache hit rate',()=>{
   const g=graphFor('cache',initial);
   expect(measure('cache',{...initial,rate:140,cacheHit:90},g).rps).toBeGreaterThan(measure('cache',{...initial,rate:140,cacheHit:0},g).rps);
 });
 it('fits builder coordinates into scene bounds',()=>{
   const g=layout({nodes:[{id:'a',label:'A',kind:'client',x:150,y:500},{id:'b',label:'B',kind:'service',x:1000,y:2000}],edges:[]});
   expect(g.nodes.every(n=>Math.abs(n.x!)<=6&&Math.abs(n.y!)<=2.5)).toBe(true);
   expect(identify('Round Robin')).toBe('load-balancer');
 });
});
