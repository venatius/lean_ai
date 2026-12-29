import { useState } from 'react';
import { Check, SlidersHorizontal } from 'lucide-react';
import { activityCalories, activityInfo, activityProblem, nextActivity, reviewTraining, type PlanSuggestion } from '@lean/workout';
import { ACTIVITY_TYPES, TrainingPreferencesSchema, type ActivityType, type TrainingPreferences } from '@lean/shared';
import { useApp } from './store';
import { AsyncForm, Card, Field, Modal, Notice, SectionTitle, num, str } from './ui';
import { dateFromInput, dayKey, localDateTime, now, uid, type Cardio, shortDate } from './model';
import { activityLogs, activityType, amountLabel, planTuning, shiftDay, trainingPreferences, weekProgress, weekView } from './planTools';

const focusLabels:Record<TrainingPreferences['focus'],string>={balanced:'Balanced',lean_athletic:'Lean and athletic',v_taper:'Wider back and shoulders',lower_body:'Legs and glutes'};
const mobilityLabels:Record<TrainingPreferences['mobilityFocus'],string>={full_body:'Full body',posture:'Posture and standing tall',hips:'Hips and legs',upper_body:'Shoulders and back'};
export function WeekPlan({openStrength,openMobility}:{openStrength:()=>void;openMobility:()=>void}){
 const a=useApp(),s=a.snapshot,[tune,setTune]=useState(false),[log,setLog]=useState<ActivityType|null>(null);
 const week=weekView(s,a.profile),progress=weekProgress(s,s.settings,a.profile);
 return <div className="week-layout"><div className="stack">
  {!s.settings.trainingPreferences&&<Card className="tune-card"><h2>Make this week yours</h2><p className="muted">Choose your physique focus, the sports you do and how much mobility you want. Lean then spaces them around your strength days.</p><button className="primary" onClick={()=>setTune(true)}>Tune my plan</button></Card>}
  <Card><SectionTitle title="This week" aside={<button className="text-button" onClick={()=>setTune(true)}><SlidersHorizontal size={16}/>Tune</button>}/>
   <p className="muted">{progress.goal?`${progress.done} of ${progress.goal} sessions done.`:'Your first full week starts Monday.'} Move things around freely. The week counts, not the weekday.</p>
   <ol className="week-days">{week.map(day=><li key={day.date} className={day.isToday?'is-today':''} aria-current={day.isToday?'date':undefined}><div className="week-date"><strong>{new Date(`${day.date}T12:00`).toLocaleDateString(undefined,{weekday:'short'})}</strong><small>{new Date(`${day.date}T12:00`).getDate()}</small></div><div className="week-items">{day.items.length?day.items.map((x,i)=><button key={i} className={`week-item ${x.done?'is-done':''}`} onClick={()=>x.item.kind==='strength'?openStrength():x.item.kind==='mobility'?openMobility():setLog(x.item.type)}><span>{x.done&&<Check size={16} aria-hidden="true"/>}{x.label}{x.done&&<span className="sr-only"> done</span>}</span><small>{x.detail}</small></button>):<p className="muted">Rest and recover</p>}</div></li>)}</ol>
  </Card>
 </div><div className="stack"><PlanReview/><Card><SectionTitle title="Log an activity"/><p className="muted">Pick one to see your next step up.</p><div className="chip-grid">{ACTIVITY_TYPES.map(type=><button key={type} onClick={()=>setLog(type)}>{activityInfo[type].label}</button>)}</div></Card><ActivityHistory/></div>
 {tune&&<Modal title="Tune my plan" onClose={()=>setTune(false)}><TuneForm onDone={()=>setTune(false)}/></Modal>}
 {log&&<Modal title={activityInfo[log].label} onClose={()=>setLog(null)}><ActivityForm type={log} onDone={()=>setLog(null)}/></Modal>}
 </div>;
}
export function ActivityForm({type,onDone,minutes,distanceKm,entry}:{type:ActivityType;onDone:()=>void;minutes?:number;distanceKm?:number;entry?:Cardio}){
 const a=useApp(),effort=entry?.effort??5,target=nextActivity(type,activityLogs(a.snapshot.cardio)),info=activityInfo[type];
 return <>{!entry&&<Notice><strong>Next step: {amountLabel(target)}.</strong> {target.note}</Notice>}<AsyncForm label={entry?'Save changes':'Save activity'} onSubmit={async f=>{
  const row={...entry,id:entry?.id??uid(),name:type==='other'&&str(f,'name')?str(f,'name'):info.label,type,minutes:num(f,'minutes'),distanceKm:info.distance&&str(f,'distance')?num(f,'distance'):undefined,effort:num(f,'effort'),occurredAt:dateFromInput(str(f,'date'))};
  const problem=activityProblem(type,row.minutes,row.distanceKm);if(problem)throw Error(problem);
  await a.save('cardio',row);a.notify(entry?'Activity updated.':`${row.name} saved. About ${activityCalories(type,row.minutes,a.profile.weightKg,row.effort)} kcal above resting.`);onDone()}}>
  {type==='other'&&<Field label="Activity name"><input name="name" maxLength={120} required defaultValue={entry?.name}/></Field>}
  <div className="form-grid"><Field label="Minutes"><input name="minutes" type="number" min="1" max="1440" step="any" defaultValue={entry?.minutes??minutes??target.minutes} required/></Field>{info.distance&&<Field label="Distance · km (optional)"><input name="distance" type="number" min="0.1" max="500" step="any" defaultValue={entry?.distanceKm??distanceKm}/></Field>}</div>
  <Field label="How hard was it?"><select name="effort" defaultValue={effort<=4?3:effort<=6?5:effort<=8?7:9}><option value="3">Easy, could chat</option><option value="5">Moderate, short sentences</option><option value="7">Hard, a few words</option><option value="9">Very hard, near my limit</option></select></Field>
  <Field label="Date & time"><input name="date" type="datetime-local" defaultValue={localDateTime(entry?.occurredAt)} required/></Field>
  <p className="fine-print">Calories are an estimate and are not added to your food target, because your activity level already counts regular exercise.</p>
 </AsyncForm>{entry&&<DeleteActivity id={entry.id} onDone={onDone}/>}</>;
}
function DeleteActivity({id,onDone}:{id:string;onDone:()=>void}){
 const a=useApp();
 return <button className="danger-button full" onClick={async()=>{try{await a.data.remove('cardio',id,a.scope);await a.refresh();a.notify('Removed.');onDone()}catch{a.notify('That could not be removed. Try again.')}}}>Remove this entry</button>;
}
function TuneForm({onDone}:{onDone:()=>void}){
 const a=useApp(),s=a.snapshot,p=trainingPreferences(s.settings),[error,setError]=useState('');
 return <AsyncForm label="Save my week" onSubmit={async f=>{
  setError('');const activities=ACTIVITY_TYPES.map(type=>({type,perWeek:num(f,`activity-${type}`)})).filter(x=>x.perWeek>0);
  if(activities.length>6)throw Error('Choose up to six activities.');
  const total=activities.reduce((n,x)=>n+x.perWeek,0);if(total+a.profile.daysPerWeek>12)throw Error('That is more than 12 sessions a week. Leave room to recover.');
  await a.save('settings',{...s.settings,trainingPreferences:TrainingPreferencesSchema.parse({...p,focus:str(f,'focus'),activities,mobilityDays:num(f,'mobilityDays'),mobilityMinutes:num(f,'mobilityMinutes'),mobilityFocus:str(f,'mobilityFocus')})});
  a.notify('Your week is set. Generate your next workout to use the new focus.');onDone()}}>
  <Field label="Physique focus" hint="Adds sets for these muscles inside your usual session length."><select name="focus" defaultValue={s.settings.trainingPreferences?p.focus:'lean_athletic'}>{Object.entries(focusLabels).map(([id,text])=><option key={id} value={id}>{text}</option>)}</select></Field>
  <fieldset className="activity-counts"><legend>Activities per week</legend>{ACTIVITY_TYPES.filter(x=>x!=='other').map(type=><label key={type}><span>{activityInfo[type].label}</span><select name={`activity-${type}`} defaultValue={p.activities.find(x=>x.type===type)?.perWeek??0}>{[0,1,2,3,4,5,6,7].map(n=><option key={n}>{n}</option>)}</select></label>)}<input type="hidden" name="activity-other" value={p.activities.find(x=>x.type==='other')?.perWeek??0}/></fieldset>
  <Field label="Mobility focus"><select name="mobilityFocus" defaultValue={p.mobilityFocus}>{Object.entries(mobilityLabels).map(([id,text])=><option key={id} value={id}>{text}</option>)}</select></Field>
  <div className="form-grid"><Field label="Mobility days"><input name="mobilityDays" type="number" min="0" max="7" defaultValue={p.mobilityDays} required/></Field><Field label="Minutes each"><input name="mobilityMinutes" type="number" min="5" max="30" defaultValue={p.mobilityMinutes} required/></Field></div>
  {error&&<Notice error>{error}</Notice>}<p className="fine-print">Change strength days and session length in Settings, under Training.</p>
 </AsyncForm>;
}
function PlanReview(){
 const a=useApp(),s=a.snapshot,tuning=planTuning(s.settings),exercises=[...a.workout.exercises,...s.exercises],suggestions=reviewTraining({profile:a.profile,sets:s.sets,sessions:s.sessions,readiness:s.readiness,exercises,resting:tuning.avoid,easy:tuning.easy});
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function approve(x:PlanSuggestion){if(busy)return;setBusy(true);setError('');try{
  const p=trainingPreferences(s.settings),savePreferences=(next:TrainingPreferences)=>a.save('settings',{...s.settings,trainingPreferences:TrainingPreferencesSchema.parse(next)});
  if(x.change.type==='rest_exercise')await savePreferences({...p,restingExercises:[...p.restingExercises.filter(r=>r.until>=dayKey()),{id:x.change.exerciseId,until:shiftDay(dayKey(),42)}]});
  else if(x.change.type==='easy_week')await savePreferences({...p,easyUntil:shiftDay(dayKey(),6)});
  else if(x.change.type==='days_per_week')await a.save('profile',{...a.profile,daysPerWeek:x.change.days});
  a.notify('Approved. Your next generated workout will use it.')}catch(e){setError(e instanceof Error?e.message:'The change could not be saved.')}finally{setBusy(false)}}
 return <Card><SectionTitle title="What your logs suggest"/>{error&&<Notice error>{error}</Notice>}{tuning.easy&&<p className="muted">Easier week active until {shortDate(`${s.settings.trainingPreferences!.easyUntil}T12:00`)}.</p>}{suggestions.length?suggestions.map(x=><div className="suggestion" key={x.id}><h3>{x.title}</h3><p>{x.reason}</p>{x.change.type!=='none'&&<button className="secondary" disabled={busy} onClick={()=>void approve(x)}>Approve</button>}</div>):<p className="muted">{s.sets.length<12?'Log a few workouts and check-ins. Lean looks for plateaus, fatigue and missed sessions, then suggests a change here.':'No changes needed. Keep adding reps, then weight, as each workout suggests.'}</p>}</Card>;
}
function ActivityHistory(){
 const a=useApp(),rows=[...a.snapshot.cardio].sort((x,y)=>y.occurredAt.localeCompare(x.occurredAt)),[all,setAll]=useState(false),[editing,setEditing]=useState<string|null>(null),entry=rows.find(x=>x.id===editing),kind=entry&&activityType(entry);
 return <Card><SectionTitle title="Recent movement"/>{rows.length?rows.slice(0,all?undefined:6).map(x=>{const type=activityType(x);return <button className="list-button" key={x.id} onClick={()=>setEditing(x.id)}><span>{x.name}<small>{shortDate(x.occurredAt)} · {Math.round(x.minutes)} min{x.distanceKm?` · ${x.distanceKm} km`:''}{type!=='mobility'?` · about ${activityCalories(type,x.minutes,a.profile.weightKg,x.effort)} kcal`:''}</small></span><small>Edit</small></button>}):<p className="muted">Runs, swims, matches and stretching sessions appear here.</p>}{rows.length>6&&<button className="secondary full" aria-expanded={all} onClick={()=>setAll(!all)}>{all?'Show fewer':'Show all'}</button>}{entry&&kind&&<Modal title={entry.name} onClose={()=>setEditing(null)}>{kind==='mobility'?<><p className="muted">{Math.round(entry.minutes)} minutes of mobility on {shortDate(entry.occurredAt)}.</p><DeleteActivity id={entry.id} onDone={()=>setEditing(null)}/></>:<ActivityForm type={kind} entry={entry} onDone={()=>setEditing(null)}/>}</Modal>}</Card>;
}
export const newMobilityLog=(name:string,routineId:string,seconds:number)=>({id:uid(),name,type:'mobility' as const,routineId,minutes:Math.max(1,Math.round(seconds/60)),effort:2,occurredAt:now()});
