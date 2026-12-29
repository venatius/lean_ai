import {expect,it} from 'vitest';
import {workout} from '@lean/workout';
import type {PlannedExercise,SetLog} from '@lean/shared';
import {isStartingLoadNote,workoutFocusValues} from './workoutFocusValues';
const gear=workout.defaultEquipment[0],exercise=workout.exercises.find(e=>e.loadType==='per_dumbbell'&&e.tracking!=='seconds')!;
const planned:PlannedExercise={id:'planned',exerciseId:exercise.id,sets:3,reps:8,weightKg:4,restSeconds:60,tempo:'controlled',notes:''};
const log=(changes:Partial<SetLog>={}):SetLog=>({id:'set',workoutId:'session',exerciseId:exercise.id,pattern:exercise.pattern,equipmentId:gear.id,weightKg:6,reps:12,rpe:8,warmup:false,notes:'',occurredAt:'2026-10-18T10:00:00.000Z',...changes});
it('prefills only exact exercise and equipment, never another machine or movement-pattern peer',()=>{
 const values=workoutFocusValues(exercise,planned,[log(),log({id:'other',exerciseId:'other-exercise',weightKg:100,occurredAt:'2026-10-18T11:00:00.000Z'}),log({id:'gym',equipmentId:'GYM',weightKg:50,occurredAt:'2026-10-18T12:00:00.000Z'})],gear);
 expect(values.weight).toBe(6);expect(values.reps).toBe(12);expect(values.previous?.id).toBe('set');
});
it('uses actual duration for timed sets and ignores incompatible repetition logs',()=>{
 const timed={...exercise,tracking:'seconds' as const};
 const values=workoutFocusValues(timed,{...planned,reps:1,durationSeconds:30},[log(),log({id:'timed',reps:1,durationSeconds:45})],gear);
 expect(values.seconds).toBe(45);expect(values.previous?.id).toBe('timed');
});
it('does not prefill a historical load above current equipment limits',()=>{
 const values=workoutFocusValues(exercise,planned,[log({weightKg:12})],{...gear,dumbbellMaxKg:5});
 expect(values.weight).toBe(4);expect(values.previous?.weightKg).toBe(12);
});
it('recognizes repeated starting guidance without swallowing critical feasibility notes',()=>{
 expect(isStartingLoadNote('Review starting loads; different implements need review.')).toBe(true);
 expect(isStartingLoadNote('No feasible exercise for your injury exclusion.')).toBe(false);
});
it('lets the plan move an old zero-weight log forward but never drops a real load',()=>{
 const options={plannedAt:'2026-10-19T10:00:00.000Z'},next={...planned,weightKg:0,reps:9};
 expect(workoutFocusValues(exercise,next,[log({weightKg:0,reps:8})],gear,options).reps).toBe(9);
 expect(workoutFocusValues(exercise,next,[log({weightKg:6,reps:8})],gear,options).weight).toBe(6);
});
