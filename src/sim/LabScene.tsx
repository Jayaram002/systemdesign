'use client';
import { Canvas, useFrame } from '@react-three/fiber';
import { Grid } from '@react-three/drei/core/Grid';
import { Html } from '@react-three/drei/web/Html';
import { Line } from '@react-three/drei/core/Line';
import { OrbitControls } from '@react-three/drei/core/OrbitControls';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { Edge, Node } from './engine';
import { blocked, colorOf, failed } from './engine';
import type { Scenario, ScenarioGraph, Settings } from './engine';
import css from './Lab.module.css';

export type SceneProps = {graph:ScenarioGraph; scenario:Scenario; settings:Settings; routes:Edge[]; chosen?:string;
 onSelect:(id:string)=>void; running:boolean; speed:number; low:boolean; cameraRevision:number};
const vector = (node:Node) => new THREE.Vector3(node.x||0,.75,node.y||0);
function Packet({a,b,speed,running,reverse,phase=false}:{a:THREE.Vector3;b:THREE.Vector3;speed:number;running:boolean;reverse?:boolean;phase?:boolean}) {
 const ref=useRef<THREE.Mesh>(null);
 const time=useRef(phase?.29:0);
 useFrame((_,delta)=>{
   if(running)time.current+=Math.min(.08,delta)*speed*.82;
   const t=(time.current+(reverse?.52:0))%1;
   if(ref.current)ref.current.position.lerpVectors(reverse?b:a,reverse?a:b,t);
 });
 return <mesh ref={ref} position={a}><sphereGeometry args={[reverse?.075:.105,12,10]}/><meshBasicMaterial color={reverse?'#62e59a':'#6fbdff'}/></mesh>;
}
function Building({node,selected,isDown,pick}:{node:Node;selected:boolean;isDown:boolean;pick:()=>void}) {
 const c=isDown?'#fb7188':colorOf(node.kind);
 const light = <meshStandardMaterial color={c} roughness={.45} metalness={.15} emissive={c} emissiveIntensity={selected?.7:.19}/>;
 return <group position={[node.x||0,0,node.y||0]} onClick={ev=>{ev.stopPropagation();pick()}}>
   <mesh position={[0,.08,0]}><cylinderGeometry args={[.73,.78,.15,6]}/><meshStandardMaterial color={c} emissive={c} emissiveIntensity={selected?.55:.09} roughness={.64} metalness={.3}/></mesh>
   {node.kind==='database'||node.kind==='storage'||node.kind==='queue'
    ? [0,1,2].map(i=><mesh key={i} position={[0,.33+.26*i,0]}><cylinderGeometry args={[.46,.46,.2,24]}/>{light}</mesh>)
    : node.kind==='client' ? <group>
        <mesh position={[0,.67,0]}><boxGeometry args={[.93,.63,.18]}/>{light}</mesh>
        <mesh position={[0,.7,.1]}><planeGeometry args={[.75,.44]}/><meshStandardMaterial color="#162541" emissive={c} emissiveIntensity={.15}/></mesh>
        <mesh position={[0,.27,0]}><boxGeometry args={[.14,.25,.16]}/>{light}</mesh>
      </group> : node.kind==='network'||node.kind==='security'||node.kind==='ai' ?
      <mesh position={[0,.59,0]} rotation={[.12,.65,.18]}><octahedronGeometry args={[.57,0]}/>{light}</mesh> :
      [0,1,2].map(i=><group key={i} position={[0,.31+.25*i,0]}><mesh><boxGeometry args={[.95,.19,.65]}/>{light}</mesh><mesh position={[.31,0,.333]}><boxGeometry args={[.14,.038,.02]}/><meshBasicMaterial color={isDown?'#fecdd3':'#d7f9ff'}/></mesh></group>)}
   {selected && <mesh rotation={[-Math.PI/2,0,0]} position={[0,.18,0]}><ringGeometry args={[.79,.84,36]}/><meshBasicMaterial color={c} side={THREE.DoubleSide}/></mesh>}
   <Html center position={[0,1.42,0]} zIndexRange={[10,0]} style={{pointerEvents:'none'}}><span className={css.label3d}>{node.label}{isDown?' • down':''}</span></Html>
 </group>;
}
function Crowd({node}:{node:Node}){
 const vertices=useMemo(()=>Float32Array.from(Array.from({length:100},(_,i)=>[(node.x||0)-.85-(i%10)*.092,.2+Math.floor(i/10)*.08,(node.y||0)+Math.sin(i*7)*.23]).flat()),[node.x,node.y]);
 return <points><bufferGeometry><bufferAttribute attach="attributes-position" args={[vertices,3]}/></bufferGeometry><pointsMaterial color="#60aaff" size={.046} sizeAttenuation transparent opacity={.7}/></points>;
}
function Camera({revision}:{revision:number}){
 const transition=useRef(0);
 useFrame(({camera:current},delta)=>{
   if(transition.current===revision)return;
   current.position.lerp(goHome,Math.min(1,delta*6));
   if(current.position.distanceTo(goHome)<.05)transition.current=revision;
 });
 return null;
}
const goHome = new THREE.Vector3(0,8.9,13);
export default function LabScene({graph,scenario,settings,routes,chosen,onSelect,running,speed,low,cameraRevision}:SceneProps){
 const nodes=new Map(graph.nodes.map(n=>[n.id,n]));
 const open=new Set(routes.map(e=>e.source+'>'+e.target));
 return <Canvas dpr={low?1:[1,1.7]} gl={{antialias:!low,powerPreference:low?'low-power':'default'}} camera={{position:[0,8.9,13],fov:47,near:.1,far:120}}>
  <color attach="background" args={['#10192b']}/>
  <ambientLight intensity={1.55}/>
  <directionalLight position={[4,8,5]} color="#dcecff" intensity={2.8}/>
  <pointLight position={[-5,4,-3]} color="#597dff" intensity={18} distance={20}/>
  <Grid position={[0,0,0]} args={[35,27]} cellSize={.55} cellColor="#223854" sectionSize={2.75} sectionColor="#314d75" fadeDistance={25}/>
  {graph.edges.map((edge,i)=>{
   const x=nodes.get(edge.source),y=nodes.get(edge.target); if(!x||!y)return null;
   const a=vector(x), b=vector(y), isDown=blocked(scenario,settings,edge), flows=open.has(edge.source+'>'+edge.target);
   return <group key={edge.source+'>'+edge.target+':'+i}>
     <Line points={[a,b]} lineWidth={flows?1.65:1.1} color={isDown?'#f9738a':flows?'#668ecb':'#455873'}/>
     {flows&&<><Packet a={a} b={b} speed={speed} running={running} phase={i%2===1}/>{!low&&<Packet a={a} b={b} speed={speed} running={running} reverse/>}</>}
   </group>;
  })}
  {graph.nodes.map(node=><Building key={node.id} node={node} selected={node.id===chosen} isDown={failed(scenario,settings,node.id)} pick={()=>onSelect(node.id)} />)}
  {scenario==='load-balancer'&&graph.nodes[0]&&<Crowd node={graph.nodes[0]}/>}
  <OrbitControls makeDefault enableDamping={!low} enablePan minDistance={5} maxDistance={35} maxPolarAngle={Math.PI*.46}/>
  <Camera revision={cameraRevision}/>
 </Canvas>;
}

