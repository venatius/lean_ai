
import { createData } from '@lean/data';
import { workout } from '@lean/workout';
import { createFood } from '@lean/food';
import { createAI } from '@lean/ai';
import { Capacitor } from '@capacitor/core';
import { App as NativeApp } from '@capacitor/app';
import { App } from './App';
import { callbackReceiver } from './callback';

const url=import.meta.env.VITE_SUPABASE_URL as string|undefined;
const data=createData({url,publishableKey:import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,authRedirectTo:Capacitor.isNativePlatform()?'app.lean.personal://auth/callback':`${location.origin}/?app`});
const ai=createAI({url:url?`${url}/functions/v1/lean-ai`:undefined,getToken:scope=>data.getAccessToken(scope)});
const food=createFood({usdaSearch:url?async query=>{const accountScope=await data.getAccountScope(),token=await data.getAccessToken(accountScope);if(!token)return [];const response=await fetch(`${url}/functions/v1/lean-ai/nutrition`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({query,accountScope}),signal:AbortSignal.timeout(12000),redirect:'error'});if(!response.ok)return [];const body:unknown=await response.json();return body&&typeof body==='object'&&'foods' in body&&Array.isArray(body.foods)?body.foods:[]}:undefined});
const callback=callbackReceiver(value=>data.handleAuthCallback(value),()=>window.dispatchEvent(new CustomEvent('lean:notice',{detail:'Sign-in could not complete. Request a fresh link on this device.'})));
if(Capacitor.isNativePlatform()){
 void NativeApp.addListener('appUrlOpen',event=>{void callback(event.url)});
 void NativeApp.getLaunchUrl().then(event=>{if(event?.url)void callback(event.url)});
}else if(new URL(location.href).searchParams.has('code')){
 const incoming=location.href;history.replaceState(null,'',`${location.origin}/?app`);void callback(incoming);
}
export default function AppBootstrap(){return <App data={data} workout={workout} food={food} ai={ai}/>}
