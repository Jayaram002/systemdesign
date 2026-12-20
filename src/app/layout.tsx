import type {Metadata} from 'next';
import './globals.css';
export const metadata: Metadata = {title:'SystemDesign 3D · Learn, Visualize & Architect',description:'An interactive system design learning studio with 3D simulations, architecture building, and interview practice.'};
export default function RootLayout({children}:{children:React.ReactNode}) {
 return <html lang="en"><body>{children}</body></html>;
}
