import { WorkoutPlanSchema, type EquipmentProfile, type Exercise, type WorkoutAPI, type WorkoutPlan } from '@lean/shared';
export function validatePlan(plan:WorkoutPlan,equipment:EquipmentProfile,exercises:Exercise[],workout:WorkoutAPI){
 const parsed=WorkoutPlanSchema.parse(plan);if(parsed.equipmentId!==equipment.id)throw Error('The plan belongs to a different equipment profile.');
 for(const item of parsed.exercises){const exercise=exercises.find(e=>e.id===item.exerciseId);if(!exercise||!workout.isFeasible(exercise,equipment))throw Error('This plan includes an exercise unavailable with your current equipment.');if(exercise.loadType==='per_dumbbell'&&item.weightKg>Math.min(equipment.dumbbellMaxKg,equipment.id==='HOME'?12:Infinity))throw Error('A dumbbell load exceeds the current per-hand limit.');if(exercise.loadType==='bodyweight'&&item.weightKg!==0)throw Error('Bodyweight exercises use zero external load.');if(exercise.tracking==='seconds'&&!item.durationSeconds)throw Error('Timed exercises need a duration.');}
 return parsed;
}
export function estimatedSessionMinutes(plan:WorkoutPlan){return Math.ceil(plan.exercises.reduce((seconds,e)=>seconds+e.sets*((e.durationSeconds??e.reps*4)+e.restSeconds)+60,0)/60)}
