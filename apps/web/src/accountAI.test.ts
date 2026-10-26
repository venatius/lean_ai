import { expect,it,vi } from 'vitest';
import { accountAI } from './accountAI';
import type { AIAPI,AIResponse } from '@lean/shared';
it('does not accept delayed A coaching into B or launch another A request after switch',async()=>{
 let scope='member-a';let resolve!:(response:AIResponse)=>void;
 const run=vi.fn(()=>new Promise<AIResponse>(r=>{resolve=r}));const service:AIAPI={run,parseCommand:()=>({type:'unknown'})};const scoped=accountAI(service,{getAccountScope:async()=>scope},scope);
 const pending=scoped.run({id:'request-a',task:'coach_text',input:{text:'personal A question'},neverSendPhotos:false});await Promise.resolve();expect(run).toHaveBeenCalledWith(expect.objectContaining({accountScope:'member-a'}));scope='member-b';resolve({ok:true,task:'coach_text',provider:'groq',model:'synthetic',cached:false,result:{text:'private A answer',proposals:[]}});
 const result=await pending;expect(result.ok).toBe(false);expect(JSON.stringify(result)).not.toContain('private A');
 expect((await scoped.run({id:'late-a',task:'coach_text',input:{},neverSendPhotos:false})).ok).toBe(false);expect(run).toHaveBeenCalledTimes(1);
});
