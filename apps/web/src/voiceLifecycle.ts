/** A call may close while microphone permission is still pending. */
export function voiceLifecycle(invalidate:()=>void){
 let closed=false;const disposers:Array<()=>void|Promise<void>>=[];
 const dispose=(fn:()=>void|Promise<void>)=>Promise.resolve().then(fn).catch(()=>{});
 return {get closed(){return closed},add(fn:()=>void|Promise<void>){if(closed)void dispose(fn);else disposers.push(fn)},async close(){if(closed)return;closed=true;invalidate();await Promise.all(disposers.splice(0).map(dispose));}};
}
