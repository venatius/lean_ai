import {AIRequestSchema,DEFAULT_SETTINGS,type AIRequest,type AIResponse,type ProviderId} from '../../shared/src/index.ts';
import {validateResponse} from '../src/validation.ts';
export type LiveAdmission={requestsPerMinute:number;requestsPerDay:number;maxDurationSeconds:number;freeTierVerified:true};
export interface StateStore {
 /** Atomic owner lease and credential admission counters; never measured streaming usage. */
 reserveLive?(owner:string,identity:string,dailyCap:number,admission:LiveAdmission):Promise<boolean>;
 reserve(owner:string,provider:string,cap:number,budget?:{tokens:number;limits:QuotaLimit[]}):Promise<boolean>;
 outcome(owner:string,provider:string,success:boolean,retryMs:number):Promise<void>;
 cached(owner:string,key:string):Promise<AIResponse|null>;
 cache(owner:string,key:string,response:AIResponse):Promise<void>;
}
export type QuotaLimit={key:string;requestsPerMinute?:number;requestsPerHour?:number;requestsPerDay?:number;tokensPerMinute?:number;tokensPerDay?:number};
export type Provider={id:ProviderId;model:string;dailyCap:number;liveAdmission?:LiveAdmission;quotaLimits?:QuotaLimit[];maxOutputTokens?:number;estimateTokens?:(request:AIRequest)=>number;tasks:AIRequest['task'][];invoke:(request:AIRequest,signal:AbortSignal)=>Promise<{result:unknown;retryAfterMs?:number}>};
export class ProviderFailure extends Error {constructor(public status:number,public retryAfterMs=0){super('Provider unavailable');}}
export function retryAfter(value:string|null,now=Date.now()):number {if(!value)return 0;const seconds=Number(value);return Number.isFinite(seconds)?Math.max(0,seconds*1000):Math.max(0,Date.parse(value)-now)||0;}
export function createRouter(options:{providers:Provider[];store:StateStore;timeoutMs?:number;deadlineMs?:number;sleep?:(ms:number)=>Promise<void>;random?:()=>number}) {
 return async(owner:string,raw:unknown,requestSignal?:AbortSignal):Promise<AIResponse>=>{
 const p=AIRequestSchema.safeParse(raw);if(!p.success)return {ok:false,task:'coach_text',code:'invalid',message:'Invalid request'};const r=p.data;
 if(r.input.imageBase64&&r.task!=='food_vision')return {ok:false,task:r.task,code:'invalid',message:'Images are only accepted for food analysis'};
 if(r.task==='food_vision'&&r.neverSendPhotos)return {ok:false,task:r.task,code:'privacy',message:'Photo queued locally; sending disabled'};
 // Hash actual bytes on server; caller-supplied hash is never trusted as cache identity.
 let key:string|undefined;
 if(r.task==='food_vision'&&r.input.imageBase64){const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(r.input.imageBase64+'\n'+(r.input.hint??'')));key=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');}
 try {
 if(key&&!r.bypassCache){const hit=await options.store.cached(owner,key);if(hit){const valid=validateResponse(r,hit);if(valid.ok)return {...valid,cached:true};}}
 const order=r.providerOrder??DEFAULT_SETTINGS.providerOrder[r.task];
 const selections=r.modelOrder?.length?r.modelOrder.flatMap(selection=>options.providers.filter(p=>p.id===selection.provider&&p.model===selection.model)):[...new Set(order)].flatMap(id=>options.providers.filter(p=>p.id===id));
 const identities=new Set<string>();const deadline=AbortSignal.timeout(options.deadlineMs??60000);
 for(const provider of selections) {
 const id=provider.id,identity=`${id}:${provider.model}`;
 if(identities.has(identity)||!provider.tasks.includes(r.task))continue;identities.add(identity);
 for(let attempt=0;attempt<(r.task==='voice_session'?1:2);attempt++){
 if(deadline.aborted||requestSignal?.aborted)break;
 // Conservative request-byte/image/output budget, not a claim of measured provider tokens.
 const tokens=r.task==='voice_session'?0:provider.estimateTokens?.(r)??new TextEncoder().encode(JSON.stringify({...r.input,imageBase64:undefined})).length+64+(r.input.imageBase64?8192:0)+(provider.maxOutputTokens??1500);
 if(r.task==='voice_session'){
  if(!provider.liveAdmission||!options.store.reserveLive||!await options.store.reserveLive(owner,identity,provider.dailyCap,provider.liveAdmission))break;
 }else if(!await options.store.reserve(owner,identity,provider.dailyCap,{tokens,limits:provider.quotaLimits??[]}))break;
 if(deadline.aborted||requestSignal?.aborted)break;
 try {
 const signal=AbortSignal.any([deadline,...(requestSignal?[requestSignal]:[]),AbortSignal.timeout(options.timeoutMs??(r.task==='food_vision'?12000:8000))]);
 let onAbort:()=>void=()=>{};
 const cancellation=new Promise<never>((_,reject)=>{onAbort=()=>reject(new ProviderFailure(504));signal.addEventListener('abort',onAbort,{once:true});if(signal.aborted)onAbort();});
 let result:Awaited<ReturnType<Provider['invoke']>>;
 try {result=await Promise.race([cancellation,Promise.resolve().then(()=>{if(signal.aborted)throw new ProviderFailure(504);return provider.invoke(r,signal);})]);}
 finally {signal.removeEventListener('abort',onAbort);}
 const response=validateResponse(r,{ok:true,task:r.task,provider:id,model:provider.model,cached:false,result:result.result});
 if(!response.ok)throw new ProviderFailure(422);
 // For Live, success means credential issuance only, not a successful or metered stream.
 await options.store.outcome(owner,identity,true,0);
 // Derived cache availability must not discard a valid result or spend quota again.
 if(key){try{await options.store.cache(owner,key,response);}catch{/* A later request may regenerate an uncached result. */}}
 return response;
 }catch(error){const failure=error instanceof ProviderFailure?error:new ProviderFailure(503);const delay=Math.max(failure.retryAfterMs,100+Math.floor((options.random??Math.random)()*100));await options.store.outcome(owner,identity,false,delay);
 // Long Retry-After is recorded by the store and skipped, preserving prompt failover.
 if(attempt===0&&delay<=300&&(failure.status===422||failure.status===429||failure.status>=500)){await(options.sleep??(ms=>new Promise(resolve=>setTimeout(resolve,ms))))(delay);continue;}break;
 }
 }
 }
 return {ok:false,task:r.task,code:'unavailable',message:r.task==='food_vision'?'Pending analysis; use barcode, search, recents or manual logging':'AI unavailable; local commands remain available'};
 }catch{return {ok:false,task:r.task,code:'unavailable',message:'AI state unavailable; local logging remains available'};}
 };
}
