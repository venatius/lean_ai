import { readinessPlan, withoutOldReadiness } from './readiness';
import { expect, it } from 'vitest';
import { workout } from '@lean/workout';
import { DEFAULT_SETTINGS, type Profile, type SetLog } from '@lean/shared';
import { isGeneratedPlan, nextPlan, nextUnfinished, sessionsDone, sessionSummary } from './sessionFlow';
import { workoutFocusValues } from './workoutFocusValues';
const profile:Profile={id:'profile',name:'Synthetic',age:30,sex:'male',heightCm:175,weightKg:75,activityFactor:1.55,goal:'bulk',targetRateKgPerWeek:.25,daysPerWeek:4,sessionMinutes:60,limitations:'',createdAt:'2026-10-18T10:00:00Z'};
const gear=workout.defaultEquipment[0],base={settings:structuredClone(DEFAULT_SETTINGS),sets:[] as SetLog[],readiness:[]};
const press=workout.exercises.find(e=>e.loadType==='per_dumbbell'&&e.tracking!=='seconds')!;
const set=(workoutId:string,weightKg:number,reps:number,at:string,extra:Partial<SetLog>={}):SetLog=>({id:`${workoutId}${at}`,workoutId,exerciseId:press.id,pattern:press.pattern,equipmentId:gear.id,weightKg,reps,rpe:8,warmup:false,notes:'',occurredAt:at,...extra});
it('rolls through the split and into the next week',()=>{
 const steps=[0,1,3,4].map(n=>nextPlan(workout,profile,gear,base,n));
 expect(steps.map(x=>[x.week,x.dayIndex])).toEqual([[1,0],[1,1],[1,3],[2,0]]);
 expect(steps.every(isGeneratedPlan)).toBe(true);expect(isGeneratedPlan({...steps[0],id:'my-template'})).toBe(false);
});
it('ignores an old check-in when planning',()=>{
 const tired={id:'r',sleepHours:3,soreness:5,energy:1,occurredAt:'2026-01-01T08:00:00.000Z'};
 const strip=(p:ReturnType<typeof nextPlan>)=>p.exercises;
 expect(strip(nextPlan(workout,profile,gear,{...base,readiness:[tired]},0))).toEqual(strip(nextPlan(workout,profile,gear,base,0)));
});
it('reports a best only when the same lift was beaten on the same equipment',()=>{
 const session={id:'b',name:'x',planId:'p',startedAt:'2026-12-02T10:00:00.000Z'},end='2026-12-02T10:45:00.000Z';
 const before=set('a',10,8,'2026-12-01T10:00:00.000Z'),now=set('b',10,9,'2026-12-02T10:10:00.000Z');
 const sum=(rows:SetLog[])=>sessionSummary(session,rows,workout.exercises,workout.estimated1RM,end);
 expect(sum([before,now])).toMatchObject({sets:1,reps:9,minutes:45,firsts:0,bests:[{text:'10 kg × 9 reps'}]});
 expect(sum([before,{...now,reps:8}]).bests).toEqual([]);
 expect(sum([{...before,equipmentId:'GYM'},now])).toMatchObject({firsts:1,bests:[]});
 expect(sum([before,{...now,warmup:true}])).toMatchObject({sets:0,bests:[]});
 expect(sessionSummary(session,[now],workout.exercises,workout.estimated1RM,'2026-12-05T10:00:00.000Z').minutes).toBeNull();
});
it('finds the next exercise with sets left, wrapping back to skipped ones',()=>{
 const plan=nextPlan(workout,profile,gear,base,0),done=(i:number)=>Array.from({length:plan.exercises[i].sets},(_,n)=>set('s',5,8,`2026-12-02T10:0${n}:00.000Z`,{exerciseId:plan.exercises[i].exerciseId,id:`${i}-${n}`}));
 expect(nextUnfinished(plan,[],'s')).toBe(0);expect(nextUnfinished(plan,done(0),'s')).toBe(1);
 const last=plan.exercises.length-1;expect(nextUnfinished(plan,done(last),'s',last)).toBe(0);
 expect(nextUnfinished(plan,plan.exercises.flatMap((_,i)=>done(i)),'s')).toBe(-1);
});
it('starts from the planned step up, then follows what was lifted this session',()=>{
 const planned={id:'p',exerciseId:press.id,sets:3,reps:9,weightKg:10,restSeconds:60,tempo:'',notes:''};
 const old=set('a',10,8,'2026-12-01T10:00:00.000Z'),live=set('b',12,6,'2026-12-03T10:00:00.000Z');
 const options={sessionId:'b',plannedAt:'2026-12-02T10:00:00.000Z'};
 expect(workoutFocusValues(press,planned,[old],gear,options)).toMatchObject({weight:10,reps:9});
 expect(workoutFocusValues(press,planned,[old,live],gear,options)).toMatchObject({weight:12,reps:6,previous:{id:old.id}});
});
it('puts the usual sets back the day after a tired check-in, but keeps hand edits',()=>{
 const full=nextPlan(workout,profile,workout.defaultEquipment[0],base,0),light=readinessPlan(full,.65,'2026-01-01',60);
 expect(light.exercises[0].sets).toBeLessThan(full.exercises[0].sets);
 expect(withoutOldReadiness(light,'2026-01-01')).toBe(light);
 const next=withoutOldReadiness(light,'2026-01-02');expect(next.exercises.map(x=>x.sets)).toEqual(full.exercises.map(x=>x.sets));expect(next.readinessAdjustment).toBeUndefined();
 const edited={...light,exercises:light.exercises.map((x,i)=>i?x:{...x,sets:1})};expect(withoutOldReadiness(edited,'2026-01-02').exercises[0].sets).toBe(1);
});
it('keeps the rotation after an old workout is deleted',()=>{
 const done=(day:number,week=1)=>({id:`${week}-${day}`,name:'x',planId:`plan-HOME-${week}-${day}`,startedAt:`2026-12-0${(week-1)*4+day+1}T10:00:00.000Z`,endedAt:`2026-12-0${(week-1)*4+day+1}T11:00:00.000Z`});
 expect(sessionsDone([],4)).toBe(0);expect(sessionsDone([done(0),done(1),done(2)],4)).toBe(3);expect(sessionsDone([done(1),done(2)],4)).toBe(3);expect(sessionsDone([done(3),done(0,2)],4)).toBe(5);
 expect(sessionsDone([done(0),{...done(1),planId:'template'}],4)).toBe(2);
});
it('rebuilds a tired day with sets that come back tomorrow',()=>{
 const tired={id:'r',sleepHours:3,soreness:5,energy:1,occurredAt:new Date().toISOString()},full=nextPlan(workout,profile,gear,base,0),light=nextPlan(workout,profile,gear,{...base,readiness:[tired]},0);
 expect(light.exercises[0].sets).toBeLessThan(full.exercises[0].sets);expect(withoutOldReadiness(light,'2099-01-01').exercises.map(x=>x.sets)).toEqual(full.exercises.map(x=>x.sets));
});
