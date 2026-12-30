import { expect, it } from 'vitest';
import { activityCalories, activityProblem, buildWeek, DEFAULT_PREFERENCES, defaultEquipment, estimatedWeeklySets, exercises, generatePlan, isFeasible, MAX_SETS_PER_EXERCISE, mobilityRoutines, mobilitySession, nextActivity, reviewTraining, type ActivityLog } from './index';
import { ACTIVITY_TYPES, type Profile, type SetLog, type TrainingPreferences } from '@lean/shared';
const at=new Date('2026-12-21T12:00:00.000Z'),ago=(days:number)=>new Date(at.getTime()-days*86400000).toISOString();
const profile:Profile={id:'p',name:'Test',age:20,sex:'male',heightCm:175,weightKg:70,activityFactor:1.55,goal:'recomp',targetRateKgPerWeek:0,daysPerWeek:4,sessionMinutes:60,limitations:'',createdAt:ago(60)};
const run=(days:number,distanceKm:number,effort=5):ActivityLog=>({type:'run',minutes:distanceKm*6,distanceKm,effort,occurredAt:ago(days)});
it('never raises an activity more than 5% above the longest session of the month',()=>{
 let logs:ActivityLog[]=[run(80,5)];
 for(let day=76;day>=0;day-=4){const target=nextActivity('run',logs,new Date(ago(day))),longest=Math.max(0,...logs.filter(x=>Date.parse(ago(day))-Date.parse(x.occurredAt)<=30*86400000).map(x=>x.distanceKm!));expect(target.distanceKm!).toBeLessThanOrEqual(longest*1.05+.001);logs=[...logs,run(day,target.distanceKm!)];}
 expect(logs.at(-1)!.distanceKm!).toBeGreaterThan(5);
});
it('backs off after a break or a very hard session and starts beginners gently',()=>{
 expect(nextActivity('run',[run(20,10)],at).distanceKm).toBe(7);
 expect(nextActivity('run',[run(9,5),run(2,5,9)],at).distanceKm).toBe(4.5);
 expect(nextActivity('swim',[],at).minutes).toBe(20);
 expect(nextActivity('padel',[{type:'padel',minutes:60,occurredAt:ago(3)}],at).minutes).toBe(60);
});
it('schedules every requested session for all plan sizes without stacking the same activity on a day',()=>{
 for(let days=1;days<=6;days++)for(const type of ACTIVITY_TYPES)for(const perWeek of [1,3,7])for(const mobilityDays of [0,3,7]){
  const preferences:TrainingPreferences={...DEFAULT_PREFERENCES,activities:[{type,perWeek}],mobilityDays},week=buildWeek({daysPerWeek:days},preferences),items=week.flatMap(x=>x.items);
  expect(items.filter(x=>x.kind==='strength')).toHaveLength(days);expect(items.filter(x=>x.kind==='activity')).toHaveLength(perWeek);
  expect(week.filter(x=>x.items.some(i=>i.kind==='mobility'))).toHaveLength(mobilityDays);
  expect(week.every(x=>x.items.filter(i=>i.kind==='activity').length<=1)).toBe(true);
 }
});
it('keeps runs off leg days and a rest day free on a normal athletic week',()=>{
 const week=buildWeek({daysPerWeek:4},{...DEFAULT_PREFERENCES,activities:[{type:'run',perWeek:2}]});
 expect(week.some(d=>d.items.some(x=>x.kind==='strength'&&x.legs)&&d.items.some(x=>x.kind==='activity'))).toBe(false);
 expect(week.some(d=>!d.items.some(x=>x.kind!=='mobility'))).toBe(true);
});
it('focus adds work to its muscles within the session and inventory limits',()=>{
 for(const gear of defaultEquipment){
  const base=estimatedWeeklySets(profile,gear),lean=estimatedWeeklySets(profile,gear,[],{focus:'lean_athletic'});
  const sum=(x:typeof base)=>x.chest+x.lats+x.side_delts+x.glutes+x.abs;expect(sum(lean)).toBeGreaterThan(sum(base));
  expect(Math.max(...Object.values(lean))).toBeLessThanOrEqual(20.5);
  for(let dayIndex=0;dayIndex<4;dayIndex++)for(const focus of ['lean_athletic','v_taper','lower_body'] as const){const plan=generatePlan(profile,gear,{dayIndex,focus});for(const item of plan.exercises)expect(isFeasible(exercises.find(e=>e.id===item.exerciseId)!,gear)).toBe(true);}
 }
});
it('never stacks more than five sets of one exercise into a session',()=>{
 expect(MAX_SETS_PER_EXERCISE).toBe(5);
 const ready={id:'r',sleepHours:9,soreness:1,energy:5,occurredAt:at.toISOString()};
 for(const gear of defaultEquipment)for(const daysPerWeek of [1,3,4,6])for(const sessionMinutes of [30,60,90])for(const focus of ['balanced','lean_athletic'] as const)for(let dayIndex=0;dayIndex<daysPerWeek;dayIndex++){
  const plan=generatePlan({...profile,daysPerWeek,sessionMinutes},gear,{dayIndex,focus,readiness:ready});
  for(const item of plan.exercises)expect(item.sets).toBeLessThanOrEqual(5);
 }
},30000);
it('rests a stalled exercise but keeps the only option for a movement',()=>{
 const gym=defaultEquipment[1],plan=generatePlan(profile,gym,{dayIndex:0}),id=plan.exercises[0].exerciseId;
 expect(generatePlan(profile,gym,{dayIndex:0,avoid:[id]}).exercises.map(x=>x.exerciseId)).not.toContain(id);
 expect(generatePlan(profile,gym,{dayIndex:0,avoid:exercises.map(x=>x.id)}).exercises.length).toBeGreaterThan(0);
});
const log=(days:number,weightKg:number,rpe=8):SetLog=>({id:`${days}`,workoutId:`w${days}`,exerciseId:'db_bench',pattern:'horizontal_push',equipmentId:'GYM',weightKg,reps:10,rpe,warmup:false,notes:'',occurredAt:ago(days)});
const base={profile,sessions:[],readiness:[],exercises,at};
it('flags a real plateau and stays quiet while progress continues',()=>{
 expect(reviewTraining({...base,sets:[20,16,12,8,4].map(d=>log(d,20))}).map(x=>x.id)).toContain('rest-db_bench');
 expect(reviewTraining({...base,sets:[20,16,12,8,4].map((d,i)=>log(d,20+i))})).toEqual([]);
 expect(reviewTraining({...base,sets:[20,16,12].map(d=>log(d,20))})).toEqual([]);
 expect(reviewTraining({...base,resting:['db_bench'],sets:[20,16,12,8,4].map(d=>log(d,20))})).toEqual([]);
});
it('suggests recovery and a realistic schedule only with enough evidence',()=>{
 const tired=[1,2,3].map(d=>({id:`${d}`,sleepHours:5,soreness:4,energy:2,occurredAt:ago(d)}));
 expect(reviewTraining({...base,sets:[],readiness:tired}).map(x=>x.id)).toEqual(['easy']);
 expect(reviewTraining({...base,sets:[],readiness:tired.slice(1)})).toEqual([]);
 const sessions=[30,25,18,11,4].map(d=>({startedAt:ago(d),endedAt:ago(d)}));
 expect(reviewTraining({...base,sets:[],sessions}).find(x=>x.id==='days')?.change).toEqual({type:'days_per_week',days:2});
 expect(reviewTraining({...base,sets:[],sessions:sessions.slice(3)})).toEqual([]);
});
it('fits mobility in the chosen time and lengthens holds with practice',()=>{
 for(const routine of mobilityRoutines)for(const minutes of [5,10,20,30]){const session=mobilitySession(routine.id,minutes);expect(session.steps.length).toBeGreaterThanOrEqual(3);expect(session.totalSeconds).toBeLessThanOrEqual(minutes*60+1);}
 expect(mobilitySession('posture',20,12).holdSeconds).toBe(60);expect(mobilitySession('posture',20,0).holdSeconds).toBe(30);
 expect(activityCalories('run',30,70,5)).toBe(298);
});
it('refuses an impossible distance and never trains towards one already saved',()=>{
 expect(activityProblem('run',1,400)).toContain('too fast');expect(activityProblem('run',30,6)).toBeNull();expect(activityProblem('padel',60)).toBeNull();
 expect(nextActivity('run',[{type:'run',minutes:1,distanceKm:400,effort:5,occurredAt:ago(1)}],at).distanceKm).toBeUndefined();
});
it('puts a chest press and a pull in every full-body day',()=>{
 for(const limitations of ['','Knee: avoid squats and lunges'])for(const equipment of defaultEquipment)for(const sessionMinutes of [45,60,75])for(const restSeconds of [60,90])for(const dayIndex of [0,1,2]){
  const plan=generatePlan({...profile,daysPerWeek:3,sessionMinutes,limitations},equipment,{dayIndex,...({restSeconds} as object)}),patterns=plan.exercises.map(x=>exercises.find(e=>e.id===x.exerciseId)!.pattern);
  expect(patterns,`${equipment.id} ${sessionMinutes} ${dayIndex}`).toContain('horizontal_push');if(sessionMinutes>=60)expect(patterns).toContain('horizontal_pull');else expect(patterns.some(x=>x==='horizontal_pull'||x==='vertical_pull')).toBe(true);
 }
});
