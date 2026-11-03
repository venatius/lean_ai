import type {AIResponse} from '../../shared/src/index.ts';
const MAX_BODY_BYTES=4100000;
/** Bound chunked bodies before buffering or decoding them. Content-Length is only a hint. */
async function boundedBody(request:Request):Promise<string|null>{
 if(!request.body)return '';
 const reader=request.body.getReader();const decoder=new TextDecoder();const parts:string[]=[];let bytes=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>MAX_BODY_BYTES){void reader.cancel().catch(()=>{});return null;}parts.push(decoder.decode(value,{stream:true}));}parts.push(decoder.decode());return parts.join('');}
 finally{reader.releaseLock();}
}
export function createEdgeHandler(options:{ownerId:string;origins:string[];authenticate:(token:string)=>Promise<string|null>;betaMode?:boolean;betaAuthorize?:(owner:string)=>Promise<boolean>;run:(owner:string,input:unknown,signal?:AbortSignal)=>Promise<AIResponse>;nutritionSearch?:(query:string)=>Promise<unknown[]>;nutritionReserve?:(owner:string)=>Promise<boolean>}) {
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(options.ownerId))throw new Error('Valid owner allowlist required');
 return async(request:Request):Promise<Response>=>{
 const origin=request.headers.get('Origin');const allowed=!origin||options.origins.includes(origin);const headers={'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...(origin&&allowed?{'Access-Control-Allow-Origin':origin,Vary:'Origin','Access-Control-Allow-Headers':'authorization, content-type, apikey, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'}:{})};
 const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
 if(!allowed)return reply({error:'Forbidden'},403);if(request.method==='OPTIONS')return new Response(null,{status:204,headers});if(request.method!=='POST')return reply({error:'Method not allowed'},405);
 const token=request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];if(!token)return reply({error:'Unauthorized'},401);
 try {const owner=await options.authenticate(token);if(!owner||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(owner)))return reply({error:'Unauthorized'},403);if(options.betaMode?(!options.betaAuthorize||!await options.betaAuthorize(owner)):owner!==options.ownerId)return reply({error:'Unauthorized'},403);if(Number(request.headers.get('Content-Length')??0)>MAX_BODY_BYTES)return reply({error:'Invalid request'},413);const text=await boundedBody(request);if(text===null)return reply({error:'Invalid request'},413);let input;try{input=JSON.parse(text);}catch{return reply({error:'Invalid request'},422);}if(!input||typeof input!=='object'||Array.isArray(input))return reply({error:'Invalid request'},422);if(input.accountScope!==undefined&&input.accountScope!==owner)return reply({error:'Unauthorized'},403);
 if(new URL(request.url).pathname.endsWith('/nutrition')){if(!options.nutritionSearch||!options.nutritionReserve)return reply({error:'Nutrition unavailable'},503);if(typeof input.query!=='string'||input.query.trim().length<2||input.query.length>200)return reply({error:'Invalid query'},422);if(!await options.nutritionReserve(owner))return reply({error:'Nutrition quota unavailable; use cached search or manual entry'},429);return reply({foods:await options.nutritionSearch(input.query.trim())});}
 return reply(await options.run(owner,input,request.signal));
 }catch{return reply({error:'Service unavailable'},503);}
 };
}
export function supabaseAuthenticator(url:string,publishableKey:string,fetcher:typeof fetch=fetch){return async(token:string)=>{try{const response=await fetcher(`${url}/auth/v1/user`,{headers:{apikey:publishableKey,Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(5000)});if(!response.ok)return null;const user=await response.json();return typeof user.id==='string'?user.id:null;}catch{return null;}};}
