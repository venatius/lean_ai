import { useEffect, useState } from 'react';

import { createData } from '@lean/data';
import { workout } from '@lean/workout';
import { createFood } from '@lean/food';
import { createAI } from '@lean/ai';
import { App } from './App';
import { callbackReceiver, hasAuthResponse } from './callback';

const url=import.meta.env.VITE_SUPABASE_URL as string|undefined;
const data=createData({url,publishableKey:import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,authRedirectTo:`${location.origin}/?app`});
const ai=createAI({url:url?`${url}/functions/v1/lean-ai`:undefined,getToken:scope=>data.getAccessToken(scope)});
const food=createFood({usdaSearch:url?async query=>{const accountScope=await data.getAccountScope(),token=await data.getAccessToken(accountScope);if(!token)return [];const response=await fetch(`${url}/functions/v1/lean-ai/nutrition`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({query,accountScope}),signal:AbortSignal.timeout(12000),redirect:'error'});if(!response.ok)return [];const body:unknown=await response.json();return body&&typeof body==='object'&&'foods' in body&&Array.isArray(body.foods)?body.foods:[]}:undefined});
let authFailure=false;
const authFailureListeners=new Set<()=>void>();
function reportAuthFailure(){authFailure=true;for(const listener of authFailureListeners)listener()}
const callback=callbackReceiver(value=>data.handleAuthCallback(value),reportAuthFailure);
if(hasAuthResponse(location.href)){
 const incoming=location.href;history.replaceState(null,'',`${location.origin}/?app`);void callback(incoming);
}
export default function AppBootstrap(){
 const [failed,setFailed]=useState(authFailure);
 useEffect(()=>{const show=()=>setFailed(true);authFailureListeners.add(show);if(authFailure)show();return()=>{authFailureListeners.delete(show)}},[]);
 return <>{failed&&<div className="auth-notice" role="alert"><span>Sign-in could not complete. Try signing in again on this device.</span><button aria-label="Dismiss sign-in error" onClick={()=>{authFailure=false;setFailed(false)}}>Dismiss</button></div>}<App data={data} workout={workout} food={food} ai={ai}/></>;
}
