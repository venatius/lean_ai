import { activityInfo, buildWeek, DEFAULT_PREFERENCES, focusMuscles, nextActivity, type ActivityLog, type ActivityTarget, type WeekItem } from '@lean/workout';
import { DEFAULT_MEAL_PREFERENCES, type PlannedMeal, type Meal } from '@lean/food';
import type { ActivityType, Profile, Settings, TrainingPreferences } from '@lean/shared';
import { dayKey, type Cardio, type SavedMeal, type Session, type Snapshot } from './model';
import { weekKey } from './metrics';

export { focusMuscles };
export const trainingPreferences=(settings:Settings):TrainingPreferences=>settings.trainingPreferences??DEFAULT_PREFERENCES;
export const mealPreferences=(settings:Settings)=>settings.mealPreferences??DEFAULT_MEAL_PREFERENCES;
/** Options for the plan generator that come from approved preferences. */
export function planTuning(settings:Settings,today=dayKey()){
 const p=trainingPreferences(settings);
 return {restSeconds:settings.restSeconds,focus:p.focus,avoid:p.restingExercises.filter(x=>x.until>=today).map(x=>x.id),easy:!!p.easyUntil&&p.easyUntil>=today};
}
/** Earlier logs only have a typed name, so recognise the obvious ones. */
export function activityType(row:Cardio):ActivityType|'mobility' {
 if(row.type)return row.type;
 const name=row.name.toLowerCase();
 return /run|jog/.test(name)?'run':/swim/.test(name)?'swim':/cycl|bike/.test(name)?'cycle':/walk/.test(name)?'walk':/paddle.?board|\bsup\b/.test(name)?'paddleboard':/padel|paddle/.test(name)?'padel':/hik/.test(name)?'hike':/tennis/.test(name)?'tennis':/football|soccer/.test(name)?'football':/basketball/.test(name)?'basketball':/row/.test(name)?'row':'other';
}
export const activityLogs=(rows:Cardio[]):ActivityLog[]=>rows.map(x=>({type:activityType(x),minutes:x.minutes,distanceKm:x.distanceKm,effort:x.effort,occurredAt:x.occurredAt}));
export const mobilityDone=(rows:Cardio[])=>rows.filter(x=>activityType(x)==='mobility').length;
export const amountLabel=(x:ActivityTarget)=>x.distanceKm!==undefined?`${x.distanceKm} km`:`${x.minutes} min`;
export type WeekView={date:string;isToday:boolean;isPast:boolean;items:{item:WeekItem;done:boolean;label:string;detail:string}[]}[];
/** The day this person set Lean up. Nothing before it was ever planned or missed. */
const joinedDay=(profile:Profile)=>{const d=new Date(profile.createdAt);return Number.isNaN(d.getTime())?'':dayKey(d)};
/** This Monday-to-Sunday plan with what was actually logged on each day. */
export function weekView(s:Pick<Snapshot,'settings'|'sessions'|'cardio'>,profile:Profile,at=new Date()):WeekView {
 const preferences=trainingPreferences(s.settings),monday=new Date(`${weekKey(at)}T12:00`),today=dayKey(at),logs=activityLogs(s.cardio);
 const joined=joinedDay(profile);
 const week:WeekView=buildWeek(profile,preferences).map(day=>{
  const d=new Date(monday);d.setDate(d.getDate()+day.weekday);const date=dayKey(d);
  const ended=s.sessions.filter((x:Session)=>x.endedAt&&dayKey(x.startedAt)===date),strength=ended.filter(x=>!x.partial).length,moves=s.cardio.filter(x=>dayKey(x.occurredAt)===date).map(activityType);
  return {date,isToday:date===today,isPast:date<today,items:(date<joined?[]:day.items).map(item=>{
   if(item.kind==='strength')return {item,done:strength>0,label:'Strength',detail:!strength&&ended.length?'Partly done':`up to ${profile.sessionMinutes} min`};
   if(item.kind==='mobility')return {item,done:moves.includes('mobility'),label:'Mobility',detail:`${preferences.mobilityMinutes} min`};
   return {item,done:moves.includes(item.type),label:activityInfo[item.type].label,detail:amountLabel(nextActivity(item.type,logs,at))};
  })};
 });
 // Training on another day moves the session: show it where it happened and clear one open slot.
 const same=(a:WeekItem,b:WeekItem)=>a.kind===b.kind&&(a.kind!=='activity'||b.kind!=='activity'||a.type===b.type);
 for(const day of week){
  const extras:WeekView[number]['items']=[];
  const add=(item:WeekItem,label:string,detail:string)=>{if(!day.items.some(x=>same(x.item,item)))extras.push({item,label,detail,done:true})};
  if(s.sessions.some(x=>x.endedAt&&!x.partial&&dayKey(x.startedAt)===day.date))add({kind:'strength',session:0,legs:false},'Strength','Moved here');
  for(const type of new Set(s.cardio.filter(x=>dayKey(x.occurredAt)===day.date).map(activityType)))if(type==='mobility')add({kind:'mobility'},'Mobility','Extra');else add({kind:'activity',type},activityInfo[type].label,'Logged');
  for(const extra of extras){
   const open=week.filter(d=>d.items.some(x=>!x.done&&same(x.item,extra.item))),slot=open.find(d=>d.isPast)??open.at(-1);
   if(slot)slot.items.splice(slot.items.findIndex(x=>!x.done&&same(x.item,extra.item)),1);
   day.items.push(extra);
  }
 }
 return week;
}
type WeekLogs=Pick<Snapshot,'sessions'|'cardio'>;
/** Counts sessions, not weekdays, so moving a workout to another day still counts. */
export function weekProgress(s:WeekLogs,settings:Settings,profile:Profile,week=weekKey()){
 const p=trainingPreferences(settings),joined=joinedDay(profile),monday=new Date(`${week}T12:00`);
 // Someone who joins midweek is only asked for what was still possible that week.
 const left=joined&&weekKey(new Date(`${joined}T12:00`))===week?buildWeek(profile,p).filter(day=>{const d=new Date(monday);d.setDate(d.getDate()+day.weekday);return dayKey(d)>=joined}).flatMap(day=>day.items):null;
 const goalFor=(usual:number,match:(x:WeekItem)=>boolean)=>left?left.filter(match).length:usual;
 const inWeek=(date:string)=>weekKey(new Date(date))===week;
 const cardio=s.cardio.filter(x=>inWeek(x.occurredAt)).map(activityType);
 const parts=[{label:'Strength',done:s.sessions.filter(x=>x.endedAt&&!x.partial&&inWeek(x.startedAt)).length,goal:goalFor(profile.daysPerWeek,x=>x.kind==='strength')},
  ...p.activities.map(x=>({label:activityInfo[x.type].label,done:cardio.filter(t=>t===x.type).length,goal:goalFor(x.perWeek,i=>i.kind==='activity'&&i.type===x.type)})),
  {label:'Mobility',done:cardio.filter(t=>t==='mobility').length,goal:goalFor(p.mobilityDays,x=>x.kind==='mobility')}].filter(x=>x.goal>0);
 const goal=parts.reduce((n,x)=>n+x.goal,0),done=parts.reduce((n,x)=>n+Math.min(x.goal,x.done),0);
 return {parts,goal,done,percent:goal?done/goal*100:0};
}
/** Weeks in a row at 70% or more. Rest days never break it, and an unfinished week is not a loss. */
export function consistentWeeks(s:WeekLogs,settings:Settings,profile:Profile,at=new Date()):number {
 const cursor=new Date(`${weekKey(at)}T12:00`);let count=weekProgress(s,settings,profile,dayKey(cursor)).percent>=70?1:0;
 for(let i=0;i<260;i++){cursor.setDate(cursor.getDate()-7);if(weekProgress(s,settings,profile,dayKey(cursor)).percent<70)break;count++}
 return count;
}
export const mealPlanId=(date:string)=>`mealplan:${date}`;
export type MealPlan=SavedMeal&{plan:PlannedMeal[];target?:{kcal:number;protein:number}};
export const isMealPlan=(x:SavedMeal):x is MealPlan=>x.id.startsWith('mealplan:');
export const mealPlanFor=(rows:SavedMeal[],date=dayKey())=>rows.filter(isMealPlan).find(x=>x.id===mealPlanId(date));
export const shiftDay=(date:string,days:number)=>{const d=new Date(`${date}T12:00`);d.setDate(d.getDate()+days);return dayKey(d)};
/** The meals still to come today: not eaten yet, whatever was eaten, and not from earlier in the day. */
export function mealsLeft(slots:Meal[],eaten:Meal[],hour=new Date().getHours()):number[] {
 const done=[...eaten];
 return slots.flatMap((meal,i)=>{
  const at=done.indexOf(meal);
  if(at>=0){if(meal==='Snack')done.splice(at,1);return []}
  return meal==='Breakfast'&&hour>=11||meal==='Lunch'&&hour>=16?[]:[i];
 });
}
