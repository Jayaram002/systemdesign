import {cp, mkdir, readFile, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
// Reuse the already validated prerendered, single-route learning studio. Build with public Supabase vars unset.
const dir=resolve(process.argv[2]||'.next');
const html=await readFile(resolve(dir,'server/app/index.html'),'utf8');
if(!html.includes('SystemDesign 3D')||!html.includes('/_next/static/'))throw new Error('The guest shell was not prerendered.');
await mkdir('out/_next',{recursive:true});
await cp(resolve(dir,'static'),'out/_next/static',{recursive:true});
await writeFile('out/index.html',html);
console.log('Packaged the offline-key guest shell and compiled assets.');
