import { useEffect,useState } from 'react';
import type { BetaDataAPI, DataAPI } from '@lean/shared';
import { openGoogleSignIn } from './native';
// Older adapters fail closed while integration is staged.
export function BetaAccount({data,notify}:{data:DataAPI;notify:(message:string)=>void}) {
 const [access,setAccess]=useState('Checking your account…'),[busy,setBusy]=useState(false);
 const beta=data as Partial<BetaDataAPI>;
 const googleEnabled=import.meta.env.VITE_GOOGLE_SIGN_IN_ENABLED==='true';
 useEffect(()=>{let live=true,epoch=0;const check=async()=>{const run=++epoch;try{const scope=await data.getAccountScope(),user=await data.getUser();const result=user&&beta.getBetaAccess?await beta.getBetaAccess():null;if(!live||run!==epoch||await data.getAccountScope()!==scope)return;setAccess(!user?'':result?.active?'Beta access is active.':'This account has no beta invitation yet. Logging still works on this device.')}catch{if(live&&run===epoch)setAccess('Could not check your account. Logging still works; try again when you are online.')}};void check();const unsubscribe=data.subscribe(()=>void check());return()=>{live=false;unsubscribe()}},[data]);
 return <><p role="status" className="fine-print">{access}</p>{googleEnabled&&<button className="secondary full" disabled={busy||!beta.signInWithGoogle} onClick={async()=>{setBusy(true);try{if(!beta.signInWithGoogle)throw Error('Google sign-in is not available in this adapter.');await openGoogleSignIn((await beta.signInWithGoogle()).url);notify('Continue Google sign-in in your browser. Beta cloud access requires an active invitation.')}catch{notify('Google sign-in is unavailable. Use your existing magic-link account or continue locally.')}finally{setBusy(false)}}}>{busy?'Opening sign-in…':'Continue with Google'}</button>}{googleEnabled?<p className="fine-print">Use the Google account associated with your invitation. If your existing Lean data is missing after sign-in, contact the operator before creating or merging a profile.</p>:null}</>;
}
