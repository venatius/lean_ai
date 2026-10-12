import Dexie, { type Table } from 'dexie';
import { useEffect,useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import type { LeanEvent,EventKind } from './model';
class LeanDatabase extends Dexie{
 events!:Table<LeanEvent,string>;
 photos!:Table<{id:string;blob:Blob;hash:string;hint:string;createdAt:string;owner:string},string>;
 products!:Table<import('./model').Food,string>;
 constructor(){super('lean-personal-v1');this.version(1).stores({events:'id,kind,entityId,occurredAt,owner,synced',photos:'id,hash,owner',products:'id,barcode,name'});}
}
export const db=new LeanDatabase();
const url=import.meta.env.VITE_SUPABASE_URL;const key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const cloud=url&&key?createClient(url,key):null;
let device=localStorage.getItem('lean-device');if(!device){device=crypto.randomUUID();localStorage.setItem('lean-device',device);}
let owner=localStorage.getItem('lean-owner')||'local';
export function currentOwner(){return owner;}
export function notify(){window.dispatchEvent(new Event('lean-change'));}
export async function record(kind:EventKind,payload:unknown,entityId=crypto.randomUUID(),occurredAt=new Date().toISOString()){
 const event:LeanEvent={id:crypto.randomUUID(),kind,payload,entityId,occurredAt,createdAt:new Date().toISOString(),deviceId:device!,owner,synced:0};
 await db.events.add(event);notify();void sync();return event;
}
export function latest<T>(events:LeanEvent[],kind:EventKind,fallback:T):T{return ([...events].filter(e=>e.kind===kind).sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id)).at(-1)?.payload as T)??fallback;}
export function mergeEvents(local:LeanEvent[],remote:LeanEvent[]){const map=new Map(local.map(e=>[e.id,e]));for(const e of remote){if(!map.has(e.id))map.set(e.id,e);}return [...map.values()].sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id));}
export function conflicts(events:LeanEvent[]){const groups=new Map<string,LeanEvent[]>();for(const e of events){if(!['profile','settings','plan','equipment','activeEquipment'].includes(e.kind))continue;const k=e.kind+e.entityId;groups.set(k,[...(groups.get(k)||[]),e]);}return [...groups.values()].filter(g=>g.some((e,i)=>g.slice(i+1).some(other=>e.deviceId!==other.deviceId&&Math.abs(Date.parse(e.createdAt)-Date.parse(other.createdAt))<60000)));}
let syncing=false;
let syncMessage=cloud?'Sign in to sync':'Stored on this device';
export function status(){return syncMessage;}
export async function sync(){
 if(!cloud||!navigator.onLine||syncing)return;syncing=true;
 try{const {data:{session},error:authError}=await cloud.auth.getSession();if(authError)throw authError;if(!session){syncMessage='Sign in to sync';return;}
  if(owner==='local'){await db.transaction('rw',db.events,db.photos,async()=>{await db.events.where('owner').equals('local').modify({owner:session.user.id});await db.photos.where('owner').equals('local').modify({owner:session.user.id});});}
  owner=session.user.id;localStorage.setItem('lean-owner',owner);
  const pending=await db.events.where('owner').equals(owner).filter(e=>!e.synced).toArray();
  if(pending.length){const {error}=await cloud.from('lean_events').upsert(pending.map(e=>({id:e.id,user_id:owner,kind:e.kind,entity_id:e.entityId,payload:e.payload,occurred_at:e.occurredAt,created_at:e.createdAt,device_id:e.deviceId})),{onConflict:'id',ignoreDuplicates:true});if(error)throw error;await db.events.bulkPut(pending.map(e=>({...e,synced:1})));}
  for(let offset=0;;offset+=500){const {data,error}=await cloud.from('lean_events').select('*').eq('user_id',owner).order('created_at').order('id').range(offset,offset+499);if(error)throw error;
   const remote:LeanEvent[]=(data||[]).map(e=>({id:e.id,owner:e.user_id,kind:e.kind,entityId:e.entity_id,payload:e.payload,occurredAt:e.occurred_at,createdAt:e.created_at,deviceId:e.device_id,synced:1}));
   await db.transaction('rw',db.events,async()=>{for(const e of remote){if(!await db.events.get(e.id))await db.events.add(e);}});if(!data||data.length<500)break;
  }syncMessage='Synced with your cloud';
 }catch{syncMessage='Sync pending. Your changes are saved locally.';}finally{syncing=false;notify();}
}
export function useEvents(){const [events,setEvents]=useState<LeanEvent[]>([]);const [loaded,setLoaded]=useState(false);const [error,setError]=useState('');
 useEffect(()=>{let live=true;const load=()=>db.events.where('owner').equals(owner).sortBy('createdAt').then(v=>{if(live){setEvents(v);setLoaded(true);}}).catch(()=>{if(live){setError('Local storage is unavailable. Enable browser storage before logging.');setLoaded(true);}});void load();window.addEventListener('lean-change',load);window.addEventListener('online',sync);void sync();const timer=setInterval(()=>void sync(),30000);
  let channel:ReturnType<NonNullable<typeof cloud>['channel']>|undefined;
  const auth=cloud?.auth.onAuthStateChange((_event,session)=>{if(session){setTimeout(()=>void sync(),0);channel?.unsubscribe();channel=cloud!.channel('lean-sync').on('postgres_changes',{event:'INSERT',schema:'public',table:'lean_events',filter:`user_id=eq.${session.user.id}`},()=>void sync()).subscribe();}});
  return()=>{live=false;clearInterval(timer);window.removeEventListener('lean-change',load);window.removeEventListener('online',sync);auth?.data.subscription.unsubscribe();void channel?.unsubscribe();};
 },[]);return {events,loaded,error};
}
export function exportData(events:LeanEvent[],format:'json'|'csv'){
 const quote=(v:unknown)=>'"'+String(v??'').replaceAll('"','""')+'"';
 const text=format==='json'?JSON.stringify({version:1,exportedAt:new Date().toISOString(),events},null,2):['id,kind,date,payload',...events.map(e=>[e.id,e.kind,e.occurredAt,JSON.stringify(e.payload)].map(quote).join(','))].join('\r\n');
 const url=URL.createObjectURL(new Blob([text],{type:format==='json'?'application/json':'text/csv'}));const a=document.createElement('a');a.href=url;a.download=`lean-${new Date().toISOString().slice(0,10)}.${format}`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
