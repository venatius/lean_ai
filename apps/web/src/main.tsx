import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { UpdateNotice } from './UpdateNotice';
import '@lean/shared/tokens.css';
const appRoute=Capacitor.isNativePlatform()||new URL(location.href).searchParams.has('app');
const Screen=appRoute?lazy(()=>import('./AppBootstrap')):lazy(()=>import('../../landing/src/Landing').then(module=>({default:module.Landing})));
createRoot(document.getElementById('root')!).render(<><Suspense fallback={<p role="status" style={{padding:24}}>Opening Lean…</p>}><Screen/></Suspense><UpdateNotice/></>);
