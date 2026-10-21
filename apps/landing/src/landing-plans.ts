import type { Pattern } from '@lean/shared';
import { workout } from '@lean/workout';
const sessions:Record<string,Pattern[]>={Upper:['horizontal_pull','horizontal_push','vertical_pull','shoulder_abduction'],Lower:['lunge','hinge','squat','calf_raise'],'Full body':['squat','horizontal_pull','horizontal_push','elbow_flexion']};
// Preserve the reference demo while using only Lean's actual, feasible exercises.
export const plans=Object.fromEntries(workout.defaultEquipment.map(profile=>{
 const feasible=workout.exercises.filter(exercise=>workout.isFeasible(exercise,profile));
 return [profile.id.toLowerCase(),{rule:`Every exercise fits your ${profile.name} setup. ${profile.id==='HOME'?'Home dumbbells stay at or below 12 kg per hand.':'Review starting loads before training.'}`,s:Object.fromEntries(Object.entries(sessions).map(([name,patterns])=>[name,patterns.map(pattern=>{
  const choices=feasible.filter(exercise=>exercise.pattern===pattern),exercise=choices[0];
  return [exercise.name,exercise.equipment.join(', ').replaceAll('_',' ')||'Bodyweight',exercise.primaryMuscles.join(', ').replaceAll('_',' '),choices.slice(1).map(item=>item.name)] as [string,string,string,string[]];
 })]))}];
}));
