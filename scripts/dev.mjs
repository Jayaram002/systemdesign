import { spawn } from 'node:child_process';
const args=process.argv.slice(2).filter(x=>x!=='--strictPort').map(x=>x==='--host'?'--hostname':x);
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','dev',...args],{stdio:'inherit',env:process.env});
for(const s of ['SIGINT','SIGTERM']) process.on(s,()=>child.kill(s));
child.on('exit',c=>process.exitCode=c??1);
