import { retryPendingPhotos } from '@lean/ai';
import { DEFAULT_SETTINGS, type AIAPI, type DataAPI, type Settings } from '@lean/shared';
/** A queue run belongs to one selected account; stop on transitions rather than copy photos. */
export async function retryOwnedPhotos(data:DataAPI,ai:AIAPI,onAnalyzed:()=>void){
 const identity=()=>data.getAccountScope();
 const owner=await identity();const check=async()=>{if(await identity()!==owner)throw Error('Photo retry paused because the selected account changed.');};
 const scoped={getAccountScope:identity,listPhotos:async()=>{await check();return data.listPhotos(owner)},savePhoto:async(job:Parameters<DataAPI['savePhoto']>[0])=>{await check();return data.savePhoto(job,owner)}};
 const scopedAI:AIAPI={parseCommand:ai.parseCommand,run:async request=>{await check();return ai.run(request)}};
 return retryPendingPhotos(scoped,scopedAI,async()=>{await check();return (await data.list<Settings>('settings'))[0]??structuredClone(DEFAULT_SETTINGS)},onAnalyzed);
}
