import type { Exercise, Profile, Readiness, SetLog } from '@lean/shared';
import { estimated1RM } from './index';

export type PlanSuggestion={id:string;title:string;reason:string;change:{type:'rest_exercise';exerciseId:string}|{type:'easy_week'}|{type:'days_per_week';days:number}|{type:'none'}};
type Session={startedAt:string;endedAt?:string};
const DAY=86400000;
const mean=(rows:number[])=>rows.reduce((a,b)=>a+b,0)/rows.length;
/** Best working-set score per session, oldest first. */
export function exerciseTrend(exerciseId:string,sets:SetLog[]):{at:string;score:number}[] {
 const sessions=new Map<string,{at:string;score:number}>();
 for(const log of sets.filter(x=>x.exerciseId===exerciseId&&!x.warmup)){
  const score=log.durationSeconds??(log.weightKg>0?estimated1RM(log.weightKg,log.reps):log.reps),old=sessions.get(log.workoutId);
  sessions.set(log.workoutId,{at:old&&old.at>log.occurredAt?old.at:log.occurredAt,score:Math.max(old?.score??0,score)});
 }
 return [...sessions.values()].sort((a,b)=>a.at.localeCompare(b.at));
}
/** Suggestions from the user's own records. Nothing here is applied without approval. */
export function reviewTraining(input:{profile:Profile;sets:SetLog[];sessions:Session[];readiness:Readiness[];exercises:Exercise[];resting?:string[];easy?:boolean;at?:Date}):PlanSuggestion[] {
 const at=input.at??new Date(),now=at.getTime(),out:PlanSuggestion[]=[],resting=new Set(input.resting??[]);
 const sets=input.sets.filter(x=>Date.parse(x.occurredAt)<=now);
 const checks=input.readiness.filter(x=>now-Date.parse(x.occurredAt)<=7*DAY&&Date.parse(x.occurredAt)<=now).sort((a,b)=>b.occurredAt.localeCompare(a.occurredAt)).slice(0,3);
 if(!input.easy&&checks.length===3&&(mean(checks.map(x=>x.soreness))>=4||mean(checks.map(x=>x.energy))<=2||mean(checks.map(x=>x.sleepHours))<5.5))
  out.push({id:'easy',title:'Take an easier week',reason:'Your last three check-ins show high soreness, low energy or short sleep. Fewer sets now will help you train well next week.',change:{type:'easy_week'}});
 for(const id of [...new Set(sets.map(x=>x.exerciseId))]){
  if(resting.has(id))continue;
  const exercise=input.exercises.find(x=>x.id===id),trend=exerciseTrend(id,sets);
  if(!exercise||trend.length<5||now-Date.parse(trend.at(-1)!.at)>28*DAY)continue;
  const before=Math.max(...trend.slice(0,-4).map(x=>x.score)),recent=Math.max(...trend.slice(-4).map(x=>x.score));
  if(recent<=before) out.push({id:`rest-${id}`,title:`Swap out ${exercise.name} for six weeks`,reason:'No improvement in your last four sessions with it. A similar exercise can restart progress, and your history stays.',change:{type:'rest_exercise',exerciseId:id}});
 }
 const done=input.sessions.filter(x=>x.endedAt&&Date.parse(x.startedAt)<=now),first=done.length?Math.min(...done.map(x=>Date.parse(x.startedAt))):now;
 if(now-first>=28*DAY){
  const perWeek=done.filter(x=>now-Date.parse(x.startedAt)<28*DAY).length/4,planned=input.profile.daysPerWeek;
  if(perWeek<=planned-1.5&&planned>2) out.push({id:'days',title:`Plan ${Math.max(2,Math.ceil(perWeek))} strength days a week`,reason:`You averaged ${perWeek.toFixed(1)} of ${planned} planned sessions over four weeks. A plan you can finish covers every muscle better.`,change:{type:'days_per_week',days:Math.max(2,Math.ceil(perWeek))}});
 }
 const recent=sets.filter(x=>!x.warmup&&now-Date.parse(x.occurredAt)<=14*DAY);
 if(recent.length>=12&&mean(recent.map(x=>x.rpe))<6) out.push({id:'effort',title:'Push your working sets a little closer',reason:`Your sets average ${mean(recent.map(x=>x.rpe)).toFixed(1)} out of 10 for effort. Finishing with one to three good reps left, about 7–9, gives muscle a clearer reason to grow.`,change:{type:'none'}});
 return out.slice(0,4);
}
