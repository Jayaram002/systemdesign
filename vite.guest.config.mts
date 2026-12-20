import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';
const path=(name:string)=>fileURLToPath(new URL(name,import.meta.url));
// Static builds use guest mode unless an explicit safe public Auth configuration is supplied.
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if(Boolean(url)!==Boolean(key)) throw new Error('Supply both public Supabase settings or neither.');
if(url && (new URL(url).protocol!=='https:' || !key?.startsWith('sb_publishable_'))) {
  throw new Error('Expected an HTTPS Supabase URL and a publishable key; never use a secret or service-role key.');
}
export default defineConfig({
 resolve:{alias:{'next/dynamic':path('./src/guest/dynamic.tsx'),'@':path('./src')}},
 define:{'process.env.NEXT_PUBLIC_ENABLE_BILLING':'"0"','process.env.NEXT_PUBLIC_SUPABASE_URL':url?JSON.stringify(url):'undefined','process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY':key?JSON.stringify(key):'undefined','process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY':'undefined'},
 build:{outDir:'out',emptyOutDir:true,rollupOptions:{input:path('./guest.html')}},
});

