import {validateResponse} from './validation';
export {validateResponse} from './validation';
import {parseCommand} from './commands';
export {parseCommand} from './commands';
import { AIRequestSchema, type AIAPI } from '@lean/shared';
export function createAI(options:{url?:string;getToken?:(expectedScope?:string)=>Promise<string|null>;fetcher?:typeof fetch}={}):AIAPI {
 return {parseCommand,async run(raw) { const parsed=AIRequestSchema.safeParse(raw); if(!parsed.success)return {ok:false,task:raw.task,code:'invalid',message:'Invalid request'};const request=parsed.data;
 if(request.input.imageBase64&&request.task!=='food_vision')return {ok:false,task:request.task,code:'invalid',message:'Images are only accepted for food analysis'};
 if(request.task==='food_vision'&&request.neverSendPhotos)return {ok:false,task:request.task,code:'privacy',message:'Photo queued locally; sending is disabled'};
 if(!options.url)return {ok:false,task:request.task,code:'unconfigured',message:'Cloud AI is not configured'};
 try {const token=await options.getToken?.(request.accountScope);if(!token)return {ok:false,task:request.task,code:'unauthorized',message:'Sign in to use cloud AI'};
 const response=await (options.fetcher??fetch)(options.url,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify(request),signal:AbortSignal.timeout(65000),redirect:'error'}); if(!response.ok)return {ok:false,task:request.task,code:response.status===401||response.status===403?'unauthorized':'unavailable',message:'Cloud AI is unavailable'}; return validateResponse(request,await response.json());
 } catch{return {ok:false,task:request.task,code:'unavailable',message:'Cloud AI is unavailable; local logging remains available'};}
 }};
}
export {connectLive,capturePCM,createPCMPlayer} from './voice';
export {retryPendingPhotos} from './queue';
export {createNativeVoice,type NativeSpeechPlugin,type NativeVoiceEvents} from './native';
