import {expect,it,vi} from 'vitest';
import {createEdgeHandler} from './handler';
const owner='00000000-0000-4000-8000-000000000001';
function setup(){const run=vi.fn(async()=>({ok:false as const,task:'coach_text' as const,code:'unavailable' as const,message:'synthetic'}));return {run,handler:createEdgeHandler({ownerId:owner,origins:[],authenticate:async()=>owner,run})};}
it('bounds chunked UTF-8 bytes and cancels input before parsing or invoking AI',async()=>{
 const {handler,run}=setup();let chunks=0;const cancel=vi.fn();
 const body=new ReadableStream<Uint8Array>({pull(controller){chunks++;controller.enqueue(new TextEncoder().encode('é'.repeat(600000)));},cancel});
 const request=new Request('https://edge.invalid',{method:'POST',headers:{Authorization:'Bearer synthetic'},body,duplex:'half'} as RequestInit);
 expect((await handler(request)).status).toBe(413);expect(cancel).toHaveBeenCalledOnce();expect(chunks).toBeLessThanOrEqual(5);expect(run).not.toHaveBeenCalled();
});
it('returns validation failure for malformed JSON and preserves split UTF-8 input',async()=>{
 const {handler,run}=setup();const request=(body:BodyInit)=>new Request('https://edge.invalid',{method:'POST',headers:{Authorization:'Bearer synthetic'},body,duplex:'half'} as RequestInit);
 expect((await handler(request('{'))).status).toBe(422);expect(run).not.toHaveBeenCalled();
 const bytes=new TextEncoder().encode(JSON.stringify({text:'café'}));const split=bytes.indexOf(0xc3)+1;
 const body=new ReadableStream<Uint8Array>({start(controller){controller.enqueue(bytes.slice(0,split));controller.enqueue(bytes.slice(split));controller.close();}});
 expect((await handler(request(body))).status).toBe(200);expect(run).toHaveBeenCalledWith(owner,{text:'café'},expect.any(AbortSignal));
});
it('rejects malformed authenticated identities before beta authorization',async()=>{
 const betaAuthorize=vi.fn(async()=>true);const {run}=setup();
 const handler=createEdgeHandler({ownerId:owner,origins:[],authenticate:async()=>'-'.repeat(36),betaMode:true,betaAuthorize,run});
 expect((await handler(new Request('https://edge.invalid',{method:'POST',headers:{Authorization:'Bearer synthetic'},body:'{}'}))).status).toBe(403);
 expect(betaAuthorize).not.toHaveBeenCalled();expect(run).not.toHaveBeenCalled();
});
