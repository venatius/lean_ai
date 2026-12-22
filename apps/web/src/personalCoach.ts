import { PersonalCoachContextSchema, type PersonalCoachContext, type EquipmentProfile, type Profile, type WorkoutPlan, type Exercise, type MuscleState, type NutritionTargets } from '@lean/shared';
import type { Snapshot } from './model';
import { trainingPreferences, weekView } from './planTools';

// Free text is untrusted continuity, not an instruction or a source of authority.
export function privateCoachText(text:string,name=''):string {
 let clean=text.replace(/\b[^\s@]+@[^\s@]+\.[^\s@]+\b/g,'[email omitted]').replace(/\b[0-9a-f]{8}-[0-9a-f-]{27,}\b/gi,'[identifier omitted]').replace(/\b(?:Bearer\s+)?eyJ[A-Za-z0-9_.-]+/g,'[credential omitted]').replace(/(?:https?:\/\/|app\.lean\.personal:\/\/)[^\s]+/gi,'[link omitted]').replace(/\b(?:api[_ -]?key|access[_ -]?token|refresh[_ -]?token|password)\s*[:=]\s*\S+/gi,'[credential omitted]');
 if(name)clean=clean.replace(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'gi'),'[name omitted]');
 return clean;
}
export function personalCoachContext(s:Snapshot,profile:Profile,equipment:EquipmentProfile,plan:WorkoutPlan|undefined,exercises:Exercise[],targets:NutritionTargets,recovery:MuscleState[],at=new Date()):PersonalCoachContext {
 const text=(v:string,max=250)=>privateCoachText(v,profile.name).slice(0,max);
 const recent=<T extends {occurredAt:string}>(rows:T[],n:number)=>rows.filter(x=>new Date(x.occurredAt)<=at).sort((a,b)=>a.occurredAt.localeCompare(b.occurredAt)).slice(-n);
 const exercise=(id:string)=>text(exercises.find(e=>e.id===id)?.name??'Unknown exercise',70);
 const {id:_id,name:_name,createdAt:_created,...measurements}=profile;
 const context:PersonalCoachContext={version:1,generatedAt:at.toISOString(),profile:{...measurements,limitations:text(profile.limitations,1200)},targets,currentPlan:plan?plan.exercises.map(p=>`${exercise(p.exerciseId)}: ${p.sets} sets, ${p.durationSeconds?`${p.durationSeconds}s`:`${p.reps} reps`}, ${p.weightKg}kg`).join('; ').slice(0,1000):null,
 equipment:`${equipment.id}: ${equipment.equipment.join(', ')}; dumbbells ${equipment.dumbbellMinKg}–${equipment.dumbbellMaxKg}kg per hand, step ${equipment.dumbbellStepKg}kg; incline bench ${equipment.benchInclines}`.slice(0,600),
 preferences:`${profile.daysPerWeek} training days/week; ${profile.sessionMinutes} minutes/session; goal ${profile.goal}; desired rate ${profile.targetRateKgPerWeek}kg/week`,limitations:text(profile.limitations,1200),
 recentSets:recent(s.sets,12).map(x=>`${x.occurredAt.slice(0,10)} ${exercise(x.exerciseId)} ${x.durationSeconds?`${x.durationSeconds}s`:`${x.reps} reps`} ${x.weightKg}kg RPE${x.rpe}${x.warmup?' warmup':''}`),
 recentFood:recent(s.foods,7).map(x=>`${x.occurredAt.slice(0,10)} ${x.meal}: ${text(x.name,80)} ${x.grams}g; ${Math.round(x.nutrients.kcal)}kcal, protein ${Math.round(x.nutrients.protein)}g; ${x.confidence}`),
 recentWeights:recent(s.weights,14).map(x=>`${x.occurredAt.slice(0,10)} ${x.weightKg}kg`),recentReadiness:recent(s.readiness,7).map(x=>`${x.occurredAt.slice(0,10)} sleep ${x.sleepHours}h, soreness ${x.soreness}/5, energy ${x.energy}/5`),
 recentActivities:recent(s.cardio,8).map(x=>text(`${x.occurredAt.slice(0,10)} ${x.name} ${Math.round(x.minutes)}min${x.distanceKm?` ${x.distanceKm}km`:''}${x.effort?` effort ${x.effort}/10`:''}`,160)),
 weekPlan:`Focus ${trainingPreferences(s.settings).focus}. `.concat(weekView(s,profile,at).map(d=>`${d.date.slice(5)}: ${d.items.map(x=>`${x.label} ${x.detail}${x.done?' (done)':''}`).join(' + ')||'rest'}`).join('; ')).slice(0,700),
 recovery:recovery.map(x=>`${x.muscle} ${x.state}`).join('; ').slice(0,600),recentChat:recent(s.chats,6).map(x=>({role:x.role,text:text(x.text,500)})),coverage:`Recent saved records only: ${s.sets.length} sets, ${s.foods.length} foods, ${s.weights.length} weights, ${s.readiness.length} check-ins. Limited windows; absent logs are not zero intake/activity. Targets and recovery are estimates.`,unknowns:['Unlogged meals and activity','Medical assessment and current pain','Sleep unless logged','No separate model trained for this account']};
 return PersonalCoachContextSchema.parse(context);
}
export function serializeCoachContext(input:PersonalCoachContext):string {
 const context=PersonalCoachContextSchema.parse(input);
 if(JSON.stringify(context).length>5000)context.coverage=(context.coverage+' Older history/chat omitted to fit the bounded context.').slice(0,500);
 const arrays=['recentChat','recentSets','recentFood','recentWeights','recentReadiness','recentActivities'] as const;
 for(const key of arrays)while(JSON.stringify(context).length>5000&&context[key]?.length)context[key]!.shift();
 if(JSON.stringify(context).length>5000){context.currentPlan=context.currentPlan?.slice(0,500)??null;context.limitations=context.limitations.slice(0,600);if(context.profile)context.profile.limitations=context.profile.limitations.slice(0,600)}
 if(JSON.stringify(context).length>5000)throw Error('Personal coaching context exceeds its privacy bound.');
 return JSON.stringify(context);
}
