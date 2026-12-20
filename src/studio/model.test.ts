import {describe,it,expect} from 'vitest';
import {initial,normalize,complete,nextReview,streak,assess} from './model';
describe('learning state',()=>{
 it('awards XP once per lesson',()=>{const p=complete(initial,'client-server');expect(complete(p,'client-server').xp).toBe(25);expect(p.done).toEqual(['client-server']);});
 it('sanitizes restored data',()=>{expect(normalize({xp:-12,done:['a',34],notes:{a:true,b:'notes'}})).toMatchObject({xp:0,done:['a'],notes:{b:'notes'}});});
 it('spaces review intervals and gives an immediate retry the next day',()=>{const d=new Date(2026,11,20,12);expect(nextReview(undefined,true,d)).toEqual({interval:2,due:'2026-12-22'});expect(nextReview({interval:16,due:'2026-12-20'},false,d)).toEqual({interval:1,due:'2026-12-21'});});
 it('counts a streak from today or yesterday',()=>{expect(streak(['2026-12-18','2026-12-19'],new Date(2026,11,20,12))).toBe(2);});
 it('exposes a rubric totaling 100 and scores empty answers zero',()=>{let s=assess(['']);expect(s.reduce((x,v)=>x+v.points,0)).toBe(100);expect(s.reduce((x,v)=>x+v.score,0)).toBe(0);});
});
