import { expect, it, vi } from 'vitest';
import { createRouter, ProviderFailure, retryAfter, type StateStore, type Provider } from './router';
import { configuredProvider } from './providers';
it('reserves the constructed text prompt and bounded output without a large fixed cushion',async()=>{
 let prompt='';const provider=configuredProvider({id:'groq',model:'synthetic',key:'synthetic-server-credential',dailyCap:1000,maxOutputTokens:1500},async(_url,options)=>{const body=JSON.parse(String(options?.body));prompt=body.messages[0].content;return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({text:'ok',proposals:[]})}}]}));});
 const request={id:'tokens',task:'coach_text' as const,input:{text:'Hello',summary:{workout:'synthetic'}}};
 const reservation=provider.estimateTokens!(request);await provider.invoke(request,new AbortController().signal);
 expect(reservation).toBe(new TextEncoder().encode(prompt).length+64+1500);
 expect(reservation).toBeLessThan(4000);
});
import { createSupabaseState } from './state';
import { createEdgeHandler } from './handler';
import { createAI } from '../src/index';
import { createNutritionQuota } from './nutrition-quota';

const request = { id: 'r', task: 'coach_text', input: { text: 'Advice', summary: 'computed summary' }, neverSendPhotos: false } as const;
const result = { text: 'Review before changing the plan', proposals: [] };
it('tries every configured model of the same provider sequentially with isolated identities',async()=>{
 const calls:string[]=[],reserved:string[]=[];
 const state=persistentState(()=>0);const original=state.reserve;
 state.reserve=async(owner,identity,cap,budget)=>{reserved.push(identity);return original(owner,identity,cap,budget);};
 const providers=['first','second','third'].map(model=>({...p(async()=>{calls.push(model);if(model!=='third')throw new ProviderFailure(429,60000);return {result};}),model}));
 const response=await createRouter({store:state,providers})('owner',{...request,modelOrder:providers.map(provider=>({provider:provider.id,model:provider.model}))});
 expect(response).toMatchObject({ok:true,provider:'gemini',model:'third'});expect(calls).toEqual(['first','second','third']);expect(reserved).toEqual(['gemini:first','gemini:second','gemini:third']);
});
it('quota adapter atomically sends model and shared request/token limits without secret bearer headers',async()=>{
 const calls:{headers:Headers;body:unknown}[]=[];
 const state=createSupabaseState('https://backend.test','synthetic-service-credential,async(_url,init)=>{calls.push({headers:new Headers(init?.headers),body:JSON.parse(String(init?.body))});return new Response('true');});
 const limits=[{key:'gemini:model',requestsPerDay:20},{key:'gemini:shared',requestsPerMinute:5,tokensPerMinute:250000}];
 expect(await state.reserve('owner','gemini:model',20,{tokens:10000,limits})).toBe(true);
 expect(calls[0].body).toMatchObject({p_identity:'gemini:model',p_daily_cap:20,p_tokens:10000,p_limits:limits});expect(calls[0].headers.get('Authorization')).toBeNull();
});
it('stops subsequent provider attempts on client cancellation or overall deadline',async()=>{
 const controller=new AbortController();controller.abort();const invoke=vi.fn(async()=>({result}));
 expect((await createRouter({store:persistentState(()=>0),providers:[p(invoke)]})('owner',request,controller.signal)).ok).toBe(false);expect(invoke).not.toHaveBeenCalled();
 const delayed=vi.fn(()=>new Promise<never>(()=>{})),next=vi.fn(async()=>({result}));
 const response=await createRouter({store:persistentState(()=>0),providers:[p(delayed),{...p(next),model:'next'}],deadlineMs:15,sleep:async()=>{}})('owner',request);
 expect(response.ok).toBe(false);expect(delayed).toHaveBeenCalledTimes(1);expect(next).not.toHaveBeenCalled();
});
function persistentState(clock: () => number): StateStore {
  const rows = new Map<string, { day: number; requests: number; failures: number; until: number }>();
  function row(owner: string, provider: string) {
    const key = `${owner}/${provider}`, day = Math.floor(clock() / 86400000);
    let r = rows.get(key);
    if (!r || r.day !== day) { r = { day, requests: 0, failures: 0, until: 0 }; rows.set(key, r); }
    return r;
  }
  return {
    reserve: async (owner, provider, cap) => {
      const r = row(owner, provider);
      if (r.until > clock() || r.requests >= Math.floor(cap * .9)) return false;
      r.requests++; return true;
    },
    outcome: async (owner, provider, success, retryMs) => {
      const r = row(owner, provider);
      if (success) { r.failures = 0; r.until = 0; }
      else { r.failures++; if (r.failures >= 3 || retryMs > 300) r.until = Math.max(r.until, clock() + Math.max(retryMs, r.failures >= 3 ? 60000 : 0)); }
    },
    cached: async () => null, cache: async () => {},
  };
}
function p(invoke: Provider['invoke'], cap = 100): Provider { return { id: 'gemini', model: 'configured-model', dailyCap: cap, tasks: ['coach_text', 'food_vision'], invoke }; }
it('circuit survives router recreation and recovers at daily reset', async () => {
  let now = 0, calls = 0;
  const state = persistentState(() => now);
  const provider = p(async () => { calls++; throw new ProviderFailure(503); });
  const options = { store: state, providers: [provider], sleep: async () => {} };
  await createRouter(options)('owner', request); await createRouter(options)('owner', request);
  expect(calls).toBe(3);
  await createRouter(options)('owner', request); expect(calls).toBe(3);
  now = 86400000; await createRouter(options)('owner', request); expect(calls).toBe(5);
});
it('quota reservations isolate owners and skip before configured daily cap', async () => {
  const state = persistentState(() => 0);
  const call = vi.fn(async () => ({ result }));
  const run = createRouter({ store: state, providers: [p(call, 2)] });
  expect((await run('a', request)).ok).toBe(true);
  expect((await run('a', request)).ok).toBe(false);
  expect((await run('b', request)).ok).toBe(true);
  expect(call).toHaveBeenCalledTimes(2);
});
it('a provider ignoring abort still times out and fails over', async () => {
  const next: Provider = { ...p(async () => ({ result })), id: 'groq' };
  const run = createRouter({ store: persistentState(() => 0), providers: [p(() => new Promise(() => {})), next], timeoutMs: 15, sleep: async () => {} });
  expect((await run('owner', request)).ok).toBe(true);
});
it('date Retry-After is honored and numeric values clamp at zero', () => {
  expect(retryAfter('Thu, 01 Jan 1970 00:01:00 GMT', 0)).toBe(60000);
  expect(retryAfter('-4')).toBe(0); expect(retryAfter('invalid')).toBe(0);
});
it.each(['gemini', 'gemini_lite', 'groq', 'openrouter', 'cloudflare'] as const)('normalizes %s coach output and keeps keys only in upstream request headers', async id => {
  const fetcher = vi.fn(async () => new Response(JSON.stringify(id.startsWith('gemini') ? { candidates: [{ content: { parts: [{ text: JSON.stringify(result) }] } }] } : { choices: [{ message: { content: JSON.stringify(result) } }] })));
  const provider = configuredProvider({ id, key: 'synthetic-server-credential', model: 'configured-free-model', dailyCap: 10, accountId: 'account' }, fetcher);
  const run = createRouter({ providers: [provider], store: persistentState(() => 0) });
  const response = await run('owner', { ...request, providerOrder: [id] });
  expect(response.ok).toBe(true); expect(JSON.stringify(response)).not.toContain('synthetic-server-credential');
});
it('creates single-use constrained ephemeral credentials instead of exposing Gemini key', async () => {
  const fetcher = vi.fn(async () => new Response(JSON.stringify({ name: 'auth_tokens/synthetic-session' })));
  const provider = configuredProvider({ id: 'gemini', model: 'configured-live', task:'voice_session', liveAdmission:{requestsPerMinute:1,requestsPerDay:10,maxDurationSeconds:600,freeTierVerified:true}, key: 'synthetic-server-credential', dailyCap: 10 }, fetcher);
  const response = await provider.invoke({ ...request, task: 'voice_session' }, AbortSignal.timeout(1000));
  expect(response.result).toMatchObject({ token: 'auth_tokens/synthetic-session', model: 'configured-live' });
  const body = JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body));
  expect(body.uses).toBe(1); expect(body.liveConnectConstraints.model).toBe('models/configured-live');
  expect(JSON.stringify(response)).not.toContain('synthetic-server-credential');
});
it('state adapter persists outcomes through RPC and fails closed on storage errors', async () => {
  const requests: { path: string; body: unknown }[] = [];
  const fetcher: typeof fetch = async (url, init) => { requests.push({ path: String(url), body: JSON.parse(String(init?.body)) }); return new Response('true'); };
  const state = createSupabaseState('https://backend.test', 'synthetic-service-credential, fetcher);
  expect(await state.reserve('owner', 'gemini', 100)).toBe(true);
  await state.outcome('owner', 'gemini', false, Infinity);
  expect(requests[1]?.path).toContain('/rpc/lean_record_ai_result');
  expect(requests[1]?.body).toMatchObject({ p_retry_ms: 86400000, p_success: false });
  const down = createSupabaseState('https://backend.test', 'synthetic-service-credential, async () => new Response('', { status: 503 }));
  await expect(down.reserve('owner', 'gemini', 100)).rejects.toThrow('AI state unavailable');
});
it('CORS and owner authentication reject before any provider call', async () => {
  const run = vi.fn(async () => ({ ok: false as const, task: 'coach_text' as const, code: 'unavailable' as const, message: 'Unavailable' }));
  const handler = createEdgeHandler({ ownerId: '00000000-0000-4000-8000-000000000001', origins: ['https://app.test'], authenticate: async () => null, run });
  expect((await handler(new Request('https://edge.test', { method: 'POST', headers: { Origin: 'https://foreign.test' } }))).status).toBe(403);
  expect((await handler(new Request('https://edge.test', { method: 'POST' }))).status).toBe(401);
  expect(run).not.toHaveBeenCalled();
});
it('cache identity uses actual image plus hint, validates cached task, and honors explicit retry provider', async () => {
  const cached = new Map<string, Awaited<ReturnType<StateStore['cached']>>>();
  const state = persistentState(() => 0);
  state.cached = async (owner, key) => cached.get(owner + key) ?? null;
  state.cache = async (owner, key, response) => { cached.set(owner + key, response); };
  const invoke = vi.fn(async () => ({ result: { items: [], questions: [] } }));
  const run = createRouter({ store: state, providers: [p(invoke)] });
  const photo = { ...request, task: 'food_vision', input: { imageBase64: 'abc', imageHash: 'untrusted-client-hash', hint: 'rice' } };
  expect((await run('a', photo)).ok).toBe(true);
  expect(await run('a', photo)).toMatchObject({ ok: true, cached: true });
  await run('a', { ...photo, input: { ...photo.input, imageBase64: 'different' } });
  await run('b', photo); await run('a', { ...photo, providerOrder: ['gemini'], bypassCache:true });
  expect(invoke).toHaveBeenCalledTimes(4);
});
it.each(['coach_text', 'voice_session', 'stt', 'tts'] as const)('rejects image upload on %s before client token or server state access', async task => {
  const token = vi.fn(async () => 'synthetic-token');
  const invoke = vi.fn(async () => ({ result }));
  const malicious = { ...request, task, neverSendPhotos: true, input: { imageBase64: 'private-image' } };
  expect((await createAI({ url: 'https://edge.test', getToken: token }).run(malicious)).ok).toBe(false);
  expect((await createRouter({ providers: [p(invoke)], store: persistentState(() => 0) })('owner', malicious)).ok).toBe(false);
  expect(token).not.toHaveBeenCalled(); expect(invoke).not.toHaveBeenCalled();
});
it('nutrition requests require own quota reservation before USDA access', async () => {
  const owner = '00000000-0000-4000-8000-000000000001';
  const search = vi.fn(async () => []);
  const options = { ownerId: owner, origins: [], authenticate: async () => owner, run: async () => ({ ok: false as const, task: 'coach_text' as const, code: 'unavailable' as const, message: 'Unavailable' }), nutritionSearch: search };
  const request = () => new Request('https://edge.test/nutrition', { method: 'POST', headers: { Authorization: 'Bearer synthetic-token' }, body: JSON.stringify({ query: 'rice' }) });
  expect((await createEdgeHandler(options)(request())).status).toBe(503);
  expect((await createEdgeHandler({ ...options, nutritionReserve: async () => false })(request())).status).toBe(429);
  expect(search).not.toHaveBeenCalled();
  expect((await createEdgeHandler({ ...options, nutritionReserve: async () => true })(request())).status).toBe(200);
  const calls: unknown[] = [];
  const quota = createNutritionQuota('https://backend.test', 'synthetic-service-credential', 100, async (_url, init) => { calls.push(JSON.parse(String(init?.body))); return new Response('true'); });
  expect(await quota(owner)).toBe(true); expect(calls[0]).toMatchObject({ p_identity: 'nutrition_usda', p_limits:[{key:'nutrition_usda',requestsPerHour:100}] });
});
