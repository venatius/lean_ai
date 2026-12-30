import { EquipmentProfileSchema, ExerciseSchema, MUSCLES, ProfileSchema, ReadinessSchema, SetLogSchema, WeightEntrySchema, WorkoutPlanSchema, type EquipmentProfile, type Exercise, type Muscle, type Pattern, type Profile, type Readiness, type SetLog, type WeightEntry, type WorkoutAPI, type PlannedExercise, type TrainingPreferences } from '@lean/shared';
import { defaultEquipment, exercises } from './catalog';
import { focusMuscles } from './activities';
import { isExcluded, limitNote } from './limits';

export { exercises, defaultEquipment } from './catalog';
export * from './activities';
export * from './mobility';
export * from './review';
export { isExcluded, limitNote } from './limits';
type Tuning={focus?:TrainingPreferences['focus'];avoid?:string[];restSeconds?:number};
/** Big leg lifts get 30 seconds more. Three minutes is the most a plan uses, or rest would crowd out the training. */
const restFor=(pattern:Pattern,tuning:Tuning)=>clamp(Math.round(tuning.restSeconds??90),10,180)+(pattern==='squat'||pattern==='hinge'?30:0);

const clamp = (value:number, low:number, high:number) => Math.max(low,Math.min(high,value));
const rounded = (value:number, step:number) => Math.round(value/step)*step;
const hardSet = (log:SetLog) => !log.warmup && log.rpe>=6;
const limitKg = (equipment:EquipmentProfile) => equipment.id==='HOME' ? Math.min(12,equipment.dumbbellMaxKg) : equipment.dumbbellMaxKg;
const nextDumbbellLoad=(load:number,gear:EquipmentProfile)=>{
 const cap=limitKg(gear),step=gear.dumbbellStepKg,min=gear.dumbbellMinKg;
 if(cap<min)return null;
 const nextIndex=Math.max(0,Math.floor((load-min+1e-8)/step)+1);
 const next=min+nextIndex*step;
 return next<=cap+1e-8?Number(next.toFixed(3)):null;
};

export function isFeasible(exercise:Exercise,equipment:EquipmentProfile):boolean {
 const ex=ExerciseSchema.parse(exercise), gear=EquipmentProfileSchema.parse(equipment);
 const available=new Set(gear.equipment);
 if(ex.equipment.some(tag=>!available.has(tag))) return false;
 if(ex.equipment.includes('incline_bench') && !gear.benchInclines) return false;
 return ex.loadType!=='per_dumbbell' || (available.has('dumbbell') && limitKg(gear)>=gear.dumbbellMinKg);
}

/** A light first dumbbell for this person, so nobody starts every lift at the smallest weight. */
const startShare:Partial<Record<Pattern,number>>={horizontal_push:.1,horizontal_pull:.12,vertical_push:.07,squat:.1,hinge:.12,lunge:.08,elbow_flexion:.06,shoulder_abduction:.04,carry:.14};
export function startingLoad(profile:Profile,exercise:Exercise,equipment:EquipmentProfile):number {
 if(exercise.loadType!=='per_dumbbell')return 0;
 const small=exercise.primaryMuscles.length===1&&['rear_delts','forearms'].includes(exercise.primaryMuscles[0]);
 const target=profile.weightKg*(small?.04:startShare[exercise.pattern]??.05)*(profile.sex==='female'?.6:1)*(profile.age>=60?.7:1);
 const min=equipment.dumbbellMinKg,step=equipment.dumbbellStepKg,cap=limitKg(equipment);
 return Number((min+Math.max(0,Math.floor((Math.min(cap,target)-min+1e-8)/step))*step).toFixed(3));
}

export function alternatives(exerciseId:string,equipment:EquipmentProfile,custom:Exercise[]=[]):Exercise[] {
 const all=[...exercises,...custom.map(item=>ExerciseSchema.parse(item))];
 const original=all.find(item=>item.id===exerciseId);
 if(!original) return [];
 return all.filter(item=>item.id!==exerciseId && item.pattern===original.pattern && item.primaryMuscles.some(m=>original.primaryMuscles.includes(m)) && isFeasible(item,equipment))
   .sort((a,b)=> overlap(b,original)-overlap(a,original) || a.name.localeCompare(b.name));
}
function overlap(a:Exercise,b:Exercise):number { return a.primaryMuscles.filter(m=>b.primaryMuscles.includes(m)).length; }

export function estimated1RM(weightKg:number,reps:number):number {
 if(!Number.isFinite(weightKg)||weightKg<0||!Number.isInteger(reps)||reps<1||reps>100) throw new RangeError('Epley estimate requires nonnegative kg and 1–100 reps');
 return reps===1?weightKg:weightKg*(1+reps/30);
}

export function readinessFactor(readiness:Readiness):number {
 const r=ReadinessSchema.parse(readiness);
 const sleep=r.sleepHours<5?.78:r.sleepHours<6.5?.9:1;
 return clamp(sleep + (r.energy-3)*.07 - (r.soreness-3)*.07,.65,1.1);
}

export function calculateTargets(profile:Profile) {
 const p=ProfileSchema.parse(profile);
 const bmr=10*p.weightKg+6.25*p.heightCm-5*p.age+(p.sex==='male'?5:-161);
 const tdee=bmr*p.activityFactor;
 const dailyChange=p.goal==='cut' ? -Math.min(750,p.targetRateKgPerWeek*7700/7) : p.goal==='bulk' ? Math.min(500,p.targetRateKgPerWeek*7700/7) : 0;
 const protein=Math.round(p.weightKg*(p.goal==='cut'?2.2:1.8));
 const fat=Math.ceil(p.weightKg*.6);
 // Extreme valid profiles can make a calorie deficit incompatible with the
 // minimum fat and protein targets. Preserve those floors and expose the
 // resulting calorie floor instead of returning impossible macro arithmetic.
 const kcal=Math.max(1200,Math.round(tdee+dailyChange),protein*4+fat*9);
 const carbs=Math.max(0,Math.floor((kcal-4*protein-9*fat)/4));
 return {bmr:Math.round(bmr),tdee:Math.round(tdee),kcal,protein,carbs,fat};
}

export function weeklyAdjustment(profile:Profile,weights:WeightEntry[]):{changeKcal:number;reason:string}|null {
 const p=ProfileSchema.parse(profile);
 const days=new Map<string,WeightEntry[]>();
 for(const weight of weights.map(w=>WeightEntrySchema.parse(w))){const date=weight.occurredAt.slice(0,10);days.set(date,[...(days.get(date)??[]),weight]);}
 const sorted=[...days.entries()].map(([date,entries])=>({id:date,occurredAt:date+'T12:00:00.000Z',weightKg:entries.reduce((sum,w)=>sum+w.weightKg,0)/entries.length})).sort((a,b)=>Date.parse(a.occurredAt)-Date.parse(b.occurredAt));
 if(sorted.length<6) return null;
 const latest=Date.parse(sorted.at(-1)!.occurredAt);
 if(latest-Date.parse(sorted[0].occurredAt)<13*86400000)return null;
 const recent=sorted.filter(w=>latest-Date.parse(w.occurredAt)<7*86400000);
 const prior=sorted.filter(w=>{const age=latest-Date.parse(w.occurredAt);return age>=7*86400000&&age<14*86400000;});
 if(recent.length<3||prior.length<3||latest-Math.min(...[...recent,...prior].map(w=>Date.parse(w.occurredAt)))<13*86400000) return null;
 const average=(entries:WeightEntry[])=>entries.reduce((sum,w)=>sum+w.weightKg,0)/entries.length;
 const observed=average(recent)-average(prior);
 const expected=p.goal==='cut'?-p.targetRateKgPerWeek:p.goal==='bulk'?p.targetRateKgPerWeek:0;
 const error=observed-expected;
 if(Math.abs(error)<.15) return {changeKcal:0,reason:'Two-week weight trend is near the selected rate; keep calories steady.'};
 const changeKcal=clamp(Math.round((-error*7700/7)/50)*50,-150,150);
 return {changeKcal,reason:`Two-week weekly-average weight change ${observed.toFixed(2)} kg versus selected ${expected.toFixed(2)} kg/week. Adjustment is capped at 150 kcal/day; review adherence and normal water fluctuation.`};
}

function sameExerciseLogs(exercise:Exercise,logs:SetLog[]):SetLog[] {
 return logs.filter(log=>log.exerciseId===exercise.id&&!log.warmup).sort((a,b)=>Date.parse(b.occurredAt)-Date.parse(a.occurredAt));
}
export function suggestProgression(exercise:Exercise,logs:SetLog[],equipment:EquipmentProfile) {
 const ex=ExerciseSchema.parse(exercise), gear=EquipmentProfileSchema.parse(equipment);
 if(!isFeasible(ex,gear)) throw new Error('Exercise unavailable in active inventory');
 const own=sameExerciseLogs(ex,logs.filter(log=>log.exerciseId===ex.id).map(log=>SetLogSchema.parse(log)));
 const newest=own[0];
 const session=newest?own.filter(log=>log.workoutId===newest.workoutId):[];
 const last=newest?{...newest,reps:Math.min(...session.map(log=>log.reps)),rpe:Math.max(...session.map(log=>log.rpe))}:undefined;
 if(ex.tracking==='seconds') {
  const durations=session.map(log=>log.durationSeconds).filter((duration):duration is number=>duration!==undefined);
  const duration=durations.length?Math.min(...durations):20;
  const load=ex.loadType==='bodyweight'?0:ex.loadType==='per_dumbbell'?Number((gear.dumbbellMinKg+Math.floor((clamp(last?.weightKg??gear.dumbbellMinKg,gear.dumbbellMinKg,limitKg(gear))-gear.dumbbellMinKg)/gear.dumbbellStepKg)*gear.dumbbellStepKg).toFixed(3)):last?.weightKg??0;
  return {weightKg:load,reps:1,durationSeconds:Math.min(60,duration+(last&&last.rpe<10?5:0)),tempo:'controlled',note:'Add five seconds each session. Stay at the same time after an all-out set, and try a harder variation once you reach 60 seconds.'};
 }
 if(ex.loadType==='bodyweight'&&last&&last.reps>=ex.repMax&&last.rpe<10) return {weightKg:0,reps:last.reps,tempo:'3–4 s eccentric',note:'Rep ceiling reached; slow the lowering phase, then add pauses and consider a harder feasible variation.'};
 if(ex.loadType==='bodyweight') return {weightKg:0,reps:last?Math.min(ex.repMax,last.reps+(last.rpe<10?1:0)):ex.repMin,tempo:'controlled',note:last?.rpe===10?'Hold reps until effort falls below RPE 10.':last?'Progress bodyweight reps before a harder variation.':'Bodyweight only; no external load.'};
 const max=ex.loadType==='per_dumbbell'?limitKg(gear):500;
 const step=ex.loadType==='per_dumbbell'?gear.dumbbellStepKg:2.5;
 if(!last) return {weightKg:ex.loadType==='per_dumbbell'?Math.min(max,gear.dumbbellMinKg):0,reps:ex.repMin,tempo:'controlled',note:'Starting load needs a comfortable manual check; pattern history does not equate different implements.'};
 const load=ex.loadType==='per_dumbbell'?Number((gear.dumbbellMinKg+Math.floor((clamp(last.weightKg,gear.dumbbellMinKg,max)-gear.dumbbellMinKg)/step)*step).toFixed(3)):clamp(last.weightKg,0,max);
 if(last.rpe===10) return {weightKg:load,reps:last.reps,tempo:'controlled',note:'RPE 10: hold load and reps, review recovery and technique.'};
 if(last.reps<ex.repMax) return {weightKg:load,reps:last.reps+1,tempo:'controlled',note:'Add a rep at the current load.'};
 const next=ex.loadType==='per_dumbbell'?nextDumbbellLoad(load,gear):load+step<=max?rounded(load+step,step):null;
 if(next!==null && next<=max) return {weightKg:next,reps:ex.repMin,tempo:'controlled',note:'Rep ceiling reached; increase load by one available step.'};
 if(last.reps<25) return {weightKg:load,reps:last.reps+1,tempo:'controlled',note:'Load ceiling reached; extend reps toward 25.'};
 const priorStage=last.notes.match(/progression:(tempo|pause|rest-pause)/)?.[1];
 if(!priorStage) return {weightKg:load,reps:Math.min(25,last.reps),tempo:'3–4 s eccentric',note:'Load and rep ceiling reached; slow the eccentric. Record progression:tempo in set notes.'};
 if(priorStage==='tempo') return {weightKg:load,reps:Math.min(25,last.reps),tempo:'3–4 s eccentric + pause',note:'Add a controlled pause. Record progression:pause in set notes.'};
 if(priorStage==='pause') return {weightKg:load,reps:Math.min(25,last.reps),tempo:'3–4 s eccentric + pause',note:'Try one rest-pause set with controlled form. Record progression:rest-pause in set notes.'};
 return {weightKg:load,reps:Math.min(25,last.reps),tempo:'controlled',note:'Consider a harder feasible variation; review technique and recovery before changing.'};
}

const rotation:Record<'full_body'|'upper_lower'|'ppl',Pattern[][]>={
 full_body:[['squat','horizontal_push','horizontal_pull','hinge','vertical_pull','core','calf_raise'],['lunge','vertical_push','vertical_pull','knee_flexion','horizontal_push','horizontal_pull','core','calf_raise']],
 upper_lower:[['horizontal_push','horizontal_pull','vertical_push','vertical_pull','elbow_flexion','elbow_extension','shoulder_abduction'],['squat','hinge','lunge','knee_flexion','knee_extension','calf_raise','core']],
 ppl:[['horizontal_push','vertical_push','elbow_extension','shoulder_abduction'],['horizontal_pull','vertical_pull','elbow_flexion','core'],['squat','hinge','lunge','knee_flexion','calf_raise']],
};
function split(days:number):keyof typeof rotation {return days<=3?'full_body':days<=4?'upper_lower':'ppl';}
function score(ex:Exercise,gear:EquipmentProfile,history:SetLog[],index:number):number {
 const home=gear.id==='HOME';
 const patternHistory=history.filter(log=>log.pattern===ex.pattern&&!log.warmup).length;
 const homeHard=home&&ex.unilateral&&['squat','hinge','lunge','horizontal_pull'].includes(ex.pattern)?6:0;
 const loaded=ex.loadType==='bodyweight'?0:home?3:8;
 const bodyweightPenalty=home&&ex.loadType==='bodyweight'&&ex.pattern==='horizontal_push'?1:0;
 return loaded+homeHard+Math.min(2,patternHistory*.05)+overlap(ex,ex)-bodyweightPenalty-index*.001;
}
function planPatterns(days:number,dayIndex:number):Pattern[] {
 const kind=split(days), schedule=rotation[kind];
 return schedule[dayIndex%schedule.length];
}
export function generatePlan(profile:Profile,equipment:EquipmentProfile,options:{dayIndex?:number;week?:number;readiness?:Readiness;history?:SetLog[];easy?:boolean}&Tuning={}) {
 const p=ProfileSchema.parse(profile), gear=EquipmentProfileSchema.parse(equipment);
 const dayIndex=options.dayIndex??0, week=options.week??1;
 if(!Number.isInteger(dayIndex)||dayIndex<0||dayIndex>=p.daysPerWeek||!Number.isInteger(week)||week<1) throw new RangeError('Invalid training day or week');
 const history=(options.history??[]).map(log=>SetLogSchema.parse(log));
 const factor=options.readiness?readinessFactor(options.readiness):1;
 const deload=week%7===0 || !!options.easy || performanceStalled(history);
 const warnings:string[]=[];
 if(deload) warnings.push(options.easy?'Easier week: fewer hard sets, as you approved.':'Deload: lower hard sets after six weeks or a performance stall. Confirm recovery and technique.');
 if(gear.id==='HOME') warnings.push('Home limits: quads, glutes and hamstrings may outgrow 12 kg per hand. Use split squats, single-leg hinges and controlled tempo; gym loading may eventually be needed.');
 const limits=limitNote(p.limitations);if(limits) warnings.push(limits);
 const schedule=weeklySchedule(p,gear,history,options);
 if(gear.id==='GYM'&&history.some(log=>log.equipmentId==='HOME')) warnings.push('Equipment switch review: history remains linked by pattern. Different machines/implements need a manual load check; review the new plan once before training.');
 const patterns=schedule[dayIndex].map(ex=>ex.pattern);
 const planned:PlannedExercise[]=[];
 for(const pattern of patterns) {
  const candidates=exercises.filter(ex=>ex.pattern===pattern&&isFeasible(ex,gear)&&!isExcluded(ex,p.limitations));
  if(!candidates.length){warnings.push(`No feasible ${pattern.replaceAll('_',' ')} exercise in this inventory and exclusion list.`);continue;}
  const selected=schedule[dayIndex][planned.length]??candidates[0];
  const previous=sameExerciseLogs(selected,history);
  const repGoal=selected.tracking==='seconds'||selected.loadType==='bodyweight'?selected:{...selected,repMin:p.goal==='maintain'?Math.min(6,selected.repMin):selected.repMin,repMax:p.goal==='bulk'?Math.max(selected.repMin,Math.min(12,selected.repMax)):selected.repMax};
  const progression=suggestProgression(repGoal,previous,gear);
  const baseline=allocatedSets(selected,schedule);
  const sets=clamp(Math.round(baseline*factor*(deload?.55:1)),1,MAX_SETS_PER_EXERCISE);
  planned.push({id:`${week}-${dayIndex}-${selected.id}`,exerciseId:selected.id,sets,reps:progression.reps,weightKg:previous.length?progression.weightKg:startingLoad(p,selected,gear),...(progression.durationSeconds?{durationSeconds:progression.durationSeconds}:{}),restSeconds:restFor(pattern,options),tempo:progression.tempo,notes:progression.note});
 }
 // Readiness can raise the allocation: trim the final prescription as well.
 const minutes=()=>5+planned.length+planned.reduce((n,item)=>n+item.sets*(item.restSeconds+45)/60,0);
 while(minutes()>p.sessionMinutes){const item=[...planned].reverse().sort((a,b)=>b.sets-a.sets).find(item=>item.sets>1);if(item)item.sets--;else if(planned.length)planned.pop();else break;}
 const weekly=estimatedWeeklySets(p,gear,history,options);
 for(const [muscle,sets] of Object.entries(weekly)) if(sets<10||sets>20) warnings.push(`${muscle}: approximately ${sets} equivalent weekly sets; review the 10–20 target with this schedule/inventory without editing.`);
 return WorkoutPlanSchema.parse({id:`plan-${gear.id}-${week}-${dayIndex}`,name:`${split(p.daysPerWeek).replaceAll('_',' ')} ${dayIndex+1}`,equipmentId:gear.id,dayIndex,week,exercises:planned,warnings:[...new Set(warnings)],createdAt:new Date().toISOString()});
}

function weeklySchedule(profile:Profile,gear:EquipmentProfile,history:SetLog[],tuning:Tuning={}):Exercise[][] {
 const allowed=exercises.filter(ex=>isFeasible(ex,gear)&&!isExcluded(ex,profile.limitations)),resting=new Set(tuning.avoid??[]);
 // Rest an exercise only when another one still trains the same pattern and muscle.
 const available=allowed.filter(ex=>!resting.has(ex.id)||!allowed.some(other=>!resting.has(other.id)&&other.pattern===ex.pattern&&overlap(other,ex)>0));
 const covered=new Set<Muscle>();
 const schedule=Array.from({length:profile.daysPerWeek},(_,day)=>{
  const kind=split(profile.daysPerWeek);
  const upper:Muscle[]=['chest','front_delts','side_delts','rear_delts','biceps','triceps','forearms','traps','lats','mid_back'];
  const lower:Muscle[]=['quads','glutes','hamstrings','calves','adductors','abs','obliques','lower_back'];
  const groups=kind==='full_body'?[...MUSCLES]:kind==='upper_lower'?(day%2===0?upper:lower):day%3===0?['chest','front_delts','side_delts','triceps'] as Muscle[]:day%3===1?['rear_delts','biceps','forearms','traps','lats','mid_back'] as Muscle[]:lower;
  const pool=available.filter(ex=>ex.primaryMuscles.every(m=>groups.includes(m)));
  const selected=planPatterns(profile.daysPerWeek,day).map(pattern=>pool.filter(ex=>ex.pattern===pattern).sort((a,b)=>score(b,gear,history,exercises.indexOf(b))-score(a,gear,history,exercises.indexOf(a)))[0]).filter((ex):ex is Exercise=>!!ex);
  for(const muscle of groups) if(!selected.some(ex=>ex.primaryMuscles.includes(muscle))) {
   const accessory=pool.filter(ex=>ex.primaryMuscles.includes(muscle)&&ex.pattern!=='cardio').sort((a,b)=>score(b,gear,history,exercises.indexOf(b))-score(a,gear,history,exercises.indexOf(a)))[0];
   if(accessory&&!selected.includes(accessory)) selected.push(accessory);
  }
  for(const accessory of pool.filter(ex=>ex.primaryMuscles.length===1&&ex.secondaryMuscles.length===0)) if(!selected.includes(accessory))selected.push(accessory);
  // Limits or little equipment can empty a day. Fill it with other lifts for the same muscles, then core work.
  for(const extra of [...pool,...available.filter(ex=>ex.pattern==='core')].filter(ex=>ex.pattern!=='cardio').sort((a,b)=>Number(b.pattern!=='core')-Number(a.pattern!=='core')||score(b,gear,history,exercises.indexOf(b))-score(a,gear,history,exercises.indexOf(a))))if(selected.length<(profile.sessionMinutes>=75?7:5)&&!selected.includes(extra))selected.push(extra);
  // Fit a useful number of movements before allocating sets. Main split patterns
  // retain priority; rotate accessories toward muscles not yet covered this week.
  const maxMovements=Math.max(1,Math.floor((profile.sessionMinutes-5)/Math.max(5,7*(restFor('core',tuning)+45)/135)));
  // Full-body days keep a fifth, so a chest press or a row is never dropped for a small lift.
  const main=selected.slice(0,Math.min(kind==='full_body'?5:4,maxMovements));
  for(const ex of main)for(const muscle of ex.primaryMuscles)covered.add(muscle);
  const remaining=selected.filter(ex=>!main.includes(ex));
  while(main.length<maxMovements&&remaining.length){
   remaining.sort((a,b)=>b.primaryMuscles.filter(m=>!covered.has(m)).length-a.primaryMuscles.filter(m=>!covered.has(m)).length||selected.indexOf(a)-selected.indexOf(b));
   const next=remaining.shift()!;main.push(next);for(const muscle of next.primaryMuscles)covered.add(muscle);
  }
  return main;
 });
 allocateSchedule(schedule,profile.sessionMinutes,focusMuscles[tuning.focus??'balanced'],tuning);
 return schedule;
}
/** More sets of one exercise in a session add little; reach weekly volume with other days or movements. */
export const MAX_SETS_PER_EXERCISE=5;
const setAllocationCache=new WeakMap<Exercise[][],Map<string,number>>();
/** Compound lifts carry the session; small and core work stays shorter. Focus muscles earn one more. */
const setCeiling=(item:Exercise,focus:Muscle[])=>Math.min(MAX_SETS_PER_EXERCISE,(item.primaryMuscles.length+item.secondaryMuscles.length>=3&&!['core','carry'].includes(item.pattern)?4:3)+(item.primaryMuscles.some(m=>focus.includes(m))?1:0));
function allocateSchedule(schedule:Exercise[][],sessionMinutes:number,focus:Muscle[],tuning:Tuning):void {
 const entries=schedule.flat(), unique=[...new Set(entries)];
 const allocation=new Map(unique.map(item=>[item.id,1]));
 const fits=(extra:Exercise)=>schedule.every(day=>!day.includes(extra)||5+day.length+day.reduce((n,ex)=>n+((allocation.get(ex.id)??1)+(ex===extra?1:0))*(restFor(ex.pattern,tuning)+45)/60,0)<=sessionMinutes);
 // One lonely set is rarely worth the setup: everything gets a second before anything gets a third.
 for(const item of unique)if(fits(item))allocation.set(item.id,2);
 const totals=()=>Object.fromEntries(MUSCLES.map(m=>[m,entries.reduce((n,item)=>n+(allocation.get(item.id)??1)*(item.primaryMuscles.includes(m)?1:item.secondaryMuscles.includes(m)?.5:0),0)])) as Record<Muscle,number>;
 for(let i=0;i<200;i++) {
  const current=totals();
  const candidate=unique.filter(item=>(allocation.get(item.id)??1)<setCeiling(item,focus)&&fits(item)).map(item=>{
   const freq=entries.filter(e=>e.id===item.id).length;
   const gain=MUSCLES.reduce((n,m)=>{const contribution=(item.primaryMuscles.includes(m)?1:item.secondaryMuscles.includes(m)?.5:0)*freq;return n+Math.min(Math.max(0,(focus.includes(m)?15:10)-current[m]),contribution)*(focus.includes(m)?1.5:1)-Math.max(0,current[m]+contribution-20)*3;},0);
   return {item,gain};
  }).sort((a,b)=>b.gain-a.gain)[0];
  if(!candidate||candidate.gain<=0)break;
  allocation.set(candidate.item.id,(allocation.get(candidate.item.id)??1)+1);
 }
 // With time left, build the main lifts first, then the rest, while no muscle passes 20 sets a week.
 const compound=(item:Exercise)=>setCeiling(item,[])===4;
 for(let i=0;i<200;i++){
  const current=totals(),sets=(item:Exercise)=>allocation.get(item.id)??1;
  const next=unique.filter(item=>sets(item)<setCeiling(item,focus)&&fits(item)&&MUSCLES.every(m=>current[m]+(item.primaryMuscles.includes(m)?1:item.secondaryMuscles.includes(m)?.5:0)*entries.filter(e=>e.id===item.id).length<=20||!item.primaryMuscles.includes(m)&&!item.secondaryMuscles.includes(m)))
   .sort((a,b)=>Number(compound(b))-Number(compound(a))||sets(a)-sets(b)||unique.indexOf(a)-unique.indexOf(b))[0];
  if(!next)break;
  allocation.set(next.id,sets(next)+1);
 }
 setAllocationCache.set(schedule,allocation);
}
function allocatedSets(ex:Exercise,schedule:Exercise[][]):number {
 return setAllocationCache.get(schedule)?.get(ex.id)??1;
}
export function estimatedWeeklySets(profile:Profile,gear:EquipmentProfile,history:SetLog[]=[],tuning:Tuning={}):Record<Muscle,number> {
 const sums=Object.fromEntries(MUSCLES.map(m=>[m,0])) as Record<Muscle,number>;
 const schedule=weeklySchedule(profile,gear,history,tuning);
 for(const day of schedule) for(const ex of day) {
  const sets=allocatedSets(ex,schedule);
  for(const muscle of ex.primaryMuscles) sums[muscle]+=sets;
  for(const muscle of ex.secondaryMuscles) sums[muscle]+=sets*.5;
 }
 return sums;
}
function performanceStalled(history:SetLog[]):boolean {
 const byExercise=new Map<string,SetLog[]>();
 for(const log of history.filter(log=>hardSet(log)&&!log.durationSeconds)) byExercise.set(log.exerciseId,[...(byExercise.get(log.exerciseId)??[]),log]);
 let stalled=0;
 for(const logs of byExercise.values()) {
  const sessions=new Map<string,number>();
  for(const log of logs) sessions.set(log.workoutId,Math.max(sessions.get(log.workoutId)??0,log.weightKg===0?log.reps:estimated1RM(log.weightKg,log.reps)));
  const ordered=[...sessions].map(([id,best])=>({best,date:Math.max(...logs.filter(l=>l.workoutId===id).map(l=>Date.parse(l.occurredAt)))})).sort((a,b)=>b.date-a.date);
  if(ordered.length>=4&&ordered.slice(0,3).every(session=>session.best<=ordered[3].best)) stalled++;
 }
 return stalled>=2;
}

export const workout:WorkoutAPI={exercises,defaultEquipment,calculateTargets,generatePlan,isFeasible,alternatives,suggestProgression,estimated1RM,readinessFactor,weeklyAdjustment};
