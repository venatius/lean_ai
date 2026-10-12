import { exercises } from './exercises';
import { profileSchema, type Profile,type Equipment,type Exercise,type PlannedExercise,type SetLog, type Muscle } from './model';
export function targets(input:Profile){
 const p=profileSchema.parse(input); const bmr=10*p.weight+6.25*p.height-5*p.age+(p.sex==='male'?5:-161);
 const tdee=Math.round(bmr*p.activity); const adjustment=p.goal==='cut'?-p.rate*7700/7:p.goal==='bulk'?p.rate*7700/7:0;
 const kcal=Math.round(Math.max(p.sex==='male'?1500:1200,tdee+adjustment)); const protein=Math.round(p.weight*1.8); const fat=Math.round(Math.max(p.weight*0.6,kcal*0.25/9));
 return {bmr:Math.round(bmr),tdee,kcal,protein,fat,carbs:Math.max(0,Math.round((kcal-protein*4-fat*9)/4))};
}
export function epley(weight:number,reps:number){if(!Number.isFinite(weight)||!Number.isFinite(reps)||weight<0||reps<1||reps>100)return 0;return weight*(1+reps/30);}
export function feasible(ex:Exercise,eq:Equipment){return ex.equipment.every(x=>eq.available.includes(x));}
export function readiness(sleep:number,soreness:number,energy:number){return Math.max(0.5,Math.min(1.1,0.65+sleep*0.025+energy*0.075-soreness*0.05));}
export function generatePlan(eq:Equipment,profile:Pick<Profile,'days'|'minutes'>,day=0,ready=1,week=1):PlannedExercise[]{
 const full=['squat','horizontal push','horizontal pull','hinge','vertical push','core'];
 const upper=['horizontal push','horizontal pull','vertical push','vertical pull','elbow flexion','elbow extension'];
 const lower=['squat','hinge','squat','plantar flexion','core'];
 const ppl=[['horizontal push','vertical push','shoulder abduction','elbow extension'],['vertical pull','horizontal pull','elbow flexion','core'],lower];
 const patterns=profile.days<=3?full:profile.days<=4?(day%2===0?upper:lower):ppl[day%3];
 const preferred=eq.id==='home'?['split-squat','sl-rdl','row','db-press','pullup']:['leg-press','rdl','seated-row','chest-press','pulldown'];
 const count=Math.min(patterns.length,Math.max(3,Math.floor(profile.minutes/7))); const used=new Set<string>();
 return patterns.slice(0,count).flatMap(pattern=>{
  const candidates=exercises.filter(e=>e.pattern===pattern&&feasible(e,eq));
  const ex=candidates.find(e=>preferred.includes(e.id)&&!used.has(e.id))??candidates.find(e=>!used.has(e.id))??candidates[0];if(!ex)return [];used.add(ex.id);
  const cap=eq.id==='home'?Math.min(12,eq.maxDumbbell):eq.maxDumbbell;
  const weight=ex.load==='bodyweight'?0:ex.load==='dumbbell'?Math.max(0,Math.floor(Math.min(5,cap)/Math.max(.1,eq.step))*Math.max(.1,eq.step)):0;
  return [{exerciseId:ex.id,sets:Math.max(1,Math.round(3*ready*(week%7===0?.6:1))),weight,reps:ex.reps[0],tempo:'Controlled',rest:90}];
 });
}
export function swapExercise(id:string,eq:Equipment,custom:Exercise[]=[]){const all=[...exercises,...custom];const old=all.find(e=>e.id===id);return old?all.filter(e=>e.id!==id&&e.pattern===old.pattern&&feasible(e,eq)):[];}
export function progression(ex:Exercise,last:Pick<SetLog,'weight'|'reps'|'rpe'>,eq:Equipment){
 const cap=eq.id==='home'?Math.min(12,eq.maxDumbbell):eq.maxDumbbell;const step=Math.max(.1,eq.step);
 if(last.rpe>9)return {weight:last.weight,reps:last.reps,note:'Repeat this load. Leave a little more in reserve.'};
 if(last.reps<ex.reps[1])return {weight:last.weight,reps:last.reps+1,note:'Add one rep with the same form.'};
 if(ex.load==='dumbbell'&&last.weight+step<=cap)return {weight:Math.round((last.weight+step)*100)/100,reps:ex.reps[0],note:'Increase load by one equipment step.'};
 if(ex.load==='external')return {weight:last.weight+step,reps:ex.reps[0],note:'Small increase; confirm the machine increment.'};
 if(last.reps<25)return {weight:Math.min(last.weight,ex.load==='dumbbell'?cap:last.weight),reps:last.reps+1,note:'At the load ceiling, add reps up to 25.'};
 return {weight:Math.min(last.weight,ex.load==='dumbbell'?cap:last.weight),reps:20,note:'Use a 3-second lowering phase, then pauses. Review a harder variation before adding intensity techniques.'};
}
export function recovery(sets:number,intensity:number,hours:number){if(![sets,intensity,hours].every(Number.isFinite))return 100;return Math.round(100*(1-Math.min(1,Math.max(0,sets)*Math.max(0,intensity)/30)*Math.exp(-Math.max(0,hours)/30)));}
export function muscleStats(logs:{payload:SetLog;occurredAt:string}[],now=Date.now()){
 const result={} as Record<Muscle,{sets:number;recovery:number}>;
 for(const m of ['Chest','Shoulders','Biceps','Triceps','Forearms','Abs','Obliques','Quads','Calves','Traps','Lats','Mid back','Lower back','Glutes','Hamstrings','Adductors'] as Muscle[]){let sets=0,fatigue=0;for(const log of logs){const ex=exercises.find(e=>e.id===log.payload.exerciseId);const hours=(now-new Date(log.occurredAt).getTime())/3600000;if(hours<0||log.payload.warmup||!ex?.muscles.includes(m))continue;if(hours<168)sets++;fatigue+=log.payload.rpe/30*Math.exp(-hours/30);}result[m]={sets,recovery:Math.round(100*(1-Math.min(1,fatigue)))};}return result;
}
export function weeklyAdjustment(weights:{date:string;weight:number}[],targetRate:number,goal:Profile['goal']){
 const sorted=[...weights].sort((a,b)=>a.date.localeCompare(b.date));if(sorted.length<14)return null;
 const recent=sorted.slice(-14);const mean=(a:typeof recent)=>a.reduce((s,v)=>s+v.weight,0)/a.length;
 const observed=mean(recent.slice(7))-mean(recent.slice(0,7));const expected=goal==='cut'?-targetRate:goal==='bulk'?targetRate:0;
 return {observed,expected,change:Math.abs(observed-expected)<.15?0:observed>expected?-100:100};
}
