import {z} from 'zod';
import {ProviderIdSchema} from '../../../packages/shared/src/index.ts';
import {configuredProvider} from '../../../packages/ai/edge/providers.ts';
import {createRouter} from '../../../packages/ai/edge/router.ts';
import {createSupabaseState} from '../../../packages/ai/edge/state.ts';
import {createEdgeHandler,supabaseAuthenticator} from '../../../packages/ai/edge/handler.ts';
import {createNutritionQuota} from '../../../packages/ai/edge/nutrition-quota.ts';
import {createUSDASearch} from '../../../packages/food/edge/usda.ts';

// Configuration and permanent credentials exist only in Edge Function secrets.
const cap=z.number().int().positive().max(10000000);
const Limit=z.object({key:z.string().min(1).max(200),requestsPerMinute:cap.optional(),tokensPerMinute:cap.optional(),requestsPerHour:cap.optional(),requestsPerDay:cap.optional(),tokensPerDay:cap.optional()}).strict().refine(value=>Object.keys(value).length>1,'At least one quota cap is required');
const Config=z.array(z.object({id:ProviderIdSchema,model:z.string().min(1).max(200),dailyCap:z.number().int().positive().max(1000000),quotaLimits:z.array(Limit).min(1).max(20),maxOutputTokens:z.number().int().min(128).max(8192).optional(),accountId:z.string().optional(),liveModel:z.string().optional()}).strict()).max(12);
const keyNames={gemini:'GEMINI_API_KEY',gemini_lite:'GEMINI_API_KEY',groq:'GROQ_API_KEY',openrouter:'OPENROUTER_API_KEY',cloudflare:'CLOUDFLARE_API_TOKEN'};
let handler:(request:Request)=>Promise<Response>;
try {
 const url=Deno.env.get('SUPABASE_URL')??'';
 const serviceKey=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')??'{}').default??Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')??'';
 const publicKey=JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')??'{}').default??Deno.env.get('SUPABASE_ANON_KEY')??'';
 const ownerId=Deno.env.get('LEAN_OWNER_ID')??'';
 if(!url||!serviceKey||!publicKey)throw new Error('Missing server configuration');
 const config=Config.parse(JSON.parse(Deno.env.get('LEAN_AI_CONFIG_JSON')??'[]'));
 if(new Set(config.map(p=>`${p.id}:${p.model}`)).size!==config.length)throw new Error('Duplicate model configuration');
 const providers=config.flatMap(p=>{const key=Deno.env.get(keyNames[p.id]);return key?[configuredProvider({...p,key},fetch,(status,details)=>console.info('Lean AI upstream',JSON.stringify({provider:p.id,model:p.model,status,...details})))]:[];});
 const usdaKey=Deno.env.get('USDA_API_KEY');
 const usdaCap=Number(Deno.env.get('LEAN_USDA_HOURLY_CAP')??'0');
 const nutritionReady=!!usdaKey&&Number.isInteger(usdaCap)&&usdaCap>0&&usdaCap<=1000000;
 handler=createEdgeHandler({ownerId,origins:['https://localhost','https://lean-personal-app.pages.dev','http://localhost:5173','http://127.0.0.1:5173','http://localhost:4173','http://127.0.0.1:4173'],authenticate:supabaseAuthenticator(url,publicKey),run:createRouter({providers,store:createSupabaseState(url,serviceKey)}),...(nutritionReady?{nutritionSearch:createUSDASearch(usdaKey!,fetch,(code,status,count)=>console.info('Lean nutrition upstream',JSON.stringify({code,status,count}))),nutritionReserve:createNutritionQuota(url,serviceKey,usdaCap)}:{})});
} catch {
 handler=async()=>new Response(JSON.stringify({error:'Service configuration pending'}),{status:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
}
Deno.serve(handler);
