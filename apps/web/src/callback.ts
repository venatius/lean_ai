/** Deduplicate native launch/event delivery without persisting callback URLs. */
export function callbackReceiver(handle:(url:string)=>Promise<void>,onError:()=>void){
 const seen=new Set<string>();
 return async(url:string)=>{
  if(url.length>8192){onError();return;}
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(url));
  const receipt=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
  if(seen.has(receipt))return;seen.add(receipt);
  if(seen.size>32)seen.delete(seen.values().next().value!);
  try{await handle(url);}catch{onError();}
 };
}

/** Recognize callback failures too, so provider error text never remains in the address bar. */
export function hasAuthResponse(value:string):boolean {
 try {const url=new URL(value);return ['code','error','error_code','error_description','access_token','refresh_token'].some(key=>url.searchParams.has(key))||/(?:^#|&)(?:error|error_code|error_description|access_token|refresh_token)=/.test(url.hash)}catch{return false}
}
