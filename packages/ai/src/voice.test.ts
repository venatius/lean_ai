import { expect, it, vi } from 'vitest';
import { createAI, parseCommand, validateResponse } from './index';
import { connectLive, capturePCM, createPCMPlayer } from './voice';
import { createNativeVoice, type NativeSpeechPlugin } from './native';
import { retryPendingPhotos } from './queue';
import { DEFAULT_SETTINGS, type AIAPI, type PhotoJob } from '@lean/shared';

const events = () => ({ audio: vi.fn(), interrupted: vi.fn(), proposal: vi.fn(), text: vi.fn(), error: vi.fn(), state: vi.fn() });
it('stops acquired microphone tracks when audio setup fails',async()=>{
 const stop=vi.fn(),close=vi.fn(async()=>{});
 vi.stubGlobal('navigator',{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[{stop}]})}});
 vi.stubGlobal('AudioContext',class{state='suspended';resume=async()=>{throw new Error('setup rejected');};close=close;});
 try{await expect(capturePCM(()=>{})).rejects.toThrow('setup rejected');expect(stop).toHaveBeenCalledTimes(1);expect(close).toHaveBeenCalledTimes(1);}finally{vi.unstubAllGlobals();}
});
it('suppresses audio waiting for resume after interruption or close',async()=>{
 let resume:()=>void=()=>{};const createBuffer=vi.fn(),close=vi.fn(async()=>{});
 vi.stubGlobal('AudioContext',class{resume=()=>new Promise<void>(resolve=>{resume=resolve;});createBuffer=createBuffer;close=close;});
 try{const player=createPCMPlayer();const pending=player.play('AAA=');player.interrupt();resume();await pending;expect(createBuffer).not.toHaveBeenCalled();const second=player.play('AAA=');await player.close();resume();await second;expect(createBuffer).not.toHaveBeenCalled();expect(close).toHaveBeenCalledTimes(1);}finally{vi.unstubAllGlobals();}
});
it('does not save an old-account photo result after an account switch during analysis',async()=>{
 let scope='first-account';const savePhoto=vi.fn();
 const job:PhotoJob={id:'photo',imageHash:'hash',blob:new Blob(['synthetic']),hint:'',status:'pending',createdAt:new Date().toISOString()};
 const data={getAccountScope:async()=>scope,listPhotos:async()=>[job],savePhoto};
 const ai:AIAPI={parseCommand,run:async request=>{expect(request.accountScope).toBe('first-account');scope='second-account';return {ok:true,task:'food_vision',provider:'gemini',model:'configured',cached:false,result:{items:[],questions:[]}};}};
 expect(await retryPendingPhotos(data,ai,async()=>DEFAULT_SETTINGS)).toBe(0);expect(savePhoto).not.toHaveBeenCalled();
});
it('rejects task mismatches and permanent voice credentials', () => {
  const request = { id: 'r', task: 'voice_session', input: {}, neverSendPhotos: false } as const;
  expect(validateResponse(request, { ok: true, task: 'voice_session', provider: 'gemini', model: 'm', cached: false, result: { token: 'permanent-key', expiresAt: new Date(Date.now() + 60000).toISOString(), model: 'm' } }).ok).toBe(false);
  expect(validateResponse(request, { ok: true, task: 'coach_text', provider: 'gemini', model: 'm', cached: false, result: { text: 'Hi', proposals: [] } }).ok).toBe(false);
});
it('unconfigured cloud returns no invented reply and timed commands retain seconds', async () => {
  expect((await createAI().run({ id: 'r', task: 'coach_text', input: { text: 'Hi' }, neverSendPhotos: false })).ok).toBe(false);
  expect(parseCommand('Log 30 seconds')).toEqual({ type: 'log_set', reps: 1, weightKg: 0, durationSeconds: 30 });
});
it('Live setup uses scoped token; tools remain proposals and interruption clears playback', async () => {
  const callbacks = events(), sent: string[] = [];
  const ws = { readyState: 1, send: (value: string) => sent.push(value), close: vi.fn(), onopen: null as null | (() => void), onmessage: null as null | ((event: { data: string }) => Promise<void>) };
  const ai: AIAPI = { parseCommand, run: async () => ({ ok: true, task: 'voice_session', provider: 'gemini', model: 'configured-live', cached: false, result: { token: 'auth_tokens/synthetic-session', model: 'configured-live', expiresAt: new Date(Date.now() + 60000).toISOString() } }) };
  const socket = vi.fn(() => ws as unknown as WebSocket);
  const live = await connectLive(ai, callbacks, { socket });
  expect(socket.mock.calls[0]?.[0]).toContain('access_token=auth_tokens%2Fsynthetic-session');
  ws.onopen?.(); await ws.onmessage?.({ data: JSON.stringify({ setupComplete: {} }) });
  live?.sendPCM('AA=='); expect(sent.some(s => s.includes('audio/pcm;rate=16000'))).toBe(true);
  await ws.onmessage?.({ data: JSON.stringify({ toolCall: { functionCalls: [{ id: 'call', name: 'propose_action', args: { command: '{"type":"water","ml":250}' } }] }, serverContent: { interrupted: true } }) });
  expect(callbacks.proposal).toHaveBeenCalledWith({ type: 'water', ml: 250 });
  expect(sent.at(-1)).toContain('"executed":false'); expect(callbacks.interrupted).toHaveBeenCalled();
  callbacks.proposal.mockReturnValueOnce('Remaining 400 kcal');
  await ws.onmessage?.({data:JSON.stringify({toolCall:{functionCalls:[{id:'read',name:'propose_action',args:{command:'{"type":"read","subject":"macros"}'}}]}})});
  expect(sent.at(-1)).toContain('"status":"read_only_result"');expect(sent.at(-1)).toContain('Remaining 400 kcal');expect(sent.at(-1)).toContain('"executed":false');
  live?.close(); expect(ws.close).toHaveBeenCalled();
});
it('native commands work without cloud, avoid executing mutations and clean listeners', async () => {
  let transcript: ((event: { text: string; isFinal: boolean }) => void) | undefined;
  const remove = vi.fn(async () => {}), cloud = vi.fn();
  const native: NativeSpeechPlugin = {
    getAvailability: async () => ({ speech: true, tts: true, microphone: 'granted', offlineSpeechGuaranteed: false }),
    startListening: vi.fn(async () => {}), stopListening: vi.fn(async () => {}), speak: vi.fn(async () => {}), stopSpeaking: vi.fn(async () => {}),
    addListener: (async (event: string, callback: typeof transcript) => { if (event === 'speechResult') transcript = callback; return { remove }; }) as NativeSpeechPlugin['addListener'],
  };
  const callbacks = { transcript: vi.fn(), text: vi.fn(), proposal: vi.fn(), error: vi.fn() };
  const voice = createNativeVoice(native, { run: cloud, parseCommand }, callbacks);
  await voice.start(); transcript?.({ text: 'Log 250 ml water', isFinal: true });
  expect(callbacks.proposal).toHaveBeenCalledWith({ type: 'water', ml: 250 }); expect(cloud).not.toHaveBeenCalled();
  await voice.close(); expect(remove).toHaveBeenCalledTimes(2);
  transcript?.({ text: 'Log 500 ml water', isFinal: true }); expect(callbacks.proposal).toHaveBeenCalledTimes(1);
});
it('all-down photo remains pending and recovery yields reviewable result; privacy blocks retry', async () => {
  let job: PhotoJob = { id: 'photo', imageHash: 'hash', blob: new Blob(['synthetic']), hint: 'rice', status: 'pending', createdAt: new Date().toISOString() }, down = true;
  const ai: AIAPI = { parseCommand, run: vi.fn(async () => down ? { ok: false, task: 'food_vision', code: 'unavailable', message: 'Pending' } : { ok: true, task: 'food_vision', provider: 'gemini', model: 'configured', cached: false, result: { items: [], questions: [] } }) };
  const data = { getAccountScope:async()=> 'guest', listPhotos: async () => [job], savePhoto: async (updated: PhotoJob) => { job = updated; } };
  expect(await retryPendingPhotos(data, ai, async () => DEFAULT_SETTINGS)).toBe(0); expect(job.status).toBe('pending');
  down = false; job.retryAfter = 0;
  expect(await retryPendingPhotos(data, ai, async () => DEFAULT_SETTINGS)).toBe(1); expect(job.status).toBe('needs_review');
  job.status = 'pending'; const count = vi.mocked(ai.run).mock.calls.length;
  await retryPendingPhotos(data, ai, async () => ({ ...DEFAULT_SETTINGS, neverSendPhotos: true }));
  expect(job.status).toBe('blocked'); expect(vi.mocked(ai.run).mock.calls.length).toBe(count);
});
it('native local reads avoid cloud and closing suppresses late unknown-command responses', async () => {
  let transcript: ((event: { text: string; isFinal: boolean }) => void) | undefined;
  let resolve: ((value: Awaited<ReturnType<AIAPI['run']>>) => void) | undefined;
  const cloud = vi.fn(() => new Promise<Awaited<ReturnType<AIAPI['run']>>>(done => { resolve = done; }));
  const native: NativeSpeechPlugin = {
    getAvailability: async () => ({ speech: true, tts: true, microphone: 'granted', offlineSpeechGuaranteed: false }),
    startListening: async () => {}, stopListening: async () => {}, speak: vi.fn(async () => {}), stopSpeaking: async () => {},
    addListener: (async (event: string, callback: typeof transcript) => { if (event === 'speechResult') transcript = callback; return { remove: async () => {} }; }) as NativeSpeechPlugin['addListener'],
  };
  const callbacks = { transcript: vi.fn(), text: vi.fn(), proposal: vi.fn(), error: vi.fn() };
  const voice = createNativeVoice(native, { run: cloud, parseCommand }, callbacks, { read: async () => 'Your logged data has 400 kcal left' });
  await voice.start(); transcript?.({ text: 'How many calories are left?', isFinal: true });
  await vi.waitFor(() => expect(native.speak).toHaveBeenCalled()); expect(cloud).not.toHaveBeenCalled();
  await voice.start(); transcript?.({ text: 'Explain progressive overload', isFinal: true });
  await vi.waitFor(() => expect(cloud).toHaveBeenCalled()); await voice.close();
  resolve?.({ ok: true, task: 'coach_text', provider: 'gemini', model: 'm', cached: false, result: { text: 'Late cloud answer', proposals: [{ type: 'water', ml: 100 }] } });
  await Promise.resolve(); expect(callbacks.proposal).not.toHaveBeenCalled(); expect(callbacks.text).toHaveBeenCalledTimes(1);
});

it('forwards the configured voice model and provider chain',async()=>{
 const run=vi.fn(async()=>({ok:false,task:'voice_session',message:'Unavailable'}));
 const providerOrder=['gemini'] as const,modelOrder=[{provider:'gemini' as const,model:'configured-live'}];
 await connectLive({run,parseCommand} as unknown as AIAPI,events(),{providerOrder:[...providerOrder],modelOrder,summary:'compact'});
 expect(run).toHaveBeenCalledWith(expect.objectContaining({task:'voice_session',providerOrder:['gemini'],modelOrder,input:{summary:'compact'}}));
});
