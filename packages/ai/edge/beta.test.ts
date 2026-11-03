import {expect,it,vi} from 'vitest';
import {createEdgeHandler} from './handler';
import {createSupabaseState,createBetaAuthorizer} from './state';
import {createRouter,ProviderFailure,type Provider} from './router';
const owner='00000000-0000-4000-8000-000000000001';
const member=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const input={id:'beta',task:'coach_text',input:{text:'hello'},neverSendPhotos:false};
const req=(who:string,body:unknown=input,path='')=>new Request(`https://local.invalid/lean-ai${path}`,{method:'POST',headers:{Authorization:`Bearer ${who}`,'Content-Type':'application/json'},body:JSON.stringify(body)});
it('keeps owner-only mode by default and requires affirmative server membership for beta and nutrition',async()=>{
 const run=vi.fn(async()=>({ok:false as const,task:'coach_text' as const,code:'unavailable' as const,message:'test'}));
 const base={ownerId:owner,origins:[],authenticate:async(token:string)=>token,run};
 expect((await createEdgeHandler(base)(req(member(2)))).status).toBe(403);
 expect((await createEdgeHandler({...base,betaMode:true})(req(owner))).status).toBe(403);
 const authorize=vi.fn(async(who:string)=>who===member(2));
 const search=vi.fn(async()=>[]),reserve=vi.fn(async()=>true);
 const handler=createEdgeHandler({...base,betaMode:true,betaAuthorize:authorize,nutritionSearch:search,nutritionReserve:reserve});
 expect((await handler(req(member(2)))).status).toBe(200);
 expect((await handler(req(member(3),{query:'apple'},'/nutrition'))).status).toBe(403);
 expect(search).not.toHaveBeenCalled();expect(reserve).not.toHaveBeenCalled();
 run.mockClear();expect((await handler(req(member(2),{...input,accountScope:owner}))).status).toBe(403);expect(run).not.toHaveBeenCalled();
 expect((await createEdgeHandler({...base,betaMode:true,betaAuthorize:async()=>{throw Error('down');}})(req(owner))).status).toBe(503);
});
it('does not access cache/outcome or use unbudgeted fallback after beta membership revocation',async()=>{
 const requests:string[]=[];
 let active=true;
 const fetcher:typeof fetch=async(url)=>{requests.push(String(url));return new Response(String(url).includes('lean_beta_server_access')?String(active):'true');};
 const store=createSupabaseState('https://local.invalid','synthetic',fetcher,{betaMode:true});
 expect(await store.reserve(owner,'model',100)).toBe(false);
 expect(requests.every(url=>url.includes('lean_beta_server_access'))).toBe(true);
 active=false;requests.length=0;
 await expect(store.cached(owner,'same-image')).rejects.toThrow('Beta access unavailable');
 await expect(store.outcome(owner,'model',true,0)).rejects.toThrow('Beta access unavailable');
 expect(requests).toHaveLength(2);expect(requests.every(url=>url.includes('lean_beta_server_access'))).toBe(true);
 const malformed=createBetaAuthorizer('https://local.invalid','synthetic',async()=>new Response(JSON.stringify({active:true})));
 expect(await malformed(owner)).toBe(false);
});
it('ten concurrent requests through separate edge adapters share a quota; repeated owner cannot borrow another share',async()=>{
 // This deliberately mocked RPC models atomic DB admission. Actual SQL concurrency requires separate DB sessions.
 const counts=new Map<string,number>();let total=0;const upstream=vi.fn(async()=>({result:{text:'Own context only',proposals:[]}}));
 const fetcher:typeof fetch=async(url,init)=>{
  const body=JSON.parse(String(init?.body));
  if(String(url).includes('lean_beta_server_access'))return new Response(String(Number(body.p_user.slice(-12))<=10));
  if(String(url).includes('lean_reserve_ai_budget')){
   await Promise.resolve(); // all ten edge instances contend at the RPC boundary
   const used=counts.get(body.p_user)??0;
   if(total>=10||used>=1)return new Response('false');
   counts.set(body.p_user,used+1);total++;return new Response('true');
  }
  return new Response(null,{status:204});
 };
 const provider:Provider={id:'gemini',model:'synthetic',dailyCap:120,quotaLimits:[{key:'same-project',requestsPerDay:120,tokensPerDay:100000}],tasks:['coach_text'],invoke:upstream};
 const handlers=Array.from({length:10},()=>createEdgeHandler({ownerId:owner,origins:[],betaMode:true,betaAuthorize:createBetaAuthorizer('https://local.invalid','synthetic',fetcher),authenticate:async token=>token,run:createRouter({providers:[provider],store:createSupabaseState('https://local.invalid','synthetic',fetcher,{betaMode:true})})}));
 const replies=await Promise.all(handlers.map((handler,i)=>handler(req(member(i+1),{...input,id:String(i)})).then(r=>r.json())));
 expect(replies.every(r=>r.ok)).toBe(true);expect(upstream).toHaveBeenCalledTimes(10);expect(total).toBe(10);
 const again=await (await handlers[0](req(owner))).json();expect(again.ok).toBe(false);expect(total).toBe(10);
 expect((await handlers[0](req(member(11)))).status).toBe(403);
});


it('ten edge adapters fail over, recover and preserve their own contexts under bounded simultaneous load',async()=>{
 const ids=Array.from({length:10},(_,i)=>member(i+1));const active=new Set(ids);const counts=new Map<string,number>();
 let total=0,down=true;const attempts:string[]=[];
 const fetcher:typeof fetch=async(url,init)=>{
  const body=JSON.parse(String(init?.body));
  if(String(url).includes('lean_beta_server_access'))return new Response(String(active.has(body.p_user)));
  if(String(url).includes('lean_reserve_ai_budget')){
   await Promise.resolve();const own=counts.get(body.p_user)??0;
   if(!active.has(body.p_user)||total>=80||own>=6)return new Response('false');
   counts.set(body.p_user,own+1);total++;return new Response('true');
  }
  return new Response(null,{status:204});
 };
 const providers:Provider[]=[{id:'gemini',model:'synthetic-first',dailyCap:1000,quotaLimits:[{key:'verified-shared',requestsPerDay:1000}],tasks:['coach_text'],invoke:async request=>{
  attempts.push(`first:${request.id}`);
  if(down)throw new ProviderFailure(Number(request.id)%2===0?429:503,Number(request.id)%2===0?60000:0);
  return {result:{text:request.input.summary,proposals:[]}};
 }},{id:'groq',model:'synthetic-second',dailyCap:1000,quotaLimits:[{key:'verified-other-shared',requestsPerDay:1000}],tasks:['coach_text'],invoke:async request=>{attempts.push(`second:${request.id}`);return {result:{text:request.input.summary,proposals:[]}}}}];
 const handlers=ids.map(()=>createEdgeHandler({ownerId:owner,origins:[],betaMode:true,betaAuthorize:createBetaAuthorizer('https://local.invalid','synthetic',fetcher),authenticate:async token=>token,run:createRouter({providers,store:createSupabaseState('https://local.invalid','synthetic',fetcher,{betaMode:true}),sleep:async()=>{},random:()=>0})}));
 const batch=()=>Promise.all(handlers.map((handler,i)=>handler(req(ids[i],{...input,id:String(i),accountScope:ids[i],input:{text:'synthetic advice',summary:`own computed context ${i}`}})).then(r=>r.json())));
 const failedOver=await batch();expect(failedOver.every((r,i)=>r.ok&&r.provider==='groq'&&r.result.text===`own computed context ${i}`)).toBe(true);
 expect(total).toBe(25);down=false;
 const recovered=await batch();expect(recovered.every((r,i)=>r.ok&&r.provider==='gemini'&&r.result.text===`own computed context ${i}`)).toBe(true);
 expect(total).toBe(35);expect(attempts).toHaveLength(35);expect([...counts.values()].every(count=>count<=4)).toBe(true);
 active.delete(ids[0]);const before=total;
 expect((await handlers[0](req(ids[0]))).status).toBe(403);expect(total).toBe(before);expect(attempts).toHaveLength(35);
});
