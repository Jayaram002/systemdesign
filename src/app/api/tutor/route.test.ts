import {afterEach,describe,expect,it,vi} from 'vitest';
import {POST} from './route';
const request=(body:unknown,headers:Record<string,string>={})=>new Request('http://localhost:3000/api/tutor',{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(body)});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
describe('optional tutor API',()=>{
 it('returns a safe unavailable response without a provider',async()=>{vi.stubEnv('AI_PROVIDER','');vi.stubEnv('GEMINI_API_KEY','');vi.stubEnv('OPENAI_API_KEY','');expect((await POST(request({message:'Explain DNS'}))).status).toBe(503);});
 it('rejects non-json and cross-origin requests',async()=>{expect((await POST(request({}, {'content-type':'text/plain'}))).status).toBe(415);expect((await POST(request({message:'DNS'},{origin:'https://other.test'}))).status).toBe(403);});
 it('never exposes provider keys in response',async()=>{vi.stubEnv('AI_PROVIDER','openai');vi.stubEnv('OPENAI_API_KEY','server-only-test-key');vi.stubEnv('OPENAI_BASE_URL','https://api.openai.com/v1');const call=vi.fn(async()=>Response.json({choices:[{message:{content:'DNS resolves domain names.'}}]}));vi.stubGlobal('fetch',call);const resp=await POST(request({message:'Explain DNS'}));expect(resp.status).toBe(200);expect(await resp.json()).toEqual({answer:'DNS resolves domain names.'});expect(call).toHaveBeenCalledTimes(1);});
});
