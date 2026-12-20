import {createRoot} from 'react-dom/client';
import Studio from '@/studio/Studio';
import {modules} from '@/content/curriculum';
import {cases} from '@/content/cases';
import '@/app/globals.css';
createRoot(document.getElementById('root')!).render(<Studio initialCatalog={{modules,cases}}/>);
