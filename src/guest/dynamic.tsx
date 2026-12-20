import {lazy,Suspense,type ComponentType,type ReactNode} from 'react';
export default function dynamic<P extends object>(
 loader:()=>Promise<{default:ComponentType<P>}>,
 options?:{ssr?:boolean;loading?:()=>ReactNode}
){
 const View=lazy(loader);
 return function GuestDynamic(props:P){return <Suspense fallback={options?.loading?.()}><View {...props}/></Suspense>;};
}
