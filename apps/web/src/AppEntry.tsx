import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { UpdateNotice } from './UpdateNotice';
const Screen=lazy(()=>import('./AppBootstrap'));

export function mountApp(root:HTMLElement){
 const app=createRoot(root);
 app.render(<><Suspense fallback={<p role="status" style={{padding:24}}>Opening Lean…</p>}><Screen/></Suspense><UpdateNotice/></>);
 return()=>app.unmount();
}
