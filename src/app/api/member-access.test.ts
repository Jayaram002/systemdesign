import {afterEach,describe,it,expect,vi} from 'vitest';
const req=(auth?:string)=>new Request('https://example.test/api/catalog',{headers:auth?{authorization:auth}:{}});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();vi.resetModules();});
async function enabled(){
 vi.stubEnv('NEXT_PUBLIC_ENABLE_BILLING','1');
 vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL','https://supabase.example.test');
 vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY','sb_publishable_example');
 return (await import('./member-access')).canUsePremium;
}
describe('paid server routes',()=>{
 it('keeps free edition available without account infrastructure',async()=>{vi.stubEnv('NEXT_PUBLIC_ENABLE_BILLING','0');expect(await (await import('./member-access')).canUsePremium(req())).toBe(true);});
 it('rejects missing or malformed credentials without checking the network',async()=>{const allowed=await enabled();const rpc=vi.fn();vi.stubGlobal('fetch',rpc);expect(await allowed(req())).toBe(false);expect(await allowed(req('Basic token'))).toBe(false);expect(rpc).not.toHaveBeenCalled();});
 it('does not unlock ordinary learners after only a submitted payment',async()=>{const allowed=await enabled();vi.stubGlobal('fetch',vi.fn(async(u:string)=>Response.json(u.endsWith('monetization_offer')?{has_access:false}:false)));expect(await allowed(req('Bearer pending.token'))).toBe(false);});
 it('requires the database grant or verified admin role',async()=>{const allowed=await enabled();vi.stubGlobal('fetch',vi.fn(async(u:string)=>Response.json(u.endsWith('monetization_offer')?{has_access:true}:false)));expect(await allowed(req('Bearer member.token'))).toBe(true);vi.stubGlobal('fetch',vi.fn(async(u:string)=>Response.json(u.endsWith('systemdesign_is_admin')?true:{has_access:false})));expect(await allowed(req('Bearer admin.token'))).toBe(true);});
 it('fails closed on provider failure',async()=>{const allowed=await enabled();vi.stubGlobal('fetch',vi.fn(async()=>{throw new Error('network');}));expect(await allowed(req('Bearer user.token'))).toBe(false);});
});
