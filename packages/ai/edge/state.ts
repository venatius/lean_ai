import type {StateStore} from './router.ts';
import type {AIResponse} from '../../shared/src/index.ts';
/** Service-role REST client stays server-only. Failed persistence fails closed. */
export function createSupabaseState(url:string,serviceKey:string,fetcher:typeof fetch=fetch,options:{betaMode?:boolean}={}):StateStore {
 async function call(path:string,method='GET',body?:unknown){const response=await fetcher(`${url}/rest/v1/${path}`,{method,redirect:'error',headers:{apikey:serviceKey,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates'},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(5000)});if(!response.ok)throw new Error('AI state unavailable');const text=await response.text();return text.trim()?JSON.parse(text):null;}
 async function authorized(owner:string){if(options.betaMode&&await call('rpc/lean_beta_server_access','POST',{p_user:owner})!==true)throw new Error('Beta access unavailable');}
 return {
  async reserveLive(owner,identity,dailyCap,admission){await authorized(owner);return await call('rpc/lean_reserve_live_admission','POST',{p_user:owner,p_identity:identity,p_daily_cap:dailyCap,p_requests_per_minute:admission.requestsPerMinute,p_requests_per_day:admission.requestsPerDay,p_duration_seconds:admission.maxDurationSeconds})===true;},
  async reserve(owner,provider,cap,budget){await authorized(owner);if(options.betaMode&&!budget?.limits.length)return false;return budget?.limits.length?await call('rpc/lean_reserve_ai_budget','POST',{p_user:owner,p_identity:provider,p_daily_cap:cap,p_tokens:budget.tokens,p_limits:budget.limits})===true:await call('rpc/lean_reserve_ai','POST',{p_user:owner,p_provider:provider,p_cap:cap})===true;},
  async outcome(owner,provider,success,retryMs){await authorized(owner);await call('rpc/lean_record_ai_result','POST',{p_user:owner,p_provider:provider,p_success:success,p_retry_ms:Math.min(86400000,Math.max(0,Math.ceil(retryMs)))});},
  async cached(owner,key){await authorized(owner);const rows=await call(`lean_ai_cache?user_id=eq.${encodeURIComponent(owner)}&cache_key=eq.${encodeURIComponent(key)}&select=result&limit=1`);return (rows?.[0]?.result??null) as AIResponse|null;},
  async cache(owner,key,response){if(!response.ok)return;await authorized(owner);await call('lean_ai_cache','POST',{user_id:owner,cache_key:key,result:response,model:response.model,provider:response.provider});}
 };
}
/** No client member-list endpoint; this RPC is executable only by service_role. */
export function createBetaAuthorizer(url:string,serviceKey:string,fetcher:typeof fetch=fetch){return async(owner:string):Promise<boolean>=>{
 const response=await fetcher(`${url}/rest/v1/rpc/lean_beta_server_access`,{method:'POST',redirect:'error',headers:{apikey:serviceKey,'Content-Type':'application/json'},body:JSON.stringify({p_user:owner}),signal:AbortSignal.timeout(5000)});
 if(!response.ok)throw new Error('Beta access unavailable');
 return await response.json()===true;
};}
