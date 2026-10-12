/// <reference types="vite-plugin-pwa/client" />
import {useEffect,useRef,useState} from 'react';
import {registerSW} from 'virtual:pwa-register';
import {Capacitor} from '@capacitor/core';
import './update.css';
export function UpdateNotice(){
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false);
 const update=useRef<(()=>Promise<void>)|null>(null);
 useEffect(()=>{
  if(Capacitor.isNativePlatform())return;
  let active=true;
  update.current=registerSW({immediate:true,onNeedRefresh:()=>{if(active)setReady(true)}});
  return()=>{active=false};
 },[]);
 if(!ready)return null;
 return <aside className="lean-update" role="status"><span>A new Lean version is ready. Finish any unsaved edits first.</span><button disabled={busy} onClick={()=>{setBusy(true);void update.current?.().catch(()=>setBusy(false))}}>{busy?'Updating…':'Update Lean'}</button></aside>;
}
