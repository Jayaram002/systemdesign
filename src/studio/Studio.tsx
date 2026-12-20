'use client';
import dynamic from 'next/dynamic';
import {useEffect,useMemo,useState,type ReactNode} from 'react';
import {motion} from 'framer-motion';
import {Activity, ArrowDownToLine, ArrowLeft, ArrowRight, BookOpen, Bookmark, Box, BrainCircuit, Check, ChevronRight, CircleHelp, Clock, Code2, Compass, Database, Flame, GitBranch, GraduationCap, Layers3, LayoutDashboard, Menu, Moon, Network, PanelTop, Search, Settings2, Sun, Target, Trophy, X, Zap} from 'lucide-react';
import {Button} from '@/components/ui/button';
import type {Lesson} from '@/content/curriculum';
import type {Study} from '@/content/cases';
import {CatalogContext,flatten,useCatalog,type Catalog,type Extended} from './catalog';
import {billingEnabled,useBilling} from '@/account/billing';
import {addActivity,complete,download,initial,normalize,streak,today,type Progress} from './model';
import {challenges,labs,paths,tones} from './study-data';
import {Assessments,Mock,Coach} from './Practice';
import Uml from './Uml';
const Loader=()=> <div className="panel loading" role="status">Loading the workspace…</div>;
const Lab=dynamic(()=>import('@/sim/Lab'),{ssr:false,loading:Loader});
const Playground=dynamic(()=>import('@/playground/Playground'),{ssr:false,loading:Loader});
const Account=dynamic(()=>import('@/account/Account'),{ssr:false,loading:Loader});
const levels=['All','Beginner','Intermediate','Advanced','Expert'];
const nav=[
 {label:'Learn',links:[['Dashboard','home',LayoutDashboard],['Curriculum','curriculum',BookOpen],['3D Laboratory','lab',Box],['Architecture Builder','playground',GitBranch]]},
 {label:'Practice',links:[['Interview Library','interviews',Code2],['Mock Interview','mock',Target],['Quizzes & Flashcards','assessments',CircleHelp],['System Design Tutor','tutor',BrainCircuit]]},
 {label:'Your workspace',links:[['Bookmarks & Notes','bookmarks',Bookmark],['Learning Roadmap','roadmap',Compass],['Progress Analytics','analytics',Activity],['Profile & Settings','settings',Settings2]]},
] as const;
const titleBy=Object.fromEntries(nav.flatMap(x=>x.links.map(([title,id])=>[id,title])));
const getHash=()=>{const h=window.location.hash.slice(1);return /(?:^|&)(?:access_token|error_description)=/.test(h)?'settings':h||'home';};

const moduleIcons=[Network,Layers3,GitBranch,Database,Zap,Box,PanelTop,Activity,Box,Target,Code2,Database,BrainCircuit,Activity];
const dayChallenge=challenges[Math.floor(Date.now()/86400000)%challenges.length];
const progressKey='systemdesign-progress-v1';
const companies=['All','Google','Amazon','Microsoft','Meta','Netflix','Apple','Salesforce','Uber','LinkedIn','Flipkart','Swiggy','Zomato','PhonePe','Paytm','Adobe','Oracle','ServiceNow','Atlassian','Walmart Global Tech'];
function Heading({tag,title,children}:{tag:string;title:string;children?:ReactNode}){return <header className="page-heading"><div className="eyebrow">{tag}</div><h1>{title}</h1>{children&&<div className="muted intro">{children}</div>}</header>;}
function LinkButton({to,children,sub=false}:{to:string;children:ReactNode;sub?:boolean}){return <a href={'#'+to} className={'btn '+(sub?'btn-outline':'btn-primary')}>{children}</a>;}
function DashArt(){
 return <svg aria-hidden="true" className="dash-art" viewBox="0 0 510 290" fill="none">
 <defs><pattern id="dot" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#70a1aa" opacity=".21"/></pattern><linearGradient id="plane" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#203b51"/><stop offset="1" stopColor="#122331"/></linearGradient><linearGradient id="trace"><stop stopColor="#4679a1"/><stop offset=".6" stopColor="#64e2c0"/><stop offset="1" stopColor="#576bfa"/></linearGradient></defs>
 <path d="M54 160 295 28 495 132 254 265Z" fill="url(#plane)" stroke="#2b4c61"/><path d="M54 160 295 28 495 132 254 265Z" fill="url(#dot)"/><path d="m54 160 200 105 241-133v9L254 275 54 170Z" fill="#13212f" stroke="#2a4c61"/>
 <path d="m106 160 76 40 103-58 59 30 110-60M285 142l-66-36 63-37m62 103 48 25" stroke="url(#trace)" strokeWidth="2.4" strokeLinejoin="round"/>
 <path d="m179 196 5 5-6 4-6-4zM287 138l7 4-7 4-7-4zM347 168l7 4-7 4-7-4z" fill="#79f3c7"/>
 {[[106,153,43,'#63b8f4'],[219,101,55,'#55e0bf'],[284,70,45,'#78a4ff'],[343,163,55,'#ba8efc'],[452,111,42,'#f3bc77'],[394,192,32,'#55e0bf']].map(([x,y,s,c],i)=><g key={i} transform={'translate('+x+' '+y+') scale('+Number(s)/50+')'}><path d="M-27 0 0-15 27 0v25L0 40-27 25Z" fill="#152736" stroke={String(c)} strokeOpacity=".65"/><path d="M-27 0 0 15 27 0 0-15Z" fill={String(c)} fillOpacity=".27" stroke={String(c)} strokeOpacity=".9"/><path d="M0 15v25m6-17 15-8m-15 15 15-8" stroke={String(c)} strokeOpacity=".75"/><circle cx="-18" cy="16" r="2" fill={String(c)}/></g>)}
 <circle cx="150" cy="182" r="3" fill="#a2f8df"/><circle cx="314" cy="156" r="3" fill="#a2f8df"/><circle cx="408" cy="137" r="3" fill="#a2f8df"/>
 </svg>;
}
function Card({title,children,icon,tone,href}:{title:string;children:ReactNode;icon:ReactNode;tone?:string;href?:string}){const content=<><span className="tile-icon" style={{color:tone}}>{icon}</span><strong>{title}</strong><p>{children}</p>{href&&<span className="card-link">Explore <ArrowRight size={14}/></span>}</>;return href?<a className="panel tile" href={'#'+href}>{content}</a>:<div className="panel tile">{content}</div>;}
function Dashboard({p,landing=false}:{p:Progress;landing?:boolean}){
 const {modules,cases,lessons}=useCatalog();
 const next=lessons.find(l=>!p.done.includes(l.id))??lessons[0];
 const recent=p.recent.map(id=>lessons.find(l=>l.id===id)).filter(Boolean) as Extended[];
 return <>
 <section className="hero panel"><DashArt/><div className="hero-copy"><div className="eyebrow"><span className="dot"/> {landing?'INTERACTIVE LEARNING STUDIO':'YOUR ARCHITECTURE STUDIO'}</div><h1>{landing?'SystemDesign 3D':'Build systems.'}<br/><em>{landing?'Learn. Visualize. Architect.':'Understand trade-offs.'}</em></h1><p>{landing?'Interactive lessons, live architecture simulations, and interview case studies, all in one workspace.':'Learn system design by tracing requests, breaking architectures, and rebuilding them with better trade-offs.'}</p><div className="actions"><LinkButton to={landing?'home':next?'lesson/'+next.id:'curriculum'}>{landing?'Open dashboard':p.done.length?'Continue learning':'Start learning'} <ArrowRight size={17}/></LinkButton><LinkButton to="lab/load-balancer" sub><Box size={17}/> Explore 3D Lab</LinkButton></div></div></section>
 <div className="metrics">{[[BookOpen,'Topics completed',p.done.length+' / '+lessons.length],[Zap,'Learning XP',p.xp],[Flame,'Day streak',streak(p.days)],[Trophy,'Interview cases',cases.length]].map(([Icon,label,value])=>{const I=Icon as typeof BookOpen;return <div className="panel metric" key={String(label)}><span className="tile-icon"><I size={19}/></span><div><strong>{String(value)}</strong><small>{String(label)}</small></div></div>;})}</div>
 <div className="section-title"><div><div className="eyebrow">LEARNING PATH</div><h2>Start with the essentials</h2></div><a href="#curriculum" className="text-link">View all {modules.length} modules <ArrowRight size={16}/></a></div>
 <div className="grid three">{modules.slice(0,3).map((m,i)=>{const I=moduleIcons[i];return <Card key={m.title} title={m.title} icon={<I size={21}/>} tone={tones[i]} href={'curriculum/'+i}>{m.topics.length} lessons · {m.level}</Card>;})}</div>
 <div className="grid two dashboard-bottom"><section className="panel inset"><div className="eyebrow"><Flame size={15}/> DAILY CHALLENGE</div><h3>{dayChallenge.title}</h3><p className="muted">{dayChallenge.question}</p><LinkButton to="assessments/daily" sub>Try the challenge <ArrowRight size={16}/></LinkButton></section><section className="panel inset"><div className="eyebrow"><Clock size={15}/> RECENTLY VIEWED</div><h3>Pick up where you left off</h3>{recent.length?recent.slice(0,3).map(l=><a key={l.id} className="rowlink" href={'#lesson/'+l.id}>{l.title}<ChevronRight size={16}/></a>):<p className="muted">Open a lesson to see it here. Your progress is saved on this device.</p>}</section></div>
 </>;
}
function Curriculum({selected,p}:{selected:string;p:Progress}){
 const {modules}=useCatalog();
 const [filter,setFilter]=useState('All');
 return <><Heading tag="LEARNING PATH" title="System design curriculum">{modules.length} modules from web fundamentals to distributed systems, reliability, and AI.</Heading><div className="chips" aria-label="Level filter">{levels.map(v=><Button size="sm" key={v} variant={filter===v?'default':'outline'} onClick={()=>setFilter(v)}>{v}</Button>)}</div>
 <div className="grid two">{modules.map((m,i)=>{if(filter!=='All'&&m.level.toLowerCase()!==filter.toLowerCase())return null;const I=moduleIcons[i]??BookOpen;return <details className="panel module" key={m.title+'-'+selected} open={String(i)===selected||undefined}><summary><span className="tile-icon" style={{color:tones[i%tones.length]}}><I size={22}/></span><div><small>MODULE {String(i+1).padStart(2,'0')} · {m.level}</small><strong>{m.title}</strong></div><span className="module-count">{m.topics.filter(t=>p.done.includes(t.id)).length}/{m.topics.length}</span><ChevronRight size={17}/></summary><div className="module-lessons">{m.topics.map(t=><a key={t.id} href={'#lesson/'+t.id} className="rowlink">{t.title}{p.done.includes(t.id)?<Check size={15}/>:<ChevronRight size={15}/>}</a>)}</div></details>;})}</div></>;
}
function StudyCode({java,python,uml}:{java?:string;python?:string;uml?:string}){
 const [lang,setLang]=useState('Java');if(!java&&!python&&!uml)return null;
 const opts=[...(java?['Java']:[]),...(python?['Python']:[]),...(uml?['UML']:[])];const active=opts.includes(lang)?lang:opts[0];
 return <section className="panel inset"><div className="split"><h2>Implementation examples</h2><div className="chips">{opts.map(v=><Button key={v} size="sm" variant={v===active?'default':'outline'} onClick={()=>setLang(v)}>{v}</Button>)}</div></div>{active==='UML'&&uml&&<Uml key={uml} source={uml}/>}<pre><code>{active==='Java'?java:active==='Python'?python:uml}</code></pre></section>;
}
function LessonView({l,p,set}:{l:Extended;p:Progress;set:(fn:(p:Progress)=>Progress)=>void}){
 const {lessons}=useCatalog();
 const idx=lessons.findIndex(t=>t.id===l.id);
 const saved=p.saved.includes(l.id);
 const [open,setOpen]=useState(false);
 const note=p.notes[l.id]??'';
 const sections=[['What is it?',l.what],['Why is it needed?',l.why],['How does it work?',l.how],['A real-life example',l.example],['Technical explanation',l.technical],['Advantages',l.pros],['Disadvantages',l.cons],['Real-world applications',l.applications],['Practice exercise',l.exercise],['Summary',l.summary]] as [string,string|string[]][];
 return <><a className="text-link" href={'#curriculum/'+l.moduleIndex}><ArrowLeft size={16}/> {l.module}</a>
 <Heading tag={l.level+' · MODULE '+(l.moduleIndex+1)} title={l.title}>{l.what}</Heading>
 <div className="actions lesson-actions"><Button onClick={()=>set(x=>complete(x,l.id))}>{p.done.includes(l.id)?<><Check size={16}/> Completed</>:<>Mark complete <Check size={16}/></>}</Button><Button variant="outline" onClick={()=>set(x=>({...x,saved:saved?x.saved.filter(id=>id!==l.id):[...x.saved,l.id]}))}><Bookmark size={16}/>{saved?'Bookmarked':'Bookmark'}</Button><Button variant="outline" onClick={()=>download(l.id+'.md','# '+l.title+'\n\n'+sections.map(([k,v])=>'## '+k+'\n'+(Array.isArray(v)?v.map(x=>'- '+x).join('\n'):v)).join('\n\n')+'\n\n## Interview\n'+l.interview+'\n'+l.answer+'\n\n## Personal notes\n'+note,'text/markdown')}><ArrowDownToLine size={16}/> Download notes</Button></div>
 <div className="grid two">{sections.slice(1,4).map(([k,v])=><section className="panel inset" key={k}><h3>{k}</h3><p>{v}</p></section>)}</div>
 <section className="panel inset section-gap"><div className="split"><div><div className="eyebrow">VISUAL WALKTHROUGH</div><h2>Explore the request path</h2></div><Button variant="outline" onClick={()=>setOpen(!open)}>{open?'Close visualization':'Open visualization'} <Box size={17}/></Button></div><p className="muted">A related system model illustrates the components in this lesson.</p>{open&&<Lab scenario={l.scenario??'client-server'} lowGraphics={p.lowGraphics}/>}</section>
 <div className="grid two section-gap">{sections.slice(4).map(([k,v])=><section className="panel inset" key={k}><h3>{k}</h3>{Array.isArray(v)?<ul>{v.map((x,i)=><li key={i}>{x}</li>)}</ul>:<p>{v}</p>}</section>)}</div>
 <div className="section-gap"><StudyCode java={l.java} python={l.python} uml={l.uml}/></div>
 <section className="panel inset section-gap"><h3>Interview check</h3><p>{l.interview}</p><details><summary>Reveal an answer</summary><p>{l.answer}</p></details><a className="text-link" href={'#tutor/'+l.id}>Ask the tutor about this lesson <ArrowRight size={15}/></a></section>
 <section className="panel inset section-gap"><label htmlFor="lesson-note"><h3>My notes</h3></label><textarea id="lesson-note" value={note} onChange={e=>{const v=e.currentTarget.value;set(x=>({...x,notes:{...x.notes,[l.id]:v}}));}} placeholder="Write down the trade-off you want to remember…"/><small className="muted">Saved automatically on this device.</small></section>
 <div className="split section-gap">{idx>0?<LinkButton sub to={'lesson/'+lessons[idx-1].id}><ArrowLeft size={16}/> Previous lesson</LinkButton>:<span/>}{idx<lessons.length-1&&<LinkButton to={'lesson/'+lessons[idx+1].id}>Next lesson <ArrowRight size={16}/></LinkButton>}</div></>;
}
function LabView({sub,p}:{sub:string;p:Progress}){
 const active=labs.find(x=>x.id===sub)??labs[0];
 return <><Heading tag="INTERACTIVE WORKSPACE" title="3D Visualization Laboratory">Pick a system and change one variable at a time. All metrics come from educational simulations.</Heading><div className="chips">{labs.map(l=><a className={'btn btn-small '+(l.id===active.id?'btn-primary':'btn-outline')} href={'#lab/'+l.id} key={l.id}>{l.title}</a>)}</div><div className="panel inset section-gap"><div className="eyebrow">{active.tag}</div><h2>{active.title}</h2><p className="muted">{active.text}</p><Lab key={active.id} scenario={active.id} lowGraphics={p.lowGraphics}/></div></>;
}
function InterviewList({sub}:{sub:string}){
 const {cases}=useCatalog();
 const [company,setCompany]=useState('All');const [q,setQ]=useState('');
 const mode=sub==='HLD'||sub==='LLD'?sub:'All';
 const filtered=cases.filter(c=>(mode==='All'||c.type===mode)&&(company==='All'||c.company===company)&&c.title.toLowerCase().includes(q.trim().toLowerCase()));
 return <><Heading tag="INTERVIEW PREPARATION" title="Interview library">Use these representative practice problems to rehearse. Company tags describe relevant product domains, not verified questions from company interviews.</Heading>
 <div className="panel inset filters"><div className="chips">{['All','HLD','LLD'].map(t=><a key={t} className={'btn btn-small '+(t===mode?'btn-primary':'btn-outline')} href={'#interviews'+(t==='All'?'':'/'+t)}>{t}</a>)}</div><label>Company focus<select value={company} onChange={e=>setCompany(e.target.value)}>{companies.map(c=><option key={c}>{c}</option>)}</select></label><label>Find a case<input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search case studies"/></label></div>
 <p className="muted" aria-live="polite">{filtered.length} case studies</p><div className="grid three">{filtered.map((c,i)=><Card key={c.id} title={c.title} icon={c.type==='HLD'?<Layers3 size={20}/>:<Code2 size={20}/>} tone={tones[i%tones.length]} href={'case/'+c.id}>{c.type} · {c.difficulty}{c.company?' · '+c.company+' practice':''}</Card>)}</div>{!filtered.length&&<p className="panel inset">No case studies match these filters. Try All companies or a different keyword.</p>}</>;
}
function CaseView({c,p}:{c:Study;p:Progress}){
 const [visual,setVisual]=useState(false);
 const pairs=Object.entries(c.sections);
 return <><a className="text-link" href={'#interviews/'+c.type}><ArrowLeft size={16}/> Interview library</a><Heading tag={c.type+' · '+c.difficulty} title={c.title}>{c.company?'Representative '+c.company+'-domain practice. Not reported interview history.':'General interview practice.'}</Heading><div className="actions"><LinkButton to={'mock/'+c.id}><Target size={17}/> Practise in mock interview</LinkButton><Button variant="outline" onClick={()=>download(c.id+'.md','# '+c.title+'\n\n'+pairs.map(([k,v])=>'## '+k+'\n'+v).join('\n\n')+'\n\n## Java\n'+c.java+'\n\n## Python\n'+c.python,'text/markdown')}><ArrowDownToLine size={17}/> Download case notes</Button></div>
 <section className="panel inset section-gap"><div className="split"><h2>Interactive architecture</h2><Button variant="outline" onClick={()=>setVisual(!visual)}>{visual?'Hide architecture':'Explore architecture'} <Box size={17}/></Button></div>{visual&&<Lab scenario={c.scenario} custom={c.flow} lowGraphics={p.lowGraphics}/>}</section>
 <div className="grid two section-gap">{pairs.map(([key,value])=><section key={key} className="panel inset"><h3>{key}</h3><p className="preserve">{value}</p></section>)}</div><div className="section-gap"><StudyCode java={c.java} python={c.python}/></div></>;
}
function Bookmarks({p}:{p:Progress}){const {lessons}=useCatalog();const saved=lessons.filter(l=>p.saved.includes(l.id));const noted=lessons.filter(l=>p.notes[l.id]?.trim());return <><Heading tag="YOUR WORKSPACE" title="Bookmarks & notes">Reopen saved concepts or take your notes with you.</Heading><div className="grid two"><div className="panel inset"><h2>Bookmarked lessons</h2>{saved.length?saved.map(l=><a href={'#lesson/'+l.id} key={l.id} className="rowlink">{l.title}<ChevronRight size={15}/></a>):<p className="muted">Use Bookmark on a lesson to add it here.</p>}</div><div className="panel inset"><div className="split"><h2>Personal notes</h2><Button size="sm" variant="outline" disabled={!noted.length} onClick={()=>download('systemdesign-notes.md',noted.map(l=>'## '+l.title+'\n'+p.notes[l.id]).join('\n\n'),'text/markdown')}><ArrowDownToLine size={15}/> Export</Button></div>{noted.length?noted.map(l=><div key={l.id} className="note-item"><a className="text-link" href={'#lesson/'+l.id}>{l.title}</a><p className="preserve">{p.notes[l.id]}</p></div>):<p className="muted">Write a note in any lesson. It will appear here.</p>}</div></div></>;}
function Roadmap(){const [d,setD]=useState<30|60|90>(30);const t=paths[d];return <><Heading tag="STUDY PLAN" title="Learning roadmap">Pick the time you have and follow concrete milestones.</Heading><div className="chips">{([30,60,90] as const).map(x=><Button key={x} variant={d===x?'default':'outline'} onClick={()=>setD(x)}>{x} days</Button>)}</div><div className="panel inset section-gap"><h2>{t.name}</h2><p className="muted">{t.intro}</p>{t.weeks.map(([n,title,text],i)=><div key={n} className="timeline-row"><span className="tile-icon">{i+1}</span><div><small>{n}</small><h3>{title}</h3><p>{text}</p></div></div>)}<LinkButton to="curriculum">Open curriculum <ArrowRight size={16}/></LinkButton></div></>;}
function Analytics({p}:{p:Progress}){const {modules}=useCatalog();const next=modules.findIndex(m=>m.topics.some(t=>!p.done.includes(t.id)));const badges=[['First lesson',p.done.length>0],['Steady learner',streak(p.days)>=3],['Interview ready',p.reports.some(r=>r.score>=70)],['Systems explorer',p.done.length>=20]] as const;return <><Heading tag="YOUR WORKSPACE" title="Progress analytics">See what you’ve studied and what to revisit next.</Heading><div className="grid two"><section className="panel inset"><h2>Module progress</h2>{modules.map(m=>{const n=m.topics.filter(t=>p.done.includes(t.id)).length;return <div key={m.title} className="progress-row"><div className="split"><span>{m.title}</span><small>{n}/{m.topics.length}</small></div><progress max={m.topics.length} value={n} aria-label={m.title}/></div>;})}</section><div className="stack"><section className="panel inset"><h2>XP and achievements</h2><p>{p.xp} XP · {streak(p.days)} day streak</p><div className="chips">{badges.map(([v,on])=><span key={v} className={'badge '+(on?'earned':'')}>{on?'✓ ':''}{v}</span>)}</div></section><section className="panel inset"><h2>Recommended next</h2><p>{next>=0?modules[next].title:'Review your notes or try an interview case.'}</p><LinkButton to={next>=0?'curriculum/'+next:'interviews'}>Continue <ArrowRight size={16}/></LinkButton></section><section className="panel inset"><h2>Interview history</h2>{p.reports.length?p.reports.slice(0,6).map((r,i)=><div key={i} className="rowlink"><span>{r.title} <small>{r.date}</small></span><strong>{r.score}/100</strong></div>):<p className="muted">Complete a mock interview to save a score.</p>}</section></div></div></>;}
function Profile({p,set,onAccessChange}:{p:Progress;set:(f:(p:Progress)=>Progress)=>void;onAccessChange:()=>void}){return <><Heading tag="YOUR WORKSPACE" title="Profile & settings">Personalize the studio or back up your learning progress.</Heading><div className="grid two"><section className="panel inset stack"><h2>Preferences</h2><label>Display name<input maxLength={80} value={p.name} onChange={e=>{const name=e.target.value;set(x=>({...x,name}));}} placeholder="Your name"/></label><label className="toggle"><input type="checkbox" checked={p.dark} onChange={e=>{const dark=e.target.checked;set(x=>({...x,dark}));}}/> Dark theme</label><label className="toggle"><input type="checkbox" checked={p.lowGraphics} onChange={e=>{const lowGraphics=e.target.checked;set(x=>({...x,lowGraphics}));}}/> Low graphics mode</label><Button variant="outline" onClick={()=>download('systemdesign-progress.json',JSON.stringify(p,null,2),'application/json')}><ArrowDownToLine size={16}/> Export learning progress</Button><label>Import learning progress<input type="file" accept=".json,application/json" onChange={async e=>{const f=e.target.files?.[0];if(!f)return;try{const raw=JSON.parse(await f.text());if(!raw||!Array.isArray(raw.done))throw Error();set(()=>normalize(raw));}catch{window.alert('Choose a valid SystemDesign progress export.');}}}/></label></section><section className="panel inset"><h2>Account & cloud backup</h2><Account progress={p} onAccessChange={onAccessChange} onRestore={data=>set(()=>normalize(data))}/></section></div></>;}
export default function Studio({initialCatalog}:{initialCatalog:Catalog}){
 const {access,refresh}=useBilling();
 const [fullCatalog,setFullCatalog]=useState<Catalog|null>(null);
 const [catalogError,setCatalogError]=useState(false);
 const unlocked=!billingEnabled||(access.allowed&&Boolean(fullCatalog));
 const data=unlocked&&fullCatalog?fullCatalog:initialCatalog;
 const {modules,cases}=data;
 const lessons=useMemo(()=>flatten(data),[data]);
 useEffect(()=>{
   if(!billingEnabled||!access.allowed||!access.token){setFullCatalog(null);setCatalogError(false);return;}
   const abort=new AbortController();
   void fetch('/api/catalog',{headers:{authorization:'Bearer '+access.token},signal:abort.signal,cache:'no-store'}).then(async r=>{
    if(!r.ok)throw new Error('Access could not be verified');const v=await r.json() as Catalog;
    if(!abort.signal.aborted){setFullCatalog(v);setCatalogError(false);}
   }).catch(()=>{if(!abort.signal.aborted){setFullCatalog(null);setCatalogError(true);}});
   return()=>abort.abort();
 },[access.allowed,access.token]);
 const [loc,setLoc]=useState('home');const [p,set]=useState<Progress>(initial);const [ready,setReady]=useState(false);const [side,setSide]=useState(false);const [search,setSearch]=useState(false);const [query,setQuery]=useState('');
 const [page,sub='']=loc.split('/');
 const l=lessons.find(x=>x.id===sub);const c=cases.find(x=>x.id===sub);
 useEffect(()=>{try{set(normalize(JSON.parse(localStorage.getItem(progressKey)??'{}')));}catch{}setLoc(getHash());setReady(true);const h=()=>{setLoc(getHash());setSide(false);window.scrollTo(0,0);};const s=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setSearch(true);}if(e.key==='Escape'){setSearch(false);setSide(false);}};window.addEventListener('hashchange',h);window.addEventListener('keydown',s);return()=>{window.removeEventListener('hashchange',h);window.removeEventListener('keydown',s);};},[]);
 useEffect(()=>{if(ready){try{localStorage.setItem(progressKey,JSON.stringify(p));}catch{}}document.documentElement.dataset.theme=p.dark?'dark':'light';},[p,ready]);
 useEffect(()=>{if(page==='lesson'&&l&&ready){set(x=>addActivity({...x,recent:[l.id,...x.recent.filter(i=>i!==l.id)].slice(0,12)}));}},[page,l,ready]);
 const results=useMemo(()=>{const q=query.toLowerCase().trim();if(!q)return [];return [...lessons.filter(l=>(l.title+' '+l.module).toLowerCase().includes(q)).map(l=>({title:l.title,sub:l.module,href:'lesson/'+l.id})),...cases.filter(c=>c.title.toLowerCase().includes(q)).map(c=>({title:c.title,sub:c.type+' case study',href:'case/'+c.id}))].slice(0,18);},[query]);
 let content:ReactNode;
 const publicPage=['landing','home','curriculum','settings','login','register','access'].includes(page)||(page==='lesson'&&initialCatalog.modules.some(m=>m.topics.some(t=>t.id===sub)));
 if(billingEnabled&&!unlocked&&!publicPage)content=<><Heading tag="FULL ACCESS" title="Unlock the full studio">Sign in and redeem an access code or submit a UPI payment for manual admin review.</Heading><div className="actions"><LinkButton to="settings">Open account & access <ArrowRight size={16}/></LinkButton>{(access.loading||access.allowed&&!catalogError)&&<p role="status">Checking full access…</p>}{catalogError&&<Button variant="outline" onClick={refresh}>Retry access check</Button>}</div></>;
 else switch(page){
 case 'landing':content=<Dashboard p={p} landing/>;break;
 case 'home':content=<Dashboard p={p}/>;break;
 case 'curriculum':content=<Curriculum selected={sub} p={p}/>;break;
 case 'lesson':content=l?<LessonView key={l.id} l={l} p={p} set={set}/>:<Curriculum selected="" p={p}/>;break;
 case 'lab':content=<LabView sub={sub} p={p}/>;break;
 case 'playground':content=<><Heading tag="INTERACTIVE WORKSPACE" title="Architecture Playground">Build a graph, test failures, and visualize the result in 3D.</Heading><Playground lowGraphics={p.lowGraphics}/></>;break;
 case 'interviews':content=<InterviewList sub={sub}/>;break;
 case 'case':content=c?<CaseView key={c.id} c={c} p={p}/>:<InterviewList sub=""/>;break;
 case 'assessments':content=<><Heading tag="ACTIVE RECALL" title="Quizzes & flashcards">Test your recall, diagnose a failure and schedule your next review.</Heading><Assessments key={sub} p={p} set={set} lessons={lessons} modules={modules} start={sub}/></>;break;
 case 'mock':content=<><Heading tag="INTERVIEW PREPARATION" title="Mock interview">Practise a design discussion and get a transparent score and coaching.</Heading><Mock key={sub} cases={cases} start={sub} onReport={r=>set(x=>addActivity({...x,reports:[r,...x.reports].slice(0,20)},20))}/></>;break;
 case 'tutor':content=<><Heading tag="YOUR LEARNING ASSISTANT" title="System Design Tutor">Ask about a concept, practise with a hint, or get feedback on an architecture.</Heading><Coach key={sub} lessons={lessons} selected={l}/></>;break;
 case 'bookmarks':content=<Bookmarks p={p}/>;break;
 case 'roadmap':content=<Roadmap/>;break;
 case 'analytics':content=<Analytics p={p}/>;break;
 case 'settings':case 'login':case 'register':case 'access':content=<Profile p={p} set={set} onAccessChange={refresh}/>;break;
 default:content=<><Heading tag="NOT FOUND" title="That workspace doesn’t exist"/><LinkButton to="home">Back to dashboard</LinkButton></>;
 }
 const active=page==='lesson'?'curriculum':page==='case'?'interviews':page;
 return <CatalogContext.Provider value={data}><div className="shell"><a className="skip-link" href="#main" onClick={e=>{e.preventDefault();document.getElementById('main')?.focus();}}>Skip to content</a>{side&&<button className="backdrop" aria-label="Close navigation" onClick={()=>setSide(false)}/>}<aside className={'sidebar '+(side?'mobile-open':'')} aria-label="Main navigation"><a className="brand" href="#landing"><span className="brand-icon"><Box size={22}/></span><span>SystemDesign <b>3D</b><small>LEARN · VISUALIZE · ARCHITECT</small></span></a>
 <nav>{nav.map(g=><div className="nav-group" key={g.label}><h2>{g.label}</h2>{g.links.map(([title,id,I])=><a href={'#'+id} key={id} aria-current={active===id?'page':undefined}><I size={17}/><span>{title}</span>{active===id&&<span className="nav-indicator"/>}</a>)}</div>)}</nav><div className="sidebar-foot"><span className="avatar">{(p.name||'G').slice(0,1).toUpperCase()}</span><div><b>{p.name||'Guest learner'}</b><small>{p.xp} XP earned</small></div><a className="icon-btn" href="#settings" aria-label="Settings"><Settings2 size={16}/></a></div></aside>
 <div className="workspace"><div className="topbar"><div className="crumb"><button className="icon-btn mobile-menu" aria-label="Open navigation" onClick={()=>setSide(!side)}><Menu size={22}/></button><span>Studio</span><ChevronRight size={14}/><b>{titleBy[active]??'Overview'}</b></div><div className="top-actions"><button className="search-trigger" aria-label="Search concepts" onClick={()=>setSearch(true)}><Search size={17}/><span>Search concepts</span><kbd>Ctrl K</kbd></button><button className="icon-btn" aria-label={p.dark?'Switch to light theme':'Switch to dark theme'} onClick={()=>set(x=>({...x,dark:!x.dark}))}>{p.dark?<Sun size={19}/>:<Moon size={19}/>}</button></div></div>
 <main id="main" tabIndex={-1}>{billingEnabled&&!unlocked&&publicPage&&page!=='settings'&&<div className="panel inset split" style={{marginBottom:15}}><span><strong>Free preview</strong> · Unlock the full curriculum, labs, and interview practice.</span><LinkButton to="settings" sub>Account & full access <ArrowRight size={16}/></LinkButton></div>}<motion.div key={loc} initial={{opacity:0,y:5}} animate={{opacity:1,y:0}} transition={{duration:.18}}>{content}</motion.div><footer><span>SystemDesign 3D · Learning studio</span><span>Simulation metrics are estimates.</span></footer></main></div>
 {search&&<div className="modal-shade" onClick={()=>setSearch(false)}><div className="search-modal panel" role="dialog" aria-modal="true" aria-label="Search concepts" onClick={e=>e.stopPropagation()}><div className="split"><h2>Search concepts</h2><button className="icon-btn" aria-label="Close search" onClick={()=>setSearch(false)}><X size={20}/></button></div><input autoFocus value={query} onChange={e=>setQuery(e.target.value)} placeholder="Try ‘sharding’, ‘Kafka’ or ‘URL shortener’"/><div className="search-results">{results.length?results.map(r=><a className="rowlink" key={r.href} href={'#'+r.href} onClick={()=>setSearch(false)}><span>{r.title}<small>{r.sub}</small></span><ArrowRight size={16}/></a>):<p className="muted">{query?'No results. Try a shorter term.':'Search lessons and interview case studies.'}</p>}</div></div></div>}
 </div></CatalogContext.Provider>;
}
