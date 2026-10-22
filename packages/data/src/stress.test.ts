import 'fake-indexeddb/auto';
import {afterEach,expect,it,vi} from 'vitest';
import {createData} from './index';
import type {BetaDataAPI,LeanRecord} from '@lean/shared';
type Row={id:string;user_id:string;[key:string]:unknown};
const server=vi.hoisted(()=>({online:false,rows:new Map<string,Row>(),unknown:new Set<string>(),clients:new Map<string,{token:string;revoked:boolean}>()}));
vi.mock('@supabase/supabase-js',()=>({createClient:(url:string)=>{
 const id=new URL(url).hostname.split('.')[0];let listener:((event:string,session:unknown)=>void)|undefined;
 const account=server.clients.get(id)!;
 return {auth:{getSession:async()=>({data:{session:{user:{id},access_token:account.token}},error:null}),getUser:async()=>({data:{user:account.revoked?null:{id}},error:account.revoked?{message:'revoked'}:null}),onAuthStateChange:(fn:typeof listener)=>{listener=fn;return {data:{subscription:{unsubscribe(){listener=undefined}}}}},signOut:async()=>{listener?.('SIGNED_OUT',null);return {error:null}}},
 channel:()=>({on(){return this},subscribe(){return this}}),removeChannel:async()=>{},
 from:()=>({insert:async(row:Row)=>{
  if(!server.online)return {error:{code:'503',message:'offline'}};
  if(account.revoked||row.user_id!==id)return {error:{code:'42501',message:'RLS'}};
  if(server.rows.has(row.id))return {error:{code:'23505',message:'duplicate'}};
  server.rows.set(row.id,structuredClone(row));
  // Unknown network result after successful server insert, once per owner.
  if(!server.unknown.has(id)){server.unknown.add(id);return {error:{code:'503',message:'response lost'}}}
  return {error:null};
 },select:()=>{
  const filters:((row:Row)=>boolean)[]=[];let cap=Infinity;
  const rows=()=>[...server.rows.values()].filter(row=>row.user_id===id&&filters.every(fn=>fn(row))).sort((a,b)=>a.id.localeCompare(b.id)).slice(0,cap);
  const query={eq:(field:string,value:unknown)=>{filters.push(row=>row[field]===value);return query},gt:(field:string,value:string)=>{filters.push(row=>String(row[field])>value);return query},order:()=>query,limit:(value:number)=>{cap=value;return query},single:async()=>({data:rows()[0],error:null}),then:(resolve:(result:unknown)=>void)=>{resolve({data:server.online&&!account.revoked?rows():[],error:!server.online||account.revoked?{message:'offline or revoked'}:null})}};
  return query;
 }})};
}}));
const open:BetaDataAPI[]=[];
const create=(id:string)=>{const service=createData({url:`https://${id}.example.test`,publishableKey:'synthetic-public',databaseName:`stress-${id}`});open.push(service);return service};
afterEach(async()=>{for(const data of open.splice(0))await data.close();server.rows.clear();server.clients.clear();server.unknown.clear();server.online=false});
it('preserves 750 revisions across ten isolated offline accounts, ambiguous uploads, reconnect and reload',async()=>{
 const started=Date.now();const ids=Array.from({length:10},(_,i)=>`synthetic-${i}`);
 ids.forEach(id=>server.clients.set(id,{token:`synthetic-token-${id}`,revoked:false}));
 const accounts=ids.map(create);
 await Promise.all(accounts.map(async(data,i)=>{
  for(let version=0;version<3;version++)for(let entity=0;entity<25;entity++)await data.save('water',`shared-${entity}`,{id:`shared-${entity}`,ml:(i+1)*100+version,occurredAt:'2026-10-15T12:00:00.000Z'},ids[i]);
  await data.sync();expect(data.getStatus().state).toBe('error');expect(data.getStatus().pending).toBe(75);
 }));
 expect(server.rows.size).toBe(0);server.online=true;
 await Promise.all(accounts.map(async(data)=>{await data.sync();await data.sync();expect(data.getStatus().pending).toBe(0)}));
 expect(server.rows.size).toBe(750);expect(server.unknown.size).toBe(10);
 await Promise.all(accounts.map(data=>data.close()));
 const reloaded=ids.map(create);
 await Promise.all(reloaded.map(async(data,i)=>{
  const exported=JSON.parse(await data.exportData('json')) as {records:LeanRecord[];pendingRecordIds:string[]};
  expect(exported.records).toHaveLength(75);expect(exported.pendingRecordIds).toEqual([]);
  expect(exported.records.every(row=>row.ownerId===ids[i])).toBe(true);
  const values=await data.list<{ml:number}>('water');expect(values).toHaveLength(25);expect(values.every(value=>value.ml===(i+1)*100+2)).toBe(true);
  server.clients.get(ids[i])!.token=`refreshed-${ids[i]}`;
  expect(await data.getAccessToken(ids[i])).toBe(`refreshed-${ids[i]}`);
  expect(await data.getAccessToken(ids[(i+1)%10])).toBeNull();
 }));
 // Revocation prevents online tokens and new uploads while retaining local data for explicit recovery.
 server.clients.get(ids[0])!.revoked=true;
 await reloaded[0].save('water','revoked-pending',{id:'revoked-pending',ml:200,occurredAt:'2026-10-15T12:00:00.000Z'});
 expect(await reloaded[0].getAccessToken()).toBeNull();await reloaded[0].sync();
 expect(reloaded[0].getStatus().pending).toBe(1);expect(server.rows.size).toBe(750);
 await reloaded[0].signOut();await reloaded[0].useOfflineAccount();expect((await reloaded[0].list('water')).length).toBe(26);
 expect(await reloaded[0].getAccessToken()).toBeNull();
 console.info(JSON.stringify({syntheticAccounts:10,immutableRevisions:750,projectedEntities:250,ambiguousWritesRecovered:10,revokedPendingPreserved:1,elapsedMs:Date.now()-started}));
},20000);
