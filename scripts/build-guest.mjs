import {rename} from 'node:fs/promises';
import {spawn} from 'node:child_process';
// Run this in a clean checkout with no other build in progress.
const path='src/app/api/tutor', held='src/tutor-guest-build-held';
await rename(path,held);
try{
 const child=spawn(process.execPath,['node_modules/next/dist/bin/next','build','--webpack'],{stdio:'inherit',env:{...process.env,STATIC_PREVIEW:'1',NEXT_TELEMETRY_DISABLED:'1',NEXT_PUBLIC_SUPABASE_URL:'',NEXT_PUBLIC_SUPABASE_ANON_KEY:'',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:''}});
 const code=await new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',resolve);});
 if(code!==0)process.exitCode=1;
}finally{await rename(held,path);}
