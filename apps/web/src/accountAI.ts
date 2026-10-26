import type { AIAPI,DataAPI } from '@lean/shared';
import { privateCoachText } from './personalCoach';
/** Bind both request and eventual result to the account that opened this screen. */
export function accountAI(ai:AIAPI,data:Pick<DataAPI,'getAccountScope'>,scope:string,name=''):AIAPI {
 return {parseCommand:ai.parseCommand,run:async request=>{
  const denied=()=>({ok:false as const,task:request.task,code:'unauthorized' as const,message:'Account changed. Reopen this screen.'});
  if(await data.getAccountScope()!==scope)return denied();
  const response=await ai.run({...request,input:{...request.input,...(request.input.text?{text:privateCoachText(request.input.text,name)}:{})},accountScope:scope});
  return await data.getAccountScope()===scope?response:denied();
 }};
}
