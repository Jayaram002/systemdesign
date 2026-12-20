import Studio from '@/studio/Studio';
import {modules} from '@/content/curriculum';
import {cases} from '@/content/cases';
import {paidMode} from './api/member-access';
export default function Page(){
 const catalog=paidMode
  ?{modules:modules.slice(0,1).map(m=>({...m,topics:m.topics.slice(0,1)})),cases:[]}
  :{modules,cases};
 return <Studio initialCatalog={catalog}/>;
}
