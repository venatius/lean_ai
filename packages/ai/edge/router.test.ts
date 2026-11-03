import {it,expect} from 'vitest';
import {createRouter,ProviderFailure,type StateStore,type Provider} from './router';
import {createEdgeHandler} from './handler';
const request={id:'r',task:'coach_text',input:{summary:'calories left 400'},neverSendPhotos:false} as const;
function store():StateStore {return {reserve:async()=>true,outcome:async()=>{},cached:async()=>null,cache:async()=>{}};}
function provider(id:Provider['id'],invoke:Provider['invoke']):Provider{return {id,model:id,dailyCap:100,tasks:['coach_text','food_vision'],invoke};}
it('empty model lists use the full default Gemini then Groq chain',async()=>{
 const calls:string[]=[];
 const failing=(id:Provider['id'],model:string):Provider=>({...provider(id,async()=>{calls.push(model);throw new ProviderFailure(429,60000);}),model});
 const success={...provider('groq',async()=>{calls.push('groq-first');return {result:{text:'ok',proposals:[]}};}),model:'groq-first'};
 const router=createRouter({store:store(),providers:[failing('gemini','gemini-first'),failing('gemini','gemini-second'),failing('gemini_lite','gemini-lite'),success,failing('groq','groq-second')]});
 expect((await router('owner',{...request,modelOrder:[]})).ok).toBe(true);expect(calls).toEqual(['gemini-first','gemini-second','gemini-lite','groq-first']);
});
it('429 retries sequentially then fails over within five seconds',async()=>{const calls:string[]=[];const router=createRouter({store:store(),sleep:async()=>{},providers:[provider('gemini',async()=>{calls.push('gemini');throw new ProviderFailure(429);}),provider('groq',async()=>{calls.push('groq');return {result:{text:'Review this suggestion',proposals:[]}};})]});const now=Date.now();expect((await router('owner',request)).ok).toBe(true);expect(calls).toEqual(['gemini','gemini','groq']);expect(Date.now()-now).toBeLessThan(5000);});
it('honors long Retry-After without sleeping before another provider',async()=>{let sleeps=0;const router=createRouter({store:store(),sleep:async()=>{sleeps++;},providers:[provider('gemini',async()=>{throw new ProviderFailure(429,60000);}),provider('groq',async()=>({result:{text:'Hi',proposals:[]}}))]});expect((await router('owner',request)).ok).toBe(true);expect(sleeps).toBe(0);});
it('rejects wrong task output then succeeds through next provider',async()=>{const router=createRouter({store:store(),sleep:async()=>{},providers:[provider('gemini',async()=>({result:{items:[],questions:[]}})),provider('groq',async()=>({result:{text:'Hi',proposals:[]}}))]});expect((await router('owner',request)).ok).toBe(true);});
it('all down returns honest pending and recovers on retry',async()=>{let down=true;const router=createRouter({store:store(),sleep:async()=>{},providers:[provider('gemini',async()=>{if(down)throw new ProviderFailure(503);return {result:{items:[],questions:[]}};})]});const photo={...request,task:'food_vision' as const,input:{imageBase64:'abc'}};expect((await router('owner',photo)).ok).toBe(false);down=false;expect((await router('owner',photo)).ok).toBe(true);});
it('quota exhausted, privacy and store failures never invoke providers',async()=>{let calls=0;const p=provider('gemini',async()=>{calls++;return {result:{text:'Hi',proposals:[]}};});const s=store();s.reserve=async()=>false;expect((await createRouter({store:s,providers:[p]})('owner',request)).ok).toBe(false);expect((await createRouter({store:store(),providers:[p]})('owner',{...request,task:'food_vision',neverSendPhotos:true})).ok).toBe(false);s.reserve=async()=>{throw Error('private failure');};expect((await createRouter({store:s,providers:[p]})('owner',request)).ok).toBe(false);expect(calls).toBe(0);});
it('requires owner and forbids other accounts',async()=>{const handler=createEdgeHandler({ownerId:'00000000-0000-4000-8000-000000000001',origins:['https://lean.test'],authenticate:async()=> 'someone-else',run:async()=>({ok:false,task:'coach_text',code:'unavailable',message:'x'})});expect((await handler(new Request('https://edge.test',{method:'POST',headers:{Authorization:'Bearer secret'},body:'{}'}))).status).toBe(403);});
it('retains valid vision output without retrying a provider when derived cache storage fails',async()=>{
 let invokes=0,reservations=0;const outcomes:boolean[]=[];const state=store();state.reserve=async()=>{reservations++;return true};state.outcome=async(_owner,_id,success)=>{outcomes.push(success)};state.cache=async()=>{throw Error('cache unavailable')};
 const router=createRouter({store:state,sleep:async()=>{},providers:[provider('gemini',async()=>{invokes++;return {result:{items:[{name:'banana',estimatedGrams:118,cookingMethod:'raw',confidence:.95}],questions:[]}};})]});
 expect((await router('owner',{...request,task:'food_vision',input:{imageBase64:'abc'}})).ok).toBe(true);expect(invokes).toBe(1);expect(reservations).toBe(1);expect(outcomes).toEqual([true]);
});

it('settles promptly if cancellation happens while atomic quota reservation is pending',async()=>{
 const controller=new AbortController();let calls=0;const state=store();
 state.reserve=async()=>{controller.abort();return true};
 const router=createRouter({store:state,deadlineMs:30,sleep:async()=>{},providers:[provider('gemini',async()=>{calls++;return new Promise<never>(()=>{});})]});
 const outcome=await Promise.race([router('owner',request,controller.signal),new Promise<'hung'>(resolve=>setTimeout(()=>resolve('hung'),100))]);
 expect(outcome).not.toBe('hung');expect(calls).toBe(0);
});

it('does not miss cancellation raised synchronously inside a provider invocation',async()=>{
 const controller=new AbortController();let calls=0;
 const router=createRouter({store:store(),deadlineMs:30,sleep:async()=>{},providers:[provider('gemini',async()=>{calls++;controller.abort();return new Promise<never>(()=>{});})]});
 const outcome=await Promise.race([router('owner',request,controller.signal),new Promise<'hung'>(resolve=>setTimeout(()=>resolve('hung'),100))]);
 expect(outcome).not.toBe('hung');expect(outcome).toMatchObject({ok:false});expect(calls).toBe(1);
});
