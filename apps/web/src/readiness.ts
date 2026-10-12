import {WorkoutPlanSchema,type WorkoutPlan} from '@lean/shared';
import {estimatedSessionMinutes} from './planValidation';
/** Keep edits and a stable baseline so repeated check-ins do not compound. */
export function readinessPlan(plan:WorkoutPlan,factor:number,day:string,sessionMinutes:number):WorkoutPlan{
 const baseSets:Record<string,number>={},previous=plan.readinessAdjustment;
 const exercises=plan.exercises.map(item=>{
  const base=previous?.appliedSets[item.id]===item.sets?previous.baseSets[item.id]??item.sets:item.sets;
  baseSets[item.id]=base;
  return {...item,sets:Math.max(1,Math.min(10,Math.round(base*factor)))};
 });
 const candidate={...plan,exercises};
 while(estimatedSessionMinutes(candidate)+5>sessionMinutes){const item=[...exercises].reverse().sort((a,b)=>b.sets-a.sets).find(x=>x.sets>1);if(!item)break;item.sets--;}
 return WorkoutPlanSchema.parse({...candidate,readinessAdjustment:{baseSets,appliedSets:Object.fromEntries(exercises.map(x=>[x.id,x.sets])),factor,day}});
}
