import {spawn} from 'node:child_process';
import {rename} from 'node:fs/promises';
const child=spawn(process.execPath,['node_modules/vite/bin/vite.js','build','--config','vite.guest.config.mts'],{stdio:'inherit',env:process.env});
const code=await new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',resolve);});
if(code!==0)process.exitCode=1;
else await rename('out/guest.html','out/index.html');
