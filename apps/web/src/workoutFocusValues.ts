import type { EquipmentProfile, Exercise, PlannedExercise, SetLog } from '@lean/shared';

/** Presentation prefill never treats a movement pattern or another inventory as the same lift. */
export function workoutFocusValues(exercise:Exercise,planned:PlannedExercise,logs:SetLog[],equipment:EquipmentProfile){
 const timed=exercise.tracking==='seconds';
 const previous=logs.filter(x=>x.exerciseId===exercise.id&&x.equipmentId===equipment.id&&(timed?Boolean(x.durationSeconds):!x.durationSeconds)).sort((a,b)=>b.occurredAt.localeCompare(a.occurredAt))[0];
 const maximum=exercise.loadType==='per_dumbbell'?Math.min(equipment.dumbbellMaxKg,equipment.id==='HOME'?12:500):500;
 const candidate=previous?.weightKg??planned.weightKg;
 const weight=exercise.loadType==='bodyweight'?0:candidate<=maximum?candidate:planned.weightKg<=maximum?planned.weightKg:0;
 return {previous,weight,reps:previous?.reps??planned.reps,seconds:previous?.durationSeconds??planned.durationSeconds??30,maximum};
}

export function isStartingLoadNote(note:string){return /review (?:your )?(?:starting |replacement |custom exercise|load)|starting loads?|different (?:machines|implements)|equipment changed/i.test(note);}
