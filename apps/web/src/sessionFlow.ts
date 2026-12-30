import type { EquipmentProfile, Exercise, Profile, SetLog, WorkoutAPI, WorkoutPlan } from '@lean/shared';
import { dayKey, now, today, uid, type Session, type Snapshot } from './model';
import { planTuning } from './planTools';
import { readinessPlan } from './readiness';

type Saver={save:(kind:'workout',value:Session)=>Promise<void>};
export async function startSession(a:Saver,plan:WorkoutPlan):Promise<Session> {
 const session:Session={id:uid(),name:plan.name,planId:plan.id,startedAt:now()};
 await a.save('workout',session);
 return session;
}
/** The next session in the split. Only today's check-in counts: an old one says nothing about today. */
export function nextPlan(workout:WorkoutAPI,profile:Profile,equipment:EquipmentProfile,s:Pick<Snapshot,'settings'|'sets'|'readiness'>,finished:number):WorkoutPlan {
 const readiness=[...s.readiness].filter(x=>today(x.occurredAt)).sort((x,y)=>y.occurredAt.localeCompare(x.occurredAt))[0];
 const plan=workout.generatePlan(profile,equipment,{...planTuning(s.settings),history:s.sets,dayIndex:finished%profile.daysPerWeek,week:1+Math.floor(finished/profile.daysPerWeek)}),factor=readiness?workout.readinessFactor(readiness):1;
 // Marked as today's, so the usual sets come back tomorrow.
 return factor<1?readinessPlan(plan,factor,dayKey(),profile.sessionMinutes):plan;
}
/** How far through the split someone is: one past the last planned session they finished, so deleting an old workout never repeats a day. */
export function sessionsDone(sessions:Session[],daysPerWeek:number):number {
 const finished=sessions.filter(x=>x.endedAt&&!x.partial).sort((x,y)=>y.startedAt.localeCompare(x.startedAt)),at=finished.findIndex(x=>planPlace.test(x.planId??''));
 if(at<0)return finished.length;
 const [,week,day]=finished[at].planId!.match(planPlace)!;
 return Number(day)<daysPerWeek?(Number(week)-1)*daysPerWeek+Number(day)+1+at:finished.length;
}
const planPlace=/^plan-(?:HOME|GYM)-(\d+)-(\d+)$/;
/** Plans people built or loaded themselves stay put; only generated ones roll forward or carry a fresh step up in load. */
export const isGeneratedPlan=(plan:WorkoutPlan)=>/^plan-(HOME|GYM)-\d+-\d+$/.test(plan.id);
export type Best={exerciseId:string;name:string;text:string};
export type SessionSummary={sets:number;reps:number;exercises:number;minutes:number|null;bests:Best[];firsts:number};
export function sessionSummary(session:Session,sets:SetLog[],exercises:Exercise[],estimated1RM:WorkoutAPI['estimated1RM'],endedAt=now()):SessionSummary {
 const working=sets.filter(x=>!x.warmup),own=working.filter(x=>x.workoutId===session.id),bests:Best[]=[];let firsts=0;
 const score=(x:SetLog)=>x.durationSeconds?x.durationSeconds*Math.max(1,x.weightKg):x.weightKg>0?estimated1RM(x.weightKg,x.reps):x.reps;
 const top=(rows:SetLog[])=>rows.reduce((best,x)=>score(x)>score(best)?x:best);
 for(const id of new Set(own.map(x=>x.exerciseId))){
  const mine=top(own.filter(x=>x.exerciseId===id));
  // Compare like with like: same equipment, and loaded sets only with loaded sets.
  const earlier=working.filter(x=>x.exerciseId===id&&x.workoutId!==session.id&&x.equipmentId===mine.equipmentId&&x.occurredAt<mine.occurredAt&&(x.weightKg>0)===(mine.weightKg>0)&&!!x.durationSeconds===!!mine.durationSeconds);
  if(!earlier.length){firsts++;continue}
  if(score(mine)<=score(top(earlier))+1e-9)continue;
  const amount=mine.durationSeconds?`${mine.durationSeconds} seconds`:`${mine.reps} ${mine.reps===1?'rep':'reps'}`;
  bests.push({exerciseId:id,name:exercises.find(e=>e.id===id)?.name??'Exercise',text:mine.weightKg>0?`${mine.weightKg} kg × ${amount}`:amount});
 }
 const minutes=Math.round((Date.parse(endedAt)-Date.parse(session.startedAt))/60000);
 // Backdated or forgotten sessions have no meaningful length.
 return {sets:own.length,reps:own.filter(x=>!x.durationSeconds).reduce((n,x)=>n+x.reps,0),exercises:new Set(own.map(x=>x.exerciseId)).size,minutes:minutes>=1&&minutes<=240?minutes:null,bests,firsts};
}
export const workingSets=(sets:SetLog[],sessionId:string|undefined,exerciseId:string)=>sets.filter(x=>x.workoutId===sessionId&&x.exerciseId===exerciseId&&!x.warmup);
/** First exercise with planned sets left, searching onward from a position and wrapping round. */
export function nextUnfinished(plan:WorkoutPlan,sets:SetLog[],sessionId:string,from=0):number {
 const n=plan.exercises.length;
 for(let i=0;i<n;i++){const at=(from+i)%n,p=plan.exercises[at];if(workingSets(sets,sessionId,p.exerciseId).length<p.sets)return at}
 return -1;
}
/** Half of the planned sets is enough to count as the session. A plan with no sets counts whatever was done. */
export const isPartial=(working:number,planned=0)=>planned>0&&working*2<planned;
/** The last workout, when it was left partly done within the past week and its plan still suits this place. */
export function unfinished(s:Pick<Snapshot,'sessions'|'plans'>,place:string,at=new Date()):Session|undefined {
 if(s.sessions.some(x=>!x.endedAt))return undefined;
 const last=[...s.sessions].sort((x,y)=>y.startedAt.localeCompare(x.startedAt))[0];
 return last?.partial&&at.getTime()-Date.parse(last.startedAt)<7*864e5&&s.plans.some(p=>p.id===last.planId&&p.equipmentId===place)?last:undefined;
}
/** Opens it again with its sets. On a later day it becomes that day's workout, because that is when it gets finished. */
export async function carryOn(a:Saver,{endedAt:_ended,partial:_partial,...session}:Session):Promise<void> {
 await a.save('workout',{...session,startedAt:today(session.startedAt)?session.startedAt:now()});
}
export const trainedToday=(s:Pick<Snapshot,'sessions'>)=>s.sessions.filter(x=>x.endedAt&&dayKey(x.startedAt)===dayKey());
