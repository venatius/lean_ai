import { ExerciseSchema, MUSCLES, SetLogSchema, type AvatarAPI, type Muscle, type MuscleState } from '@lean/shared';
export { MuscleAvatar } from './MuscleAvatar';
export type { MuscleAvatarProps } from './MuscleAvatar';

const HOUR = 3600000;
// Heuristic full-decay windows, not physiological measurements.
export const RECOVERY_HOURS: Record<Muscle, number> = {
 chest:72, front_delts:48, side_delts:48, rear_delts:48, biceps:48,
 triceps:48, forearms:48, abs:48, obliques:48, quads:72, calves:48,
 traps:60, lats:72, mid_back:60, lower_back:72, glutes:72, hamstrings:72, adductors:60,
};
function finiteNonnegative(value:number,name:string) {
 if(!Number.isFinite(value)||value<0) throw new RangeError(`${name} must be finite and nonnegative`);
}
const residual=(dose:number,hours:number,window:number)=>dose*Math.max(0,1-hours/window);
const percent=(fatigue:number)=>100*(1-Math.min(1,fatigue/8));
export const avatar:AvatarAPI = {
 recoveryPercent(sets,intensity,hours) {
  finiteNonnegative(sets,'sets'); finiteNonnegative(intensity,'intensity'); finiteNonnegative(hours,'hours');
  if(intensity>1) throw new RangeError('intensity must be between 0 and 1');
  return percent(residual(sets*intensity,hours,60));
 },
 muscleStates(logs,exercises,now=new Date()) {
  if(!Number.isFinite(now.getTime())) throw new RangeError('Invalid current date');
  const catalog=new Map(exercises.map(raw=>{const ex=ExerciseSchema.parse(raw);return [ex.id,ex] as const;}));
  if(catalog.size!==exercises.length) throw new Error('Duplicate exercise IDs');
  // Nothing older than two weeks can change this week's sets or recovery, so years of history cost nothing.
  const since=now.getTime()-14*24*HOUR,validated=logs.filter(raw=>!(Date.parse(raw.occurredAt)<since)).map(raw=>SetLogSchema.parse(raw));
  const ids=new Set<string>();
  const week=new Date(now);week.setHours(0,0,0,0);week.setDate(week.getDate()-((week.getDay()+6)%7));
  const contributions = Object.fromEntries(MUSCLES.map(m=>[m,[] as {dose:number;age:number}[]])) as Record<Muscle,{dose:number;age:number}[]>;
  const weekly=Object.fromEntries(MUSCLES.map(m=>[m,0])) as Record<Muscle,number>;
  for(const log of validated) {
   if(ids.has(log.id)) throw new Error('Duplicate set IDs; supply projected logs');ids.add(log.id);
   const timestamp=Date.parse(log.occurredAt);
   if(log.warmup||timestamp>now.getTime()) continue;
   const ex=catalog.get(log.exerciseId);if(!ex) continue;
   if(ex.tracking==='seconds' && !log.durationSeconds) throw new Error('Timed set requires durationSeconds');
   // RPE supplies effort; the placeholder rep count on a timed hold never supplies intensity.
   const intensity=log.rpe/10;
   const primary=new Set(ex.primaryMuscles);
   const muscles=new Set([...ex.primaryMuscles,...ex.secondaryMuscles]);
   for(const muscle of muscles) {
    const fraction=primary.has(muscle)?1:0.5;
    if(timestamp>=week.getTime() && log.rpe>=6) weekly[muscle]+=fraction;
    contributions[muscle].push({dose:fraction*intensity,age:(now.getTime()-timestamp)/HOUR});
   }
  }
  return MUSCLES.map(muscle=>{
   const window=RECOVERY_HOURS[muscle], parts=contributions[muscle];
   const fatigue=parts.reduce((sum,p)=>sum+residual(p.dose,p.age,window),0);
   const recoveryPercent=percent(fatigue);
   // Fresh means at least 90% estimated recovery. Solve the same aggregated model.
   let low=0,high=window;
   if(fatigue>0.8) for(let i=0;i<32;i++) {const mid=(low+high)/2;const f=parts.reduce((s,p)=>s+residual(p.dose,p.age+mid,window),0);if(f>0.8)low=mid;else high=mid;}
   return {muscle,weeklySets:weekly[muscle],recoveryPercent,hoursRemaining:fatigue>0.8?high:0,state:recoveryPercent>=90?'fresh':recoveryPercent>=50?'recovering':'fatigued'} satisfies MuscleState;
  });
 },
};
