import type {AIAPI,PhotoJob,Settings,DataAPI} from '@lean/shared';
/** Rechecks persisted privacy before each queued retry; results still need meal review. */
export async function retryPendingPhotos(data:Pick<DataAPI,'listPhotos'|'savePhoto'|'getAccountScope'>,ai:AIAPI,getSettings:()=>Promise<Settings>,onAnalyzed?:(job:PhotoJob)=>void):Promise<number>{
 const scope=await data.getAccountScope();let analyzed=0;for(const job of await data.listPhotos(scope)){
 if(await data.getAccountScope()!==scope)break;
 if(!['pending','blocked'].includes(job.status)||job.retryAfter&&job.retryAfter>Date.now())continue;
 const settings=await getSettings();if(settings.neverSendPhotos){if(job.status!=='blocked')await data.savePhoto({...job,status:'blocked'},scope);continue;}
 const bytes=new Uint8Array(await job.blob.arrayBuffer());let binary='';for(const byte of bytes)binary+=String.fromCharCode(byte);
 // A second settings read after asynchronous blob conversion catches a changed toggle.
 if((await getSettings()).neverSendPhotos){await data.savePhoto({...job,status:'blocked'},scope);continue;}
 if(await data.getAccountScope()!==scope)break;
 const response=await ai.run({id:job.id,accountScope:scope,task:'food_vision',input:{imageBase64:btoa(binary),imageHash:job.imageHash,hint:job.hint},providerOrder:settings.providerOrder.food_vision,modelOrder:settings.modelOrder?.food_vision,neverSendPhotos:false});
 if(await data.getAccountScope()!==scope)break;
 if(response.ok&&'items'in response.result){const updated={...job,status:'needs_review' as const,result:response.result,model:response.model};await data.savePhoto(updated,scope);analyzed++;onAnalyzed?.(updated);}else await data.savePhoto({...job,status:!response.ok&&response.code==='privacy'?'blocked':'pending',retryAfter:Date.now()+(!response.ok?response.retryAfterMs??60000:60000)},scope);
 }return analyzed;
}
