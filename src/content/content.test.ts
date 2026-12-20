import {describe,it,expect} from 'vitest';
import {modules} from './curriculum';
import {cases} from './cases';
describe('learning catalog',()=>{
 it('contains 14 modules and unique, populated lessons',()=>{expect(modules.length).toBe(14);const all=modules.flatMap(m=>m.topics);expect(new Set(all.map(l=>l.id)).size).toBe(all.length);expect(all.every(l=>l.what&&l.why&&l.how&&l.example&&l.technical&&l.exercise&&l.summary&&l.pros.length&&l.cons.length&&l.interview&&l.answer&&l.scenario)).toBe(true);});
 it('adds Java, Python and UML for every LLD lesson',()=>{expect(modules[10].topics.every(l=>l.java&&l.python&&l.uml)).toBe(true);});
 it('contains 50 HLD and 20 LLD studies, with 22 populated sections each',()=>{expect(cases.filter(c=>c.type==='HLD')).toHaveLength(50);expect(cases.filter(c=>c.type==='LLD')).toHaveLength(20);expect(new Set(cases.map(c=>c.id)).size).toBe(70);for(const c of cases){expect(Object.values(c.sections)).toHaveLength(22);expect(Object.values(c.sections).every(s=>s.trim())).toBe(true);expect(c.java&&c.python&&c.flow?.edges.length).toBeTruthy();}});
});
