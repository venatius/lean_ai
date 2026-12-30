import { useState } from 'react';
import { SetLogSchema, type Exercise, type SetLog } from '@lean/shared';
import { useApp } from './store';
import { AsyncForm, Field, Modal, num } from './ui';
import { isGeneratedPlan, nextPlan, sessionsDone } from './sessionFlow';
import { now } from './model';
import { readableTitle } from './WorkoutInsights';

export const setText=(x:SetLog)=>`${x.weightKg>0?`${x.weightKg} kg × `:''}${x.durationSeconds?`${x.durationSeconds} s`:`${x.reps} reps`} · RPE ${x.rpe}${x.warmup?' · warm-up':''}`;

/** Fix a set that was saved wrong, during the workout or long after it. */
export function SetEditor({log,exercise,onDone,onRemoved}:{log:SetLog;exercise?:Exercise;onDone:()=>void;onRemoved?:()=>void}){
 const a=useApp(),timed=!!log.durationSeconds,bodyweight=exercise?.loadType==='bodyweight';
 return <><AsyncForm label="Save changes" onSubmit={async f=>{const weightKg=bodyweight?0:num(f,'weight');if(!bodyweight&&!(weightKg>0))throw Error('Add the weight you used.');await a.save('set',SetLogSchema.parse({...log,weightKg,reps:timed?1:num(f,'reps'),durationSeconds:timed?num(f,'seconds'):undefined,rpe:num(f,'rpe'),warmup:f.has('warmup')}));a.notify('Set updated.');onDone()}}>
  <div className="form-grid">{!bodyweight&&<Field label={`Load · kg${exercise?.loadType==='per_dumbbell'?' per hand':''}`}><input name="weight" type="number" inputMode="decimal" min="0" max="500" step="0.1" required defaultValue={log.weightKg||''}/></Field>}
   {timed?<Field label="Duration · seconds"><input name="seconds" type="number" inputMode="numeric" min="1" max="3600" required defaultValue={log.durationSeconds}/></Field>:<Field label="Reps"><input name="reps" type="number" inputMode="numeric" min="1" max="100" required defaultValue={log.reps}/></Field>}
   <Field label="Effort · RPE 1 to 10"><input name="rpe" type="number" inputMode="decimal" min="1" max="10" step="0.5" required defaultValue={log.rpe}/></Field></div>
  <label className="check"><input name="warmup" type="checkbox" defaultChecked={log.warmup}/>Warm-up set</label></AsyncForm>
  <button className="danger-button full" onClick={async()=>{try{await a.discard('set',log,'Set removed.');onRemoved?.();onDone()}catch{a.notify('That set could not be removed. Try again.')}}}>Remove this set</button></>;
}

export function PastWorkout({id,exercises,onClose}:{id:string;exercises:Exercise[];onClose:()=>void}){
 const a=useApp(),session=a.snapshot.sessions.find(x=>x.id===id),[editing,setEditing]=useState<string|null>(null),[busy,setBusy]=useState(false),[removed,setRemoved]=useState<SetLog|null>(null);
 const logs=a.snapshot.sets.filter(x=>x.workoutId===id).sort((x,y)=>x.occurredAt.localeCompare(y.occurredAt)),log=logs.find(x=>x.id===editing),find=(key:string)=>exercises.find(e=>e.id===key);
 if(!session)return null;
 // Deleting the latest workout puts its session type back as the next one to do.
 const finished=a.snapshot.sessions.filter(x=>x.endedAt).sort((x,y)=>y.startedAt.localeCompare(x.startedAt)),rewind=finished[0]?.id===id&&!!a.plan&&isGeneratedPlan(a.plan)&&!a.snapshot.sessions.some(x=>!x.endedAt);
 async function removeAll(){
  if(busy||!window.confirm(`Delete this workout and its ${logs.length} ${logs.length===1?'set':'sets'}? It stops counting toward your progress.`))return;
  setBusy(true);
  const before=a.plan,sets=[...logs];
  // Sets first, so a failure half way never leaves sets without their workout.
  try{for(const x of logs)await a.data.remove('set',x.id,a.scope);await a.data.remove('workout',id,a.scope);if(!session!.endedAt)a.timer.stop();if(rewind)await a.save('plan',nextPlan(a.workout,a.profile,a.equipment,{...a.snapshot,sets:a.snapshot.sets.filter(x=>x.workoutId!==id)},sessionsDone(finished.filter(x=>x.id!==id),a.profile.daysPerWeek)));await a.refresh();a.notify('Workout deleted.',async()=>{a.notify('Putting it back…');await a.data.save('workout',id,session!,a.scope);for(const x of sets)await a.data.save('set',x.id,x,a.scope);
   // The newest plan is the current one, so the restored plan has to be newer than the one that replaced it.
   if(rewind&&before)await a.data.save('plan',before.id,{...before,createdAt:now()},a.scope);await a.refresh();a.notify('Put back.')});onClose()}catch{await a.refresh();a.notify('The workout could not be fully deleted. Try again.')}finally{setBusy(false)}
 }
 if(log)return <Modal key={log.id} title={find(log.exerciseId)?.name??'Edit set'} onClose={()=>setEditing(null)}><SetEditor log={log} exercise={find(log.exerciseId)} onDone={()=>setEditing(null)} onRemoved={()=>setRemoved(log)}/></Modal>;
 return <Modal key="workout" title={readableTitle(session.name)} onClose={onClose}><p className="muted">{new Date(session.startedAt).toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'})}. Tap a set to fix it.</p>
  {removed&&<div className="undo-row" role="status"><span>Set removed.</span><button className="secondary" onClick={()=>void a.save('set',removed).then(()=>setRemoved(null)).catch(()=>a.notify('That set could not be put back. Try again.'))}>Undo</button></div>}
  {[...new Set(logs.map(x=>x.exerciseId))].map(key=><div key={key} className="past-exercise"><h3>{find(key)?.name??'Unavailable exercise'}</h3>{logs.filter(x=>x.exerciseId===key).map(x=><button className="list-button" key={x.id} onClick={()=>setEditing(x.id)}><span>{setText(x)}</span><small>Edit</small></button>)}</div>)}
  {!logs.length&&<p className="muted">No sets are saved in this workout.</p>}<button className="danger-button full" disabled={busy} onClick={()=>void removeAll()}>{busy?'Deleting…':'Delete this workout'}</button></Modal>;
}
