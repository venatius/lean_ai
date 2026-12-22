import { z } from 'zod';
export const CONTRACT_VERSION = 1;
export const MUSCLES = ['chest','front_delts','side_delts','rear_delts','biceps','triceps','forearms','abs','obliques','quads','calves','traps','lats','mid_back','lower_back','glutes','hamstrings','adductors'] as const;
export const PATTERNS = ['horizontal_push','horizontal_pull','vertical_push','vertical_pull','squat','hinge','lunge','knee_flexion','knee_extension','elbow_flexion','elbow_extension','shoulder_abduction','calf_raise','core','carry','cardio'] as const;
export const EQUIPMENT = ['dumbbell','pull_up_bar','bench','incline_bench','barbell','rack','smith_machine','cable','lat_pulldown','seated_row','chest_press','pec_deck','leg_press','hack_squat','leg_extension','leg_curl','calf_machine'] as const;
export const MuscleSchema=z.enum(MUSCLES); export type Muscle=z.infer<typeof MuscleSchema>;
export const PatternSchema=z.enum(PATTERNS); export type Pattern=z.infer<typeof PatternSchema>;
export const EquipmentTagSchema=z.enum(EQUIPMENT); export type EquipmentTag=z.infer<typeof EquipmentTagSchema>;
export const ProfileSchema=z.object({id:z.string().min(1),name:z.string().trim().min(1).max(60),age:z.number().int().min(18).max(100),sex:z.enum(['male','female']),heightCm:z.number().min(100).max(230),weightKg:z.number().min(35).max(250),bodyFatPercent:z.number().min(3).max(65).optional(),activityFactor:z.number().min(1.2).max(2.2),goal:z.enum(['cut','maintain','bulk','recomp']),targetRateKgPerWeek:z.number().min(0).max(.75),daysPerWeek:z.number().int().min(1).max(6),sessionMinutes:z.number().int().min(15).max(120),limitations:z.string().max(2000),createdAt:z.string().datetime()});export type Profile=z.infer<typeof ProfileSchema>;
export const EquipmentProfileSchema=z.object({id:z.enum(['HOME','GYM']),name:z.string().min(1),equipment:z.array(EquipmentTagSchema),dumbbellMinKg:z.number().min(0),dumbbellMaxKg:z.number().min(0).max(100),dumbbellStepKg:z.number().positive().max(10),benchInclines:z.boolean()}).refine(e=>e.dumbbellMinKg<=e.dumbbellMaxKg,'Minimum exceeds maximum');export type EquipmentProfile=z.infer<typeof EquipmentProfileSchema>;
export const ExerciseSchema=z.object({id:z.string().min(1),name:z.string().min(1),pattern:PatternSchema,primaryMuscles:z.array(MuscleSchema).min(1),secondaryMuscles:z.array(MuscleSchema),equipment:z.array(EquipmentTagSchema),loadType:z.enum(['per_dumbbell','total','bodyweight']),tracking:z.enum(['reps','seconds']).optional(),repMin:z.number().int().positive(),repMax:z.number().int().positive().max(100),instructions:z.array(z.string()).min(1),imageUrl:z.string().optional(),source:z.string(),unilateral:z.boolean().default(false)}).refine(e=>e.repMin<=e.repMax,'Minimum reps exceeds maximum');export type Exercise=z.infer<typeof ExerciseSchema>;
export const PlannedExerciseSchema=z.object({id:z.string(),exerciseId:z.string(),sets:z.number().int().min(1).max(10),reps:z.number().int().min(1).max(100),durationSeconds:z.number().int().min(1).max(3600).optional(),weightKg:z.number().min(0).max(500),restSeconds:z.number().int().min(0).max(3600),tempo:z.string(),notes:z.string(),supersetId:z.string().optional()});export type PlannedExercise=z.infer<typeof PlannedExerciseSchema>;
export const WorkoutPlanSchema=z.object({id:z.string(),name:z.string(),equipmentId:z.enum(['HOME','GYM']),dayIndex:z.number().int().min(0),week:z.number().int().positive(),exercises:z.array(PlannedExerciseSchema),warnings:z.array(z.string()),createdAt:z.string().datetime(),readinessAdjustment:z.object({baseSets:z.record(z.string(),z.number().int().min(1).max(10)),appliedSets:z.record(z.string(),z.number().int().min(1).max(10)),factor:z.number().min(.65).max(1.1),day:z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}).optional()});export type WorkoutPlan=z.infer<typeof WorkoutPlanSchema>;
export const SetLogSchema=z.object({id:z.string(),workoutId:z.string(),exerciseId:z.string(),pattern:PatternSchema,equipmentId:z.enum(['HOME','GYM']),weightKg:z.number().min(0).max(500),reps:z.number().int().min(1).max(100),durationSeconds:z.number().int().min(1).max(3600).optional(),rpe:z.number().min(1).max(10),warmup:z.boolean(),notes:z.string(),occurredAt:z.string().datetime()});export type SetLog=z.infer<typeof SetLogSchema>;
export const NutrientsSchema=z.object({kcal:z.number().nonnegative(),protein:z.number().nonnegative(),carbs:z.number().nonnegative(),fat:z.number().nonnegative(),fiber:z.number().nonnegative(),sugar:z.number().nonnegative(),sodiumMg:z.number().nonnegative()});export type Nutrients=z.infer<typeof NutrientsSchema>;
export const FoodProductSchema=z.object({id:z.string(),name:z.string(),barcode:z.string().optional(),per100g:NutrientsSchema,source:z.enum(['USDA','OpenFoodFacts','manual']),sourceId:z.string(),updatedAt:z.string().datetime()});export type FoodProduct=z.infer<typeof FoodProductSchema>;
export const FoodEntrySchema=z.object({id:z.string(),productId:z.string().optional(),name:z.string().min(1),grams:z.number().positive().max(5000),nutrients:NutrientsSchema,meal:z.enum(['Breakfast','Lunch','Dinner','Snack']),source:z.string(),confidence:z.enum(['weighed','estimated','manual']),fruitVegServings:z.number().nonnegative(),occurredAt:z.string().datetime(),photoId:z.string().optional()});export type FoodEntry=z.infer<typeof FoodEntrySchema>;
export const ReadinessSchema=z.object({id:z.string(),sleepHours:z.number().min(0).max(16),soreness:z.number().int().min(1).max(5),energy:z.number().int().min(1).max(5),occurredAt:z.string().datetime()});export type Readiness=z.infer<typeof ReadinessSchema>;
export const WeightEntrySchema=z.object({id:z.string(),weightKg:z.number().min(35).max(250),waistCm:z.number().min(40).max(200).optional(),occurredAt:z.string().datetime()});export type WeightEntry=z.infer<typeof WeightEntrySchema>;
export const ACTIVITY_TYPES=['run','walk','cycle','swim','padel','paddleboard','tennis','football','basketball','hike','row','other'] as const;
export const ActivityTypeSchema=z.enum(ACTIVITY_TYPES);export type ActivityType=z.infer<typeof ActivityTypeSchema>;
export const PHYSIQUE_FOCUS=['balanced','lean_athletic','v_taper','lower_body'] as const;
/** Optional choices. Absent means the user has not tuned the plan yet. */
export const TrainingPreferencesSchema=z.object({
 focus:z.enum(PHYSIQUE_FOCUS),
 activities:z.array(z.object({type:ActivityTypeSchema,perWeek:z.number().int().min(1).max(7)})).max(6),
 mobilityDays:z.number().int().min(0).max(7),mobilityMinutes:z.number().int().min(5).max(30),mobilityFocus:z.enum(['full_body','posture','hips','upper_body']),
 restingExercises:z.array(z.object({id:z.string().min(1),until:z.string().regex(/^\d{4}-\d{2}-\d{2}$/)})).max(30).default([]),
 easyUntil:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
});export type TrainingPreferences=z.infer<typeof TrainingPreferencesSchema>;
export const MealPreferencesSchema=z.object({diet:z.enum(['any','no_pork','pescatarian','vegetarian','vegan']),mealsPerDay:z.number().int().min(3).max(5),avoid:z.array(z.string().trim().min(1).max(60)).max(30)});export type MealPreferences=z.infer<typeof MealPreferencesSchema>;
export const ProviderIdSchema=z.enum(['gemini','gemini_lite','groq','openrouter','cloudflare']);export type ProviderId=z.infer<typeof ProviderIdSchema>;
export const ModelSelectionSchema=z.object({provider:ProviderIdSchema,model:z.string().min(1).max(200)}).strict();export type ModelSelection=z.infer<typeof ModelSelectionSchema>;
export const AITaskSchema=z.enum(['food_vision','coach_text','voice_session','stt','tts']);export type AITask=z.infer<typeof AITaskSchema>;
export const AIRequestSchema=z.object({id:z.string(),task:AITaskSchema,input:z.object({text:z.string().max(12000).optional(),imageBase64:z.string().max(4000000).optional(),imageHash:z.string().max(128).optional(),hint:z.string().max(1000).optional(),summary:z.string().max(5000).optional()}),accountScope:z.string().min(1).max(200).optional(),providerOrder:z.array(ProviderIdSchema).max(5).optional(),modelOrder:z.array(ModelSelectionSchema).max(12).optional(),bypassCache:z.boolean().optional(),neverSendPhotos:z.boolean().default(false)});export type AIRequest=z.infer<typeof AIRequestSchema>;
export const VisionResultSchema=z.object({items:z.array(z.object({name:z.string().min(1).max(120),estimatedGrams:z.number().positive().max(5000),cookingMethod:z.string().max(120),confidence:z.number().min(0).max(1)})).max(30),questions:z.array(z.string().max(250)).max(5)});export type VisionResult=z.infer<typeof VisionResultSchema>;
export const VoiceToolSchema=z.discriminatedUnion('type',[
 z.object({type:z.literal('read'),subject:z.enum(['macros','plan','recovery','streak','week','meals'])}),
 z.object({type:z.literal('log_activity'),activity:ActivityTypeSchema,minutes:z.number().positive().max(1440),distanceKm:z.number().positive().max(500).optional()}),
 z.object({type:z.literal('log_set'),reps:z.number().int().min(1).max(100),durationSeconds:z.number().int().min(1).max(3600).optional(),weightKg:z.number().min(0).max(500)}),
 z.object({type:z.literal('log_food'),name:z.string().min(1),grams:z.number().positive().max(5000)}),
 z.object({type:z.literal('water'),ml:z.number().positive().max(5000)}),
 z.object({type:z.literal('timer'),seconds:z.number().int().min(1).max(3600)}),
 z.object({type:z.literal('stop_timer')}),z.object({type:z.literal('switch_equipment'),equipmentId:z.enum(['HOME','GYM'])}),
 z.object({type:z.literal('swap_exercise'),exerciseId:z.string().optional()}),
 z.object({type:z.literal('update_plan'),planId:z.string().min(1),reason:z.string().min(1).max(1000),exercises:z.array(PlannedExerciseSchema).min(1).max(30)}),z.object({type:z.literal('unknown')})]);export type VoiceTool=z.infer<typeof VoiceToolSchema>;
export const CoachResultSchema=z.object({text:z.string().min(1).max(12000),proposals:z.array(VoiceToolSchema).max(10)});export type CoachResult=z.infer<typeof CoachResultSchema>;
export const AIResponseSchema=z.discriminatedUnion('ok',[
 z.object({ok:z.literal(true),task:AITaskSchema,provider:ProviderIdSchema,model:z.string(),cached:z.boolean(),result:z.union([VisionResultSchema,CoachResultSchema,z.object({text:z.string()}),z.object({token:z.string(),expiresAt:z.string(),model:z.string()})])}),
 z.object({ok:z.literal(false),task:AITaskSchema,code:z.enum(['unconfigured','unavailable','privacy','invalid','unauthorized']),message:z.string(),retryAfterMs:z.number().nonnegative().optional()})]);export type AIResponse=z.infer<typeof AIResponseSchema>;
export const SettingsSchema=z.object({id:z.literal('settings'),activeEquipment:z.enum(['HOME','GYM']),autoSwitchEnabled:z.boolean(),autoSwitchDate:z.string(),neverSendPhotos:z.boolean(),voiceEnabled:z.boolean(),restSeconds:z.number().int().min(10).max(600),providerOrder:z.record(AITaskSchema,z.array(ProviderIdSchema)),modelOrder:z.record(AITaskSchema,z.array(ModelSelectionSchema).max(12)).optional(),strengthGoals:z.record(z.string().min(1).max(200),z.number().positive().max(10)).optional(),calorieAdjustmentKcal:z.number().int().min(-1000).max(1000).optional(),calorieAdjustmentWeek:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),trainingPreferences:TrainingPreferencesSchema.optional(),mealPreferences:MealPreferencesSchema.optional(),paidFallbackEnabled:z.literal(false)});export type Settings=z.infer<typeof SettingsSchema>;
export const DEFAULT_SETTINGS:Settings={id:'settings',activeEquipment:'HOME',autoSwitchEnabled:false,autoSwitchDate:'2026-10-24',neverSendPhotos:false,voiceEnabled:false,restSeconds:90,paidFallbackEnabled:false,providerOrder:{food_vision:['gemini','gemini_lite','openrouter','cloudflare'],coach_text:['gemini','gemini_lite','groq','openrouter','cloudflare'],voice_session:['gemini'],stt:[],tts:[]}};
export const RECORD_KINDS=['profile','equipment','plan','set','food','weight','water','readiness','settings','workout','cardio','exercise','saved_meal','photo','correction','chat','product'] as const;
export const RecordSchema=z.object({id:z.string().uuid(),entityId:z.string().min(1),kind:z.enum(RECORD_KINDS),ownerId:z.string().min(1),deviceId:z.string().min(1),createdAt:z.string().datetime(),baseId:z.string().uuid().nullable(),payload:z.unknown(),deleted:z.boolean(),synced:z.boolean()});export type LeanRecord=z.infer<typeof RecordSchema>;
export type RecordKind=LeanRecord['kind'];
export type Conflict={entityId:string;kind:RecordKind;recordIds:string[];winnerId:string};
export type SyncStatus={state:'local'|'offline'|'syncing'|'synced'|'error'|'signed_out';pending:number;message:string};
export type PhotoJob={id:string;imageHash:string;blob:Blob;hint:string;status:'pending'|'analyzed'|'needs_review'|'blocked';createdAt:string;result?:VisionResult;model?:string;retryAfter?:number};
export type NutritionTargets={bmr:number;tdee:number;kcal:number;protein:number;carbs:number;fat:number};
export type Progression={weightKg:number;reps:number;durationSeconds?:number;tempo:string;note:string};
export type MuscleState={muscle:Muscle;weeklySets:number;recoveryPercent:number;hoursRemaining:number;state:'fresh'|'recovering'|'fatigued'};
export interface DataAPI{
 list<T>(kind:RecordKind):Promise<T[]>;
 save<T>(kind:RecordKind,entityId:string,payload:T,expectedScope?:string):Promise<void>;
 remove(kind:RecordKind,entityId:string,expectedScope?:string):Promise<void>;
 subscribe(listener:()=>void):()=>void;
 sync():Promise<SyncStatus>;
 getStatus():SyncStatus;
 getConflicts():Promise<Conflict[]>;
 exportData(format:'json'|'csv'):Promise<string>;
 signIn(email:string):Promise<void>;
 handleAuthCallback(url:string):Promise<void>;
 signOut():Promise<void>;
 getUser():Promise<{id:string;email?:string}|null>;
 getAccountScope():Promise<string>;
 getAccessToken(expectedScope?:string):Promise<string|null>;
 getGuestMergeStatus():Promise<{eligible:boolean;records:number;photos:number;products:number}>;
 mergeGuestData():Promise<void>;
 useOfflineAccount():Promise<void>;
 close():Promise<void>;
 savePhoto(job:PhotoJob,expectedScope?:string):Promise<void>;
 listPhotos(expectedScope?:string):Promise<PhotoJob[]>;
 saveProduct(product:FoodProduct):Promise<void>;
 listProducts():Promise<FoodProduct[]>;
}
export interface WorkoutAPI{
 exercises:Exercise[];defaultEquipment:EquipmentProfile[];
 calculateTargets(profile:Profile):NutritionTargets;
 generatePlan(profile:Profile,equipment:EquipmentProfile,options?:{dayIndex?:number;week?:number;readiness?:Readiness;history?:SetLog[];focus?:TrainingPreferences['focus'];avoid?:string[];easy?:boolean}):WorkoutPlan;
 isFeasible(exercise:Exercise,equipment:EquipmentProfile):boolean;
 alternatives(exerciseId:string,equipment:EquipmentProfile,custom?:Exercise[]):Exercise[];
 suggestProgression(exercise:Exercise,logs:SetLog[],equipment:EquipmentProfile):Progression;
 estimated1RM(weightKg:number,reps:number):number;
 readinessFactor(readiness:Readiness):number;
 weeklyAdjustment(profile:Profile,weights:WeightEntry[]):{changeKcal:number;reason:string}|null;
}
export interface AvatarAPI{muscleStates(logs:SetLog[],exercises:Exercise[],now?:Date):MuscleState[];recoveryPercent(sets:number,intensity:number,hours:number):number;}
export interface FoodAPI{
 starterFoods:FoodProduct[];
 search(query:string,cached?:FoodProduct[]):FoodProduct[];
 portion(product:FoodProduct,grams:number,meal:FoodEntry['meal'],occurredAt?:string):FoodEntry;
 totals(entries:FoodEntry[]):Nutrients;
 lookupBarcode(barcode:string,cached:FoodProduct[],fetcher?:typeof fetch):Promise<FoodProduct|null>;
 searchRemote(query:string,fetcher?:typeof fetch):Promise<FoodProduct[]>;
 preparePhoto(file:Blob):Promise<{blob:Blob;hash:string}>;
 matchVision(result:VisionResult,products:FoodProduct[],corrections?:Record<string,number>):{item:VisionResult['items'][number];product:FoodProduct|null;grams:number}[];
 correctionFactor(estimatedGrams:number,actualGrams:number,previous?:number):number;
}
export interface AIAPI{run(request:AIRequest):Promise<AIResponse>;parseCommand(text:string):VoiceTool;}
// Private-beta contracts only; server membership is never inferred from these client values.
export const BetaMemberSchema=z.object({userId:z.string().uuid(),status:z.enum(['active','disabled']),createdAt:z.string().datetime()}).strict();
export type BetaMember=z.infer<typeof BetaMemberSchema>;
export const BetaAccessSchema=z.object({active:z.boolean(),maxActiveMembers:z.literal(10)}).strict();
export type BetaAccess=z.infer<typeof BetaAccessSchema>;
export const PersonalCoachContextSchema=z.object({
 version:z.literal(1),generatedAt:z.string().datetime(),
 profile:ProfileSchema.omit({id:true,name:true,createdAt:true}).nullable(),
 targets:z.object({bmr:z.number(),tdee:z.number(),kcal:z.number(),protein:z.number(),carbs:z.number(),fat:z.number()}).nullable(),
 currentPlan:z.string().max(1000).nullable(),equipment:z.string().max(600),limitations:z.string().max(2000),preferences:z.string().max(600),
 recentSets:z.array(z.string().max(250)).max(12),recentFood:z.array(z.string().max(250)).max(7),recentWeights:z.array(z.string().max(100)).max(14),recentReadiness:z.array(z.string().max(150)).max(7),
 recentActivities:z.array(z.string().max(160)).max(8).optional(),weekPlan:z.string().max(700).optional(),
 recovery:z.string().max(600),recentChat:z.array(z.object({role:z.enum(['user','assistant']),text:z.string().max(500)}).strict()).max(6),
 coverage:z.string().max(500),unknowns:z.array(z.string().max(120)).max(10)
}).strict();
export type PersonalCoachContext=z.infer<typeof PersonalCoachContextSchema>;
// Additive capability while older adapters migrate; absence must never imply access.
export interface BetaDataAPI extends DataAPI{
 getBetaAccess():Promise<BetaAccess>;
 signInWithGoogle():Promise<{url:string}>;
}
export const NAVIGATION=[{id:'home',label:'Home'},{id:'workout',label:'Workout'},{id:'food',label:'Food'},{id:'body',label:'Body'},{id:'coach',label:'Coach'}] as const;
