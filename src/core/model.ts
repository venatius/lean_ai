import { z } from 'zod';
export const muscles = ['Chest','Shoulders','Biceps','Triceps','Forearms','Abs','Obliques','Quads','Calves','Traps','Lats','Mid back','Lower back','Glutes','Hamstrings','Adductors'] as const;
export type Muscle = typeof muscles[number];
export const profileSchema = z.object({name:z.string().trim().min(1).max(60),age:z.number().int().min(18).max(100),sex:z.enum(['male','female']),height:z.number().min(100).max(230),weight:z.number().min(35).max(250),goal:z.enum(['cut','maintain','bulk','recomp']),activity:z.number().min(1.2).max(2),rate:z.number().min(0).max(0.75),days:z.number().int().min(1).max(6),minutes:z.number().int().min(15).max(120),limits:z.string().max(1000),bodyFat:z.number().min(3).max(65).optional()});
export type Profile = z.infer<typeof profileSchema>;
export type Equipment = {id:'home'|'gym';name:string;available:string[];maxDumbbell:number;step:number;incline:boolean};
export const equipmentDefaults: Equipment[] = [
 {id:'home',name:'Home',available:['dumbbell','pull-up bar','bench'],maxDumbbell:12,step:0.5,incline:false},
 {id:'gym',name:'Gym',available:['dumbbell','bench','pull-up bar','barbell','rack','cable','lat pulldown','seated row','chest press','pec deck','leg press','hack squat','leg extension','leg curl','calf machine','Smith machine'],maxDumbbell:50,step:2.5,incline:true}
];
export type Exercise = {id:string;name:string;pattern:string;muscles:Muscle[];equipment:string[];cue:string;load:'dumbbell'|'external'|'bodyweight';reps:[number,number]};
export type PlannedExercise = {exerciseId:string;sets:number;weight:number;reps:number;tempo:string;rest:number;superset?:string};
export type SetLog = {exerciseId:string;pattern:string;weight:number;reps:number;rpe:number;warmup:boolean;workoutId:string;equipmentId:string};
export type Food = {id:string;name:string;kcal:number;protein:number;carbs:number;fat:number;fiber:number;sugar:number;sodium:number;source:string;barcode?:string};
export type Meal = {foodId?:string;name:string;grams:number;kcal:number;protein:number;carbs:number;fat:number;fiber:number;sugar:number;sodium:number;meal:string;source:string;confidence?:string};
export type EventKind = 'profile'|'equipment'|'activeEquipment'|'set'|'meal'|'water'|'weight'|'readiness'|'workout'|'settings'|'photo'|'plan'|'cardio'|'customExercise'|'savedMeal'|'photoResult'|'photoDismissed';
export type LeanEvent = {id:string;kind:EventKind;entityId:string;payload:unknown;occurredAt:string;createdAt:string;deviceId:string;owner:string;synced:number};
export type AppSettings = {neverSendPhotos:boolean;autoSwitchDate:string;autoSwitchEnabled:boolean;restSeconds:number;voice:boolean;providerOrder:string[];paidFallback:false};
export const defaultSettings:AppSettings={neverSendPhotos:false,autoSwitchDate:'2026-10-24',autoSwitchEnabled:false,restSeconds:90,voice:false,providerOrder:['gemini','groq','openrouter','cloudflare'],paidFallback:false};
