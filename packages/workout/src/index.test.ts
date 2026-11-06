import { describe,expect,it } from 'vitest';
import { type EquipmentProfile,type Profile,type SetLog } from '@lean/shared';
import { workout, exercises, estimatedWeeklySets } from './index';

const profile:Profile={id:'synthetic',name:'Synthetic example',age:30,sex:'male',heightCm:180,weightKg:80,activityFactor:1.5,goal:'cut',targetRateKgPerWeek:.3,daysPerWeek:3,sessionMinutes:60,limitations:'',createdAt:'2026-01-01T00:00:00.000Z'};
const home=workout.defaultEquipment[0];
const log=(exerciseId:string,pattern:SetLog['pattern'],weightKg:number,reps:number,notes='',date='2026-01-01T00:00:00.000Z'):SetLog=>({id:crypto.randomUUID(),workoutId:'w',exerciseId,pattern,equipmentId:'HOME',weightKg,reps,rpe:8,warmup:false,notes,occurredAt:date});

describe('workout math',()=>{
 it('calculates Mifflin-St Jeor targets without personal defaults',()=>{
  const result=workout.calculateTargets(profile);
  expect(result.bmr).toBe(1780);
  expect(result.tdee).toBe(2670);
  expect(result.protein).toBe(176);
  expect(result.fat).toBe(48);
  expect(result.carbs).toBeGreaterThan(0);
  expect(result.protein*4+result.fat*9+result.carbs*4).toBeLessThanOrEqual(result.kcal);
 });
 it('uses Epley and rejects reps outside its practical range',()=>{
  expect(workout.estimated1RM(100,1)).toBe(100);
  expect(workout.estimated1RM(100,10)).toBeCloseTo(133.333,2);
  expect(workout.estimated1RM(100,100)).toBeCloseTo(433.333,2);
  expect(()=>workout.estimated1RM(100,101)).toThrow();
 });
 it('requires two weeks of measured weight before adjusting',()=>{
  expect(workout.weeklyAdjustment(profile,[])).toBeNull();
  const weights=Array.from({length:14},(_,day)=>({id:String(day),weightKg:80-day*.02,occurredAt:new Date(Date.UTC(2026,0,day+1)).toISOString()}));
  expect(workout.weeklyAdjustment(profile,weights)?.changeKcal).toBeDefined();
 });
});

describe('equipment hard rule',()=>{
 it('produces 500 feasible plans per profile, with no HOME dumbbell above the active cap',()=>{
  for(let n=0;n<1000;n++){
   const gear:EquipmentProfile=n%2?{...workout.defaultEquipment[1]}:{...home};
   gear.equipment=gear.equipment.filter((_,i)=>((n*1103515245+i*12345)>>>i)%4!==0);
   if(n%11===0) gear.equipment=[];
   if(gear.id==='HOME') gear.dumbbellMaxKg=2.5+(n%20)*.5;
   const p={...profile,daysPerWeek:1+n%6,sessionMinutes:20+n%80};
   const plan=workout.generatePlan(p,gear,{dayIndex:n%p.daysPerWeek,week:1+n%14});
   for(const item of plan.exercises){
    const exercise=exercises.find(ex=>ex.id===item.exerciseId)!;
    expect(workout.isFeasible(exercise,gear)).toBe(true);
    if(gear.id==='HOME'&&exercise.loadType==='per_dumbbell') expect(item.weightKg).toBeLessThanOrEqual(Math.min(12,gear.dumbbellMaxKg));
   }
   if(!plan.exercises.length) expect(plan.warnings.length).toBeGreaterThan(0);
  }
 },30000);
 it('returns only available close alternatives, including bodyweight for an empty inventory',()=>{
  expect(workout.alternatives('db_bench',{...home,equipment:[]}).every(ex=>ex.equipment.length===0)).toBe(true);
  expect(workout.alternatives('db_bench',{...home,equipment:[]}).some(ex=>ex.id==='pushup')).toBe(true);
 });
 it('honors explicit pattern exclusions',()=>{
  const plan=workout.generatePlan({...profile,limitations:'exclude:pattern:squat'},home);
  expect(plan.exercises.every(item=>exercises.find(ex=>ex.id===item.exerciseId)?.pattern!=='squat')).toBe(true);
 });
});

describe('progression',()=>{
 it('keeps different implement history without treating it as the same load',()=>{
  const past=[log('one_arm_row','horizontal_pull',12,20)];
  const gym=workout.generatePlan(profile,workout.defaultEquipment[1],{history:past});
  const row=gym.exercises.find(item=>exercises.find(ex=>ex.id===item.exerciseId)?.pattern==='horizontal_pull');
  expect(row).toBeDefined();
  if(row?.exerciseId!=='one_arm_row') expect(row?.weightKg).toBe(0);
  expect(past).toHaveLength(1);
 });
 it('advances reps then tempo, pause, rest-pause, harder variation at the HOME ceiling',()=>{
  const ex=exercises.find(item=>item.id==='db_single_leg_rdl')!;
  const progress=(reps:number,notes='')=>workout.suggestProgression(ex,[log(ex.id,ex.pattern,12,reps,notes)],home);
  expect(progress(18).reps).toBe(19);
  expect(progress(25).tempo).toContain('eccentric');
  expect(progress(25,'progression:tempo').note).toContain('pause');
  expect(progress(25,'progression:pause').note).toContain('rest-pause');
  expect(progress(25,'progression:rest-pause').note).toContain('harder');
 });
 it('reduces volume for low readiness and deload week',()=>{
  const regular=workout.generatePlan(profile,home,{week:1});
  const low=workout.generatePlan(profile,home,{week:7,readiness:{id:'r',sleepHours:4,soreness:5,energy:1,occurredAt:'2026-01-01T00:00:00.000Z'}});
  expect(low.exercises.reduce((n,e)=>n+e.sets,0)).toBeLessThan(regular.exercises.reduce((n,e)=>n+e.sets,0));
  expect(low.warnings.join(' ')).toMatch(/Deload/);
 });
});

describe('regression coverage',()=>{
 it('keeps offset dumbbell increments on grid under an irregular cap',()=>{
  const ex=exercises.find(e=>e.id==='db_bench')!;
  const gear={...home,dumbbellMaxKg:11.9,dumbbellStepKg:1};
  const next=workout.suggestProgression(ex,[log(ex.id,ex.pattern,10.5,15)],gear);
  expect(next.weightKg).toBe(11.5);
  expect(workout.suggestProgression(ex,[log(ex.id,ex.pattern,11.5,15)],gear).weightKg).toBe(11.5);
 });
 it('does not add reps at RPE 10',()=>{
  const ex=exercises.find(e=>e.id==='db_bench')!;
  expect(workout.suggestProgression(ex,[{...log(ex.id,ex.pattern,10,8),rpe:10}],home).reps).toBe(8);
 });
 it('does not deload after multiple sets from one workout',()=>{
  const logs=['db_bench','one_arm_row'].flatMap(id=>Array.from({length:4},()=>log(id,id==='db_bench'?'horizontal_push':'horizontal_pull',10,10)));
  expect(workout.generatePlan(profile,home,{history:logs}).warnings.join(' ')).not.toContain('Deload:');
 });
 it('deloads after four separate stalled sessions on two exercises',()=>{
  const logs=['db_bench','one_arm_row'].flatMap(id=>Array.from({length:4},(_,i)=>({...log(id,id==='db_bench'?'horizontal_push':'horizontal_pull',10,10,'',new Date(Date.UTC(2026,0,i+1)).toISOString()),workoutId:'w'+i})));
  expect(workout.generatePlan(profile,home,{history:logs}).warnings.join(' ')).toContain('Deload:');
 });
 it('reports zero groups for missing equipment and matches actual planned sets',()=>{
  const gear={...home,equipment:[]};const counts=estimatedWeeklySets(profile,gear);
  expect(Object.keys(counts)).toHaveLength(18);expect(counts.rear_delts).toBe(0);
  const actual=Object.fromEntries(Object.keys(counts).map(m=>[m,0]));
  for(let day=0;day<profile.daysPerWeek;day++)for(const item of workout.generatePlan(profile,gear,{dayIndex:day}).exercises){const ex=exercises.find(e=>e.id===item.exerciseId)!;for(const m of ex.primaryMuscles)actual[m]+=item.sets;for(const m of ex.secondaryMuscles)actual[m]+=item.sets*.5;}
  expect(counts).toEqual(actual);
 });
 it('scales readiness and preserves macro floors for both sexes and goals',()=>{
  expect(workout.readinessFactor({id:'r',sleepHours:8,soreness:3,energy:3,occurredAt:profile.createdAt})).toBe(1);
  expect(workout.readinessFactor({id:'r',sleepHours:3,soreness:5,energy:1,occurredAt:profile.createdAt})).toBe(.65);
  for(const sex of ['male','female'] as const)for(const goal of ['cut','bulk','maintain','recomp'] as const){const t=workout.calculateTargets({...profile,sex,goal});expect(t.protein).toBeGreaterThanOrEqual(profile.weightKg*1.6);expect(t.fat).toBeGreaterThanOrEqual(profile.weightKg*.6);expect(t.carbs).toBeGreaterThanOrEqual(0);}
 });
 it('adjusts a two-week stagnant cut down and rapid cut up',()=>{
  const weights=(daily:number)=>Array.from({length:14},(_,d)=>({id:String(d),weightKg:80-d*daily,occurredAt:new Date(Date.UTC(2026,0,d+1)).toISOString()}));
  expect(workout.weeklyAdjustment(profile,weights(0))?.changeKcal).toBe(-150);
  expect(workout.weeklyAdjustment(profile,weights(.15))?.changeKcal).toBe(150);
 });
});

it('fits prescribed sessions and discloses weekly volume deficits',()=>{
 for(const daysPerWeek of [1,3,4,6])for(const sessionMinutes of [15,30,60,120])for(const gear of workout.defaultEquipment){
  const p={...profile,daysPerWeek,sessionMinutes};const weekly=estimatedWeeklySets(p,gear);
  for(let dayIndex=0;dayIndex<daysPerWeek;dayIndex++)for(const readiness of [undefined,{id:'r',sleepHours:9,soreness:1,energy:5,occurredAt:profile.createdAt}]){
   const plan=workout.generatePlan(p,gear,{dayIndex,readiness});
   const minutes=5+plan.exercises.length+plan.exercises.reduce((n,item)=>n+item.sets*(item.restSeconds+45)/60,0);
   expect(minutes).toBeLessThanOrEqual(sessionMinutes);
   if(sessionMinutes===60)expect(plan.exercises.length).toBeLessThanOrEqual(7);
   for(const [muscle,sets] of Object.entries(weekly)){expect(sets).toBeLessThanOrEqual(20);if(sets<10)expect(plan.warnings.join(' ')).toContain(`${muscle}: approximately ${sets}`);}
  }
 }
});

it('keeps upper/lower and PPL primary regions separate',()=>{
 const lower=['quads','glutes','hamstrings','calves','adductors','abs','obliques','lower_back'];
 for(const daysPerWeek of [4,6])for(let dayIndex=0;dayIndex<daysPerWeek;dayIndex++){
  const plan=workout.generatePlan({...profile,daysPerWeek},home,{dayIndex});
  const muscles=plan.exercises.flatMap(item=>exercises.find(ex=>ex.id===item.exerciseId)!.primaryMuscles);
  const isLower=daysPerWeek===4?dayIndex%2===1:dayIndex%3===2;
  expect(muscles.every(m=>isLower?lower.includes(m):!lower.includes(m))).toBe(true);
  if(daysPerWeek===6&&dayIndex%3===0)expect(muscles.every(m=>['chest','front_delts','side_delts','triceps'].includes(m))).toBe(true);
 }
});
it('uses the weakest working set for double progression',()=>{
 const ex=exercises.find(ex=>ex.id==='db_bench')!;
 const suggestion=workout.suggestProgression(ex,[log(ex.id,ex.pattern,10,15),log(ex.id,ex.pattern,10,10)],home);
 expect(suggestion.weightKg).toBe(10);expect(suggestion.reps).toBe(11);
});

it('represents timed exercises in seconds and holds at RPE10',()=>{
 const ex=exercises.find(ex=>ex.id==='wall_sit')!;
 expect(ex.tracking).toBe('seconds');const l={...log(ex.id,ex.pattern,0,1),durationSeconds:30};
 expect(workout.suggestProgression(ex,[l],home).durationSeconds).toBe(35);
 expect(workout.suggestProgression(ex,[{...l,rpe:10}],home).durationSeconds).toBe(30);
 const plan=workout.generatePlan(profile,home);
 for(const item of plan.exercises){const e=exercises.find(e=>e.id===item.exerciseId)!;if(e.tracking==='seconds'){expect(item.reps).toBe(1);expect(item.durationSeconds).toBeGreaterThan(0);}}
});

it('progresses timed holds from the weakest completed set in the latest session',()=>{
 const ex=exercises.find(ex=>ex.id==='wall_sit')!;
 const first={...log(ex.id,ex.pattern,0,1),durationSeconds:45,occurredAt:'2026-01-03T12:02:00.000Z'};
 const second={...first,id:'shorter-hold',durationSeconds:20,occurredAt:'2026-01-03T12:01:00.000Z'};
 expect(workout.suggestProgression(ex,[first,second],home).durationSeconds).toBe(25);
 expect(workout.suggestProgression(ex,[first,{...second,rpe:10}],home).durationSeconds).toBe(20);
});

it('ignores same-day duplicate weighing bias and adjusts maintenance drift',()=>{
 const weights=Array.from({length:14},(_,day)=>({id:String(day),weightKg:80+day*.1,occurredAt:new Date(Date.UTC(2026,0,day+1)).toISOString()}));
 expect(workout.weeklyAdjustment({...profile,goal:'maintain'},weights)?.changeKcal).toBe(-150);
 expect(workout.weeklyAdjustment({...profile,goal:'recomp'},weights)?.changeKcal).toBe(-150);
 expect(workout.weeklyAdjustment(profile,[...Array.from({length:8},()=>weights[0]),...Array.from({length:8},()=>weights[13])])).toBeNull();
 expect(workout.weeklyAdjustment(profile,weights.slice(6))).toBeNull();
});

it('uses specific toggleable machines and checks incline setup',()=>{
 for(const tag of ['smith_machine','pec_deck','hack_squat','cable'] as const){const gear={...workout.defaultEquipment[1],equipment:[tag]};const plan=workout.generatePlan(profile,gear);expect(plan.exercises.some(item=>exercises.find(ex=>ex.id===item.exerciseId)!.equipment.includes(tag))).toBe(true);}
 const ex=exercises.find(ex=>ex.id==='incline_db_press')!;
 expect(workout.isFeasible(ex,{...home,equipment:['dumbbell','incline_bench'],benchInclines:false})).toBe(false);
 expect(workout.isFeasible(ex,{...home,equipment:['dumbbell','incline_bench'],benchInclines:true})).toBe(true);
});
