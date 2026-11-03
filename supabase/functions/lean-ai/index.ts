import {ProviderConfigSchema,configuredProvider} from '../../../packages/ai/edge/providers.ts';
import {createRouter} from '../../../packages/ai/edge/router.ts';
import {createSupabaseState,createBetaAuthorizer} from '../../../packages/ai/edge/state.ts';
import {createEdgeHandler,supabaseAuthenticator} from '../../../packages/ai/edge/handler.ts';
import {createNutritionQuota} from '../../../packages/ai/edge/nutrition-quota.ts';
import {createUSDASearch} from '../../../packages/food/edge/usda.ts';

// Configuration and permanent credentials exist only in Edge Function secrets.
const Config=ProviderConfigSchema.array().max(12);
const keyNames={gemini:'GEMINI_API_KEY',gemini_lite:'GEMINI_API_KEY',groq:'GROQ_API_KEY',openrouter:'OPENROUTER_API_KEY',cloudflare:'CLOUDFLARE_API_TOKEN'};
let handler:(request:Request)=>Promise<Response>;
try {
 const url=Deno.env.get('SUPABASE_URL')??'';
 const serviceKey=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')??'{}').default??Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'';
 const publicKey=JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')??'{}').default??Deno.env.get('SUPABASE_ANON_KEY')??'';
 const ownerId=Deno.env.get('LEAN_OWNER_ID')??'';
 const betaSetting=Deno.env.get('LEAN_BETA_ENABLED')??'false';
 if(!['true','false'].includes(betaSetting))throw new Error('Invalid beta mode');
 const betaMode=betaSetting==='true';
 if(!url||!serviceKey||!publicKey)throw new Error('Missing server configuration');
 const config=Config.parse(JSON.parse(Deno.env.get('LEAN_AI_CONFIG_JSON')??'[]'));
 if(new Set(config.map(p=>`${p.id}:${p.model}`)).size!==config.length)throw new Error('Duplicate model configuration');
 if(betaMode&&new Set(config.map(p=>`${p.id==='gemini_lite'?'gemini':p.id}:${p.model}`)).size!==config.length)throw new Error('Duplicate upstream model alias');
 const providers=config.flatMap(p=>{const key=Deno.env.get(keyNames[p.id]);return key?[configuredProvider({...p,key},fetch,(status,details)=>console.info('Lean AI upstream',JSON.stringify({provider:p.id,model:p.model,status,...details})))]:[];});
 const usdaKey=Deno.env.get('USDA_API_KEY');
 const usdaCap=Number(Deno.env.get('LEAN_USDA_HOURLY_CAP')??'0');
 const nutritionReady=!!usdaKey&&Number.isInteger(usdaCap)&&usdaCap>0&&usdaCap<=1000000;
 handler=createEdgeHandler({ownerId,betaMode,...(betaMode?{betaAuthorize:createBetaAuthorizer(url,serviceKey)}:{}),origins:['https://localhost','https://lean-personal-app.pages.dev','http://localhost:5173','http://127.0.0.1:5173','http://localhost:4173','http://127.0.0.1:4173'],authenticate:supabaseAuthenticator(url,publicKey),run:createRouter({providers,store:createSupabaseState(url,serviceKey,fetch,{betaMode})}),...(nutritionReady?{nutritionSearch:createUSDASearch(usdaKey!,fetch,(code,status,count)=>console.info('Lean nutrition upstream',JSON.stringify({code,status,count}))),nutritionReserve:createNutritionQuota(url,serviceKey,usdaCap)}:{})});
} catch {
 handler=async()=>new Response(JSON.stringify({error:'Service configuration pending'}),{status:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
}
Deno.serve(handler);
