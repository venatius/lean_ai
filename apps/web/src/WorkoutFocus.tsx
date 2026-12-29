import {useRef,useState} from 'react';
import {ChevronLeft,ChevronRight,Info} from 'lucide-react';
import {SetLogSchema,type Exercise,type PlannedExercise,type SetLog,type WorkoutPlan} from '@lean/shared';
import {useApp} from './store';
import {AsyncForm,Card,Field,Modal,Notice,num,str} from './ui';
import {dateFromInput,localDateTime,now,uid} from './model';
import type {Session} from './model';
import {ExerciseImage} from './ExerciseImage';
import {loadLabel,readableTitle,warningText} from './WorkoutInsights';
import {workoutFocusValues} from './workoutFocusValues';

export function WorkoutFocus({plan,session,onExit,onFinish}:{plan:WorkoutPlan;session:Session;onExit:()=>void;onFinish:()=>void}){
 const a=useApp(),[index,setIndex]=useState(0);
 const items=plan.exercises,position=Math.min(index,Math.max(0,items.length-1)),planned=items[position];
 const exercises=[...a.workout.exercises,...a.snapshot.exercises],exercise=exercises.find(e=>e.id===planned?.exerciseId);
 return <Card className="workout-focus"><div className="focus-navigation"><button className="secondary" onClick={onExit}><ChevronLeft size={18}/>Plan overview</button><span>{items.length?position+1:0} / {items.length} exercises</span><button className="secondary" onClick={onFinish}>Finish workout</button></div>{!planned||!exercise?<Notice error>This exercise is unavailable. Return to the plan overview to review your equipment or choose a replacement.</Notice>:<FocusLogger key={`${session.id}:${planned.id}:${exercise.id}`} exercise={exercise} planned={planned} session={session} onFinish={onFinish} nextName={exercises.find(e=>e.id===items[position+1]?.exerciseId)?.name}/>}<div className="focus-exercise-navigation"><button disabled={position===0} onClick={()=>setIndex(position-1)}><ChevronLeft size={18}/>Previous exercise</button><button disabled={position>=items.length-1} onClick={()=>setIndex(position+1)}>Next exercise<ChevronRight size={18}/></button></div></Card>;
}

function Stepper({name,label,value,setValue,min,max,buttonIncrement=1,inputStep=1,disabled=false}:{name:string;label:string;value:string;setValue:(v:string)=>void;min:number;max:number;buttonIncrement?:number;inputStep?:number;disabled?:boolean}){
 const change=(direction:number)=>setValue(String(Math.max(min,Math.min(max,Math.round(((Number(value)||0)+direction*buttonIncrement)*100)/100))));
 return <div className="field"><span>{label}</span><div className="workout-stepper"><button type="button" className="stepper-button" aria-label={`Decrease ${label}`} disabled={disabled||Number(value)<=min} onClick={()=>change(-1)}>−</button><input aria-label={label} name={name} type="number" min={min} max={max} step={inputStep} required disabled={disabled} value={value} onChange={e=>setValue(e.target.value)}/><button type="button" className="stepper-button" aria-label={`Increase ${label}`} disabled={disabled||Number(value)>=max} onClick={()=>change(1)}>+</button></div></div>;
}

function FocusLogger({exercise,planned,session,nextName,onFinish}:{exercise:Exercise;planned:PlannedExercise;session:Session;nextName?:string;onFinish:()=>void}){
 const a=useApp(),initial=workoutFocusValues(exercise,planned,a.snapshot.sets,a.equipment);
 const [weight,setWeight]=useState(String(initial.weight)),[amount,setAmount]=useState(String(exercise.tracking==='seconds'?initial.seconds:initial.reps)),[rpe,setRpe]=useState(''),[cues,setCues]=useState(false);
 const [restStarted,setRestStarted]=useState<number|null>(a.timer.end?Date.now():null),dateEdited=useRef(false);
 const logged=a.snapshot.sets.filter(x=>x.workoutId===session.id&&x.exerciseId===exercise.id),working=logged.filter(x=>!x.warmup).length,timed=exercise.tracking==='seconds';
 const remaining=a.timer.end?Math.max(0,Math.ceil((a.timer.end-Date.now())/1000)):0;
 const total=a.timer.end&&restStarted?Math.max(1,Math.ceil((a.timer.end-restStarted)/1000)):planned.restSeconds;
 const previous=initial.previous;
 return <><div className="focus-title"><div><h2>{exercise.name}</h2><p>Set {working+1} of {planned.sets} planned · {timed?`${planned.durationSeconds??30} seconds`:`${planned.reps} reps`}</p></div><button className="icon-button" aria-label={`Exercise cues for ${exercise.name}`} onClick={()=>setCues(true)}><Info size={20}/></button></div>{previous&&<p className="focus-previous">Last time: {loadLabel(previous.weightKg,exercise.loadType)} · {previous.durationSeconds?`${previous.durationSeconds} seconds`:`${previous.reps} reps`} · RPE {previous.rpe}</p>}
 {!a.workout.isFeasible(exercise,a.equipment)&&<Notice error>This exercise is unavailable with your current equipment. Review the plan before logging.</Notice>}
 <AsyncForm className="focus-log-form" label="Log set & start rest" onSubmit={async f=>{
  const current=(await a.data.list<Session>('workout')).find(x=>x.id===session.id);
  if(!current||current.endedAt)throw Error('This workout is no longer active. Reopen your workout.');
  const log=SetLogSchema.parse({id:uid(),workoutId:session.id,exerciseId:exercise.id,pattern:exercise.pattern,equipmentId:a.equipment.id,weightKg:exercise.loadType==='bodyweight'?0:num(f,'weight'),reps:timed?1:num(f,'reps'),durationSeconds:timed?num(f,'seconds'):undefined,rpe:num(f,'rpe'),warmup:f.has('warmup'),notes:str(f,'notes'),occurredAt:focusOccurredAt(str(f,'date'),dateEdited.current)});
  if(exercise.loadType==='per_dumbbell'&&a.equipment.id==='HOME'&&log.weightKg>Math.min(12,a.equipment.dumbbellMaxKg))throw Error('Load exceeds your at-home per-hand limit.');
  if(!a.workout.isFeasible(exercise,a.equipment))throw Error('This exercise is unavailable with your current equipment. Review the plan.');
  await a.save('set',log);setRestStarted(Date.now());a.timer.start(planned.restSeconds);a.notify('Set saved. Rest timer started.');
 }}><div className="focus-stepper-grid"><Stepper name="weight" label={`Load · kg${exercise.loadType==='per_dumbbell'?' per hand':''}`} value={weight} setValue={setWeight} min={0} max={initial.maximum} inputStep={0.1} buttonIncrement={exercise.loadType==='per_dumbbell'?a.equipment.dumbbellStepKg:.5} disabled={exercise.loadType==='bodyweight'}/><Stepper name={timed?'seconds':'reps'} label={timed?'Duration · seconds':'Reps'} value={amount} setValue={setAmount} min={1} max={timed?3600:100}/></div><fieldset className="focus-effort"><legend>Effort · RPE 1–10</legend><div className="rpe-chips">{[6,7,8,9,10].map(value=><button type="button" key={value} aria-pressed={Number(rpe)===value} onClick={()=>setRpe(String(value))}>{value}</button>)}</div><Field label="RPE · precise value"><input name="rpe" type="number" min="1" max="10" step="0.5" required value={rpe} onChange={e=>setRpe(e.target.value)}/></Field></fieldset><details className="focus-more"><summary>More options</summary><Field label="Date & time"><input type="datetime-local" name="date" defaultValue={localDateTime()} onChange={()=>{dateEdited.current=true}} required/></Field><label className="check"><input name="warmup" type="checkbox"/>Warm-up set</label><Field label="Set notes"><textarea name="notes" maxLength={2000}/></Field></details></AsyncForm>
 <footer className="focus-rest-footer">{remaining>0?<><div className="focus-rest-ring" role="timer" aria-label={`Rest timer: ${Math.floor(remaining/60)} minutes ${remaining%60} seconds remaining`}><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="3" opacity=".2"/><circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray={`${Math.min(1,remaining/Math.max(1,total))*175.93} 175.93`}/></svg><strong>{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</strong></div><span>Rest between sets · keep Lean open</span><button type="button" onClick={()=>a.timer.stop()}>Stop rest</button></>:<span>Ready when you are. Your sets are saved individually.</span>}<p className="fine-print">Timer alerts need Lean open; background alerts are not guaranteed.</p><p>{nextName?`Next: ${nextName}`:'Last exercise in this plan.'}</p>{!nextName&&<button type="button" className="secondary" onClick={onFinish}>Review & finish</button>}</footer>
 {logged.length>0&&<details className="focus-logged"><summary>{logged.length} saved {logged.length===1?'set':'sets'} for this exercise</summary>{logged.map((log,i)=><div className="logged-set" key={log.id}>Set {i+1} · {log.durationSeconds?`${log.durationSeconds}s`:`${log.reps} reps`} · {loadLabel(log.weightKg,exercise.loadType)} · RPE {log.rpe}{log.warmup?' · warm-up':''}</div>)}</details>}
 {cues&&<Modal title={`${exercise.name} · cues`} onClose={()=>setCues(false)}>{exercise.imageUrl&&<ExerciseImage url={exercise.imageUrl} name={exercise.name}/>}<ol>{exercise.instructions.map((line,i)=><li key={i}>{line}</li>)}</ol><p className="fine-print">{exercise.source}. Reference images may be unavailable offline.</p>{a.workout.isFeasible(exercise,a.equipment)&&<p>{a.workout.suggestProgression(exercise,a.snapshot.sets,a.equipment).note}</p>}{planned.notes&&<Notice>{warningText(planned.notes,a.equipment)}</Notice>}</Modal>}</>;
}

export function WorkoutFinishReview({session,logs,exercises,onClose,onConfirm}:{session:Session;logs:SetLog[];exercises:Exercise[];onClose:()=>void;onConfirm:()=>Promise<void>}){
 return <Modal title="Finish this workout?" onClose={onClose}><p>{logs.length} {logs.length===1?'set saved':'sets saved'} · {logs.filter(x=>!x.warmup).length} working · {logs.filter(x=>x.warmup).length} warm-up</p><p>{readableTitle(session.name)}. Finishing retains every saved set and stops your rest timer.</p>{logs.length?<ul className="finish-set-review">{logs.map((log,i)=><li key={log.id}>{i+1}. {exercises.find(e=>e.id===log.exerciseId)?.name??'Unavailable exercise'} · {log.durationSeconds?`${log.durationSeconds} seconds`:`${log.reps} reps`} · {log.weightKg} kg · RPE {log.rpe}{log.warmup?' · warm-up':''}</li>)}</ul>:<Notice>No sets have been saved in this workout.</Notice>}<AsyncForm label="Confirm finish workout" onSubmit={onConfirm}><p className="fine-print">Only confirm when you are ready to end this session.</p></AsyncForm><button className="secondary full" onClick={onClose}>Keep training</button></Modal>;
}

/** Untouched logging means now; explicitly edited dates keep their exact local-time meaning. */
export function focusOccurredAt(input:string,edited:boolean,current=now()){
 const chosen=dateFromInput(input);
 return edited?chosen:current;
}