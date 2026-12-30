import type { BetaDataAPI, DataAPI, WorkoutAPI, FoodAPI, AIAPI, Profile, EquipmentProfile, Settings, WorkoutPlan, SetLog, FoodEntry, WeightEntry, Readiness, Exercise, FoodProduct, PhotoJob, RecordKind, ActivityType } from '@lean/shared';
import { DEFAULT_SETTINGS } from '@lean/shared';
export type Services = { data:BetaDataAPI; workout:WorkoutAPI; food:FoodAPI; ai:AIAPI };
export type Water = {id:string;ml:number;occurredAt:string};
export type Session = {id:string;name:string;planId:string;startedAt:string;endedAt?:string;restEndsAt?:number;/** Finished with under half of the planned sets, so the week and the split stay open. */partial?:boolean};
export type Cardio = {id:string;name:string;minutes:number;distanceKm?:number;occurredAt:string;type?:ActivityType|'mobility';effort?:number;routineId?:string};
export type SavedMeal = {id:string;name:string;entries:FoodEntry[]};
export type Chat = {id:string;role:'user'|'assistant';text:string;occurredAt:string};
export type Correction = {id:string;productId:string;factor:number};
export type Snapshot = {profiles:Profile[];equipment:EquipmentProfile[];settings:Settings;plans:WorkoutPlan[];sets:SetLog[];foods:FoodEntry[];weights:WeightEntry[];readiness:Readiness[];exercises:Exercise[];water:Water[];sessions:Session[];cardio:Cardio[];savedMeals:SavedMeal[];chats:Chat[];corrections:Correction[];products:FoodProduct[];photos:PhotoJob[]};
export const emptySnapshot:Snapshot={profiles:[],equipment:[],settings:structuredClone(DEFAULT_SETTINGS),plans:[],sets:[],foods:[],weights:[],readiness:[],exercises:[],water:[],sessions:[],cardio:[],savedMeals:[],chats:[],corrections:[],products:[],photos:[]};
export function currentSettings(settings:Settings):Settings{
 // F's explicit AI-settings form always writes modelOrder, even an empty list.
 // Upgrade only the former untouched default, never an explicit selection.
 const old=['gemini','groq','openrouter','cloudflare'];
 if(settings.modelOrder===undefined&&JSON.stringify(settings.providerOrder.coach_text)===JSON.stringify(old))return {...settings,providerOrder:{...settings.providerOrder,coach_text:[...(DEFAULT_SETTINGS.providerOrder.coach_text??[])]}};
 return settings;
}
export async function readSnapshot(data:DataAPI):Promise<Snapshot>{
 const scope=await data.getAccountScope();
 const kinds:RecordKind[]=['profile','equipment','settings','plan','set','food','weight','readiness','exercise','water','workout','cardio','saved_meal','chat','correction'];
 const results=await Promise.all(kinds.map(kind=>data.list(kind)));
 if(await data.getAccountScope()!==scope)throw Error('Account changed while loading. Retry.');
 const [products,photos]=await Promise.all([data.listProducts(),data.listPhotos(scope)]);
 if(await data.getAccountScope()!==scope)throw Error('Account changed while loading. Retry.');
 const [profiles,equipment,settings,plans,sets,foods,weights,readiness,exercises,water,sessions,cardio,savedMeals,chats,corrections]=results;
 return {profiles,equipment,settings:settings[0]?currentSettings(settings[0] as Settings):structuredClone(DEFAULT_SETTINGS),plans,sets,foods,weights,readiness,exercises,water,sessions,cardio,savedMeals,chats,corrections,products,photos} as Snapshot;
}
/** Reads one kind again after a save, and leaves every other list as it was. */
export async function readKind(data:DataAPI,kind:RecordKind):Promise<(snapshot:Snapshot)=>Snapshot>{
 const rows=await data.list(kind),key=listOf[kind];
 if(kind==='settings')return s=>({...s,settings:rows[0]?currentSettings(rows[0] as Settings):structuredClone(DEFAULT_SETTINGS)});
 return s=>key?{...s,[key]:rows}:s;
}
const listOf:Partial<Record<RecordKind,keyof Snapshot>>={profile:'profiles',equipment:'equipment',plan:'plans',set:'sets',food:'foods',weight:'weights',readiness:'readiness',exercise:'exercises',water:'water',workout:'sessions',cardio:'cardio',saved_meal:'savedMeals',chat:'chats',correction:'corrections',product:'products'};
export const uid=()=>crypto.randomUUID();
export const now=()=>new Date().toISOString();
export function dayKey(date:string|Date=new Date()):string{const d=new Date(date);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
export const today=(date:string)=>dayKey(date)===dayKey();
export const label=(s:string)=>s.replaceAll('_',' ').replace(/\b\w/g,c=>c.toUpperCase());
export const rounded=(n:number)=>Math.round(n*10)/10;
export function localDateTime(iso=now()){const d=new Date(iso);return `${dayKey(d)}T${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;}
export function dateFromInput(value:string){const d=new Date(value);if(!Number.isFinite(d.getTime()))throw Error('Choose a valid date and time.');if(d.getTime()>Date.now()+60000)throw Error('Logs cannot be in the future.');return d.toISOString();}
export function progress(sets:SetLog[],foods:FoodEntry[],weights:WeightEntry[],at=new Date(),movement:{occurredAt:string}[]=[]){
 const work=sets.filter(s=>!s.warmup&&new Date(s.occurredAt)<=at);const dates=new Set([...work,...foods,...weights,...movement].filter(x=>new Date(x.occurredAt)<=at).map(x=>dayKey(x.occurredAt)));
 let streak=0;const cursor=new Date(at);if(!dates.has(dayKey(cursor)))cursor.setDate(cursor.getDate()-1);while(dates.has(dayKey(cursor))){streak++;cursor.setDate(cursor.getDate()-1);}
 const xp=work.length*10+foods.length*5+weights.length*5+movement.length*15;return {xp,level:1+Math.floor(xp/250),streak,days:dates.size,workSets:work.length};
}
export const mealForHour=(hour=new Date().getHours()):FoodEntry['meal']=>hour>=4&&hour<11?'Breakfast':hour>=11&&hour<16?'Lunch':hour>=18&&hour<23?'Dinner':'Snack';
/** One date style everywhere: "Tue 29 Dec", with the year once it is not this one. Takes a day or a full timestamp. */
export function shortDate(value:string,at=new Date()){const d=new Date(value.length===10?`${value}T12:00`:value);return d.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short',...(d.getFullYear()===at.getFullYear()?{}:{year:'numeric'})})}
