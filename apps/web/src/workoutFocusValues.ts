import type { EquipmentProfile, Exercise, PlannedExercise, SetLog } from '@lean/shared';

/** Presentation prefill never treats a movement pattern or another inventory as the same lift. */
export function workoutFocusValues(exercise:Exercise,planned:PlannedExercise,logs:SetLog[],equipment:EquipmentProfile,options:{sessionId?:string;plannedAt?:string}={}){
 const timed=exercise.tracking==='seconds';
 const same=logs.filter(x=>x.exerciseId===exercise.id&&x.equipmentId===equipment.id&&(timed?Boolean(x.durationSeconds):!x.durationSeconds)).sort((a,b)=>b.occurredAt.localeCompare(a.occurredAt));
 const current=options.sessionId?same.find(x=>x.workoutId===options.sessionId):undefined,previous=same.find(x=>x.workoutId!==options.sessionId);
 // A plan made after the last session already contains the step up, so it wins over repeating old numbers.
 const planIsNewer=!!options.plannedAt&&(!previous||previous.occurredAt<options.plannedAt)&&(planned.weightKg>0||exercise.loadType==='bodyweight'||previous?.weightKg===0);
 const source=current??(planIsNewer?undefined:previous);
 const maximum=exercise.loadType==='per_dumbbell'?Math.min(equipment.dumbbellMaxKg,equipment.id==='HOME'?12:500):500;
 const candidate=source?.weightKg??planned.weightKg;
 const weight=exercise.loadType==='bodyweight'?0:candidate<=maximum?candidate:planned.weightKg<=maximum?planned.weightKg:0;
 return {previous,weight,reps:source?.reps??planned.reps,seconds:source?.durationSeconds??planned.durationSeconds??30,maximum};
}

export function isStartingLoadNote(note:string){return /review (?:your )?(?:starting |replacement |custom exercise|load)|starting loads?|different (?:machines|implements)|equipment changed/i.test(note);}
