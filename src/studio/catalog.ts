import {createContext,useContext,useMemo} from 'react';
import type {Lesson,Module} from '@/content/curriculum';
import type {Study} from '@/content/cases';
export type Catalog={modules:Module[];cases:Study[]};
export type Extended=Lesson&{module:string;moduleIndex:number;level:string};
export const flatten=(data:Catalog):Extended[]=>data.modules.flatMap((m,i)=>m.topics.map(t=>({...t,module:m.title,moduleIndex:i,level:m.level})));
export const CatalogContext=createContext<Catalog>({modules:[],cases:[]});
export function useCatalog(){const data=useContext(CatalogContext);return useMemo(()=>({...data,lessons:flatten(data)}),[data]);}
