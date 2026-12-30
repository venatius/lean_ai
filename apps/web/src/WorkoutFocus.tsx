import {useRef,useState} from 'react';
import {Check,ChevronLeft,ChevronRight,Info,Pencil,Trophy} from 'lucide-react';
import {SetLogSchema,type Exercise,type PlannedExercise,type SetLog,type WorkoutPlan} from '@lean/shared';
import {useApp} from './store';
import {AsyncForm,Card,Field,Modal,Notice,num,str} from './ui';
import {dateFromInput,localDateTime,now,uid} from './model';
import type {Session} from './model';
import {SetEditor} from './SetEditor';
import {ExerciseImage} from './ExerciseImage';
import {loadLabel,readableTitle,warningText} from './WorkoutInsights';
import {workoutFocusValues} from './workoutFocusValues';
import { isPartial,isGeneratedPlan,nextUnfinished,workingSets,type SessionSummary} from './sessionFlow';

/** Where someone was, so skipping ahead survives leaving the screen. Losing it only means starting at the first unfinished exercise. */
const positionKey='lean-workout-position';
function savedPosition(id:string):number|null{try{const [session,at]=(localStorage.getItem(positionKey)??'').split('|');return session===id&&/^\d+$/.test(at)?Number(at):null}catch{return null}}
function savePosition(id:string,at:number){try{localStorage.setItem(positionKey,`${id}|${at}`)}catch{/* Private browsing can refuse storage. */}}

export function WorkoutFocus({plan,session,onExit,onFinish}:{plan:WorkoutPlan;session:Session;onExit:()=>void;onFinish:()=>void}){
 const a=useApp(),sets=a.snapshot.sets,items=plan.exercises,last=Math.max(0,items.length-1);
 const [index,setIndex]=useState(()=>{const kept=savedPosition(session.id);return kept!==null&&kept<items.length&&workingSets(sets,session.id,items[kept].exerciseId).length<items[kept].sets?kept:Math.max(0,nextUnfinished(plan,sets,session.id))});
 const position=Math.min(index,last),planned=items[position];
 const exercises=[...a.workout.exercises,...a.snapshot.exercises],find=(id?:string)=>exercises.find(e=>e.id===id),exercise=find(planned?.exerciseId);
 const go=(next:number)=>{setIndex(next);savePosition(session.id,next);window.scrollTo({top:0,behavior:'instant'})};
 /** After the last planned set, move on instead of offering a sixth set of five. */
 function afterSet(working:number){
  if(!planned||working!==planned.sets)return;
  const next=items.findIndex((_,i)=>i>position&&workingSets(sets,session.id,items[i].exerciseId).length<items[i].sets);
  const target=next>=0?next:items.findIndex((p,i)=>i!==position&&workingSets(sets,session.id,p.exerciseId).length<p.sets);
  if(target<0){a.notify('That was your last planned set.');onFinish();return}
  a.notify(`${exercise?.name} done. Next: ${find(items[target].exerciseId)?.name}.`);go(target);
 }
 return <Card className="workout-focus"><div className="focus-navigation"><button className="secondary" onClick={onExit}><ChevronLeft size={18}/>Plan overview</button><button className="secondary" onClick={onFinish}>Finish workout</button></div>
  <ol className="focus-steps" aria-label="Exercises in this session">{items.map((p,i)=>{const done=workingSets(sets,session.id,p.exerciseId).length;return <li key={p.id}><button aria-current={i===position?'step':undefined} aria-label={`${find(p.exerciseId)?.name??'Exercise'}, ${done} of ${p.sets} sets done`} onClick={()=>go(i)}><span style={{width:`${Math.min(100,done/p.sets*100)}%`}}/></button></li>})}</ol>
  {!planned||!exercise?<Notice error>This exercise is unavailable. Return to the plan overview to review your equipment or choose a replacement.</Notice>:<FocusLogger key={`${session.id}:${planned.id}:${exercise.id}`} exercise={exercise} planned={planned} plannedAt={isGeneratedPlan(plan)?plan.createdAt:undefined} session={session} position={`${position+1} of ${items.length}`} onLogged={afterSet} nextName={find(items[position+1]?.exerciseId)?.name}/>}
  <div className="focus-exercise-navigation"><button disabled={position===0} onClick={()=>go(position-1)}><ChevronLeft size={18}/>Previous exercise</button>{position<last?<button onClick={()=>go(position+1)}>Next exercise<ChevronRight size={18}/></button>:<button onClick={onFinish}>Review & finish</button>}</div></Card>;
}

export function requireWeight(exercise:Exercise,weight:string){
 if(exercise.loadType!=='bodyweight'&&!(Number(weight)>0))throw Error(exercise.loadType==='per_dumbbell'?'Add the weight you held in each hand, then log it.':'Add the weight you used, including the bar, then log it.');
}
function Stepper({name,label,value,setValue,min,max,buttonIncrement=1,inputStep=1,disabled=false}:{name:string;label:string;value:string;setValue:(v:string)=>void;min:number;max:number;buttonIncrement?:number;inputStep?:number;disabled?:boolean}){
 const change=(direction:number)=>setValue(String(Math.max(min,Math.min(max,Math.round(((Number(value)||0)+direction*buttonIncrement)*100)/100))));
 return <div className="field"><span>{label}</span><div className="workout-stepper"><button type="button" className="stepper-button" aria-label={`Decrease ${label}`} disabled={disabled||Number(value)<=min} onClick={()=>change(-1)}>−</button><input aria-label={label} name={name} type="number" min={min} max={max} step={inputStep} required disabled={disabled} value={value} onChange={e=>setValue(e.target.value)}/><button type="button" className="stepper-button" aria-label={`Increase ${label}`} disabled={disabled||Number(value)>=max} onClick={()=>change(1)}>+</button></div></div>;
}

const effortWords:Record<number,string>={6:'4 left',7:'3 left',8:'2 left',9:'1 left',10:'None'};
function RestPanel({planned}:{planned:PlannedExercise}){
 const a=useApp(),end=a.timer.end;
 return end?<RestRing key={end} end={end} planned={planned}/>:null;
}
function RestRing({end,planned}:{end:number;planned:PlannedExercise}){
 const a=useApp(),[started]=useState(Date.now());
 const remaining=Math.max(0,Math.ceil((end-Date.now())/1000)),total=Math.max(1,planned.restSeconds,Math.ceil((end-started)/1000));
 return <section className="focus-rest" aria-label="Rest"><div className="focus-rest-ring" role="timer" aria-label={`Rest timer: ${Math.floor(remaining/60)} minutes ${remaining%60} seconds remaining`}><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="3" opacity=".2"/><circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray={`${Math.min(1,remaining/total)*175.93} 175.93`}/></svg><strong>{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</strong></div><div><strong>Rest</strong><small>Keep Lean open for the alert</small></div><button type="button" onClick={()=>a.timer.start(remaining+30)}>+30s</button><button type="button" onClick={()=>a.timer.stop()}>Skip</button></section>;
}
function FocusLogger({exercise,planned,plannedAt,session,position,nextName,onLogged}:{exercise:Exercise;planned:PlannedExercise;plannedAt?:string;session:Session;position:string;nextName?:string;onLogged:(working:number)=>void}){
 const a=useApp(),initial=workoutFocusValues(exercise,planned,a.snapshot.sets,a.equipment,{sessionId:session.id,plannedAt});
 const [weight,setWeight]=useState(initial.weight>0||exercise.loadType==='bodyweight'?String(initial.weight):''),[amount,setAmount]=useState(String(exercise.tracking==='seconds'?initial.seconds:initial.reps)),[rpe,setRpe]=useState(''),[cues,setCues]=useState(false),[editing,setEditing]=useState<string|null>(null);
 const dateEdited=useRef(false);
 const logged=a.snapshot.sets.filter(x=>x.workoutId===session.id&&x.exerciseId===exercise.id).sort((x,y)=>x.occurredAt.localeCompare(y.occurredAt)),working=logged.filter(x=>!x.warmup).length,timed=exercise.tracking==='seconds';
 const previous=initial.previous,lastTime=previous?a.snapshot.sets.filter(x=>x.workoutId===previous.workoutId&&x.exerciseId===exercise.id&&!x.warmup).sort((x,y)=>x.occurredAt.localeCompare(y.occurredAt)):[];
 const amountOf=(x:SetLog)=>x.durationSeconds?`${x.durationSeconds}s`:`${x.reps}`,brief=(x:SetLog)=>`${x.weightKg>0?`${x.weightKg} kg × `:''}${amountOf(x)}${x.weightKg>0||x.durationSeconds?'':' reps'}`;
 return <><div className="focus-title"><div><p className="focus-count">Exercise {position}</p><h2>{exercise.name}</h2><p>{working<planned.sets?`Set ${working+1} of ${planned.sets}`:`${working} sets done`} · aim for {timed?`${planned.durationSeconds??30} seconds`:`${planned.reps} reps`}{planned.weightKg>0&&!logged.some(x=>!x.warmup&&x.weightKg!==planned.weightKg)?` at ${loadLabel(planned.weightKg,exercise.loadType)}`:''}</p></div><button className="icon-button" aria-label={`Exercise cues for ${exercise.name}`} onClick={()=>setCues(true)}><Info size={22}/></button></div>
 {previous?<p className="focus-previous">Last time: {lastTime.length?lastTime.map(brief).join(', '):brief(previous)}</p>:!logged.length&&exercise.loadType!=='bodyweight'&&<p className="focus-previous">First time: pick a weight you could lift about three more times than planned. Lean builds from there.</p>}
 {logged.length>0&&<ul className="focus-sets" aria-label="Sets saved in this session">{logged.map(log=><li key={log.id}><button type="button" aria-label={`Edit set ${brief(log)}`} onClick={()=>setEditing(log.id)}><Check size={14} aria-hidden="true"/>{brief(log)}{log.warmup?' · warm-up':''}<Pencil size={13} aria-hidden="true"/></button></li>)}</ul>}
 {!a.workout.isFeasible(exercise,a.equipment)&&<Notice error>This exercise is unavailable with your current equipment. Review the plan before logging.</Notice>}
 <RestPanel planned={planned}/>
 <AsyncForm className="focus-log-form" label="Log set & start rest" onSubmit={async f=>{
  // Zero would hide the lift from progress and records, so ask once instead of guessing.
  requireWeight(exercise,str(f,'weight'));
  if(!str(f,'rpe'))throw Error('Tap how hard that set felt, then log it.');
  const current=(await a.data.list<Session>('workout')).find(x=>x.id===session.id);
  if(!current||current.endedAt)throw Error('This workout is no longer active. Reopen your workout.');
  const log=SetLogSchema.parse({id:uid(),workoutId:session.id,exerciseId:exercise.id,pattern:exercise.pattern,equipmentId:a.equipment.id,weightKg:exercise.loadType==='bodyweight'?0:num(f,'weight'),reps:timed?1:num(f,'reps'),durationSeconds:timed?num(f,'seconds'):undefined,rpe:num(f,'rpe'),warmup:f.has('warmup'),notes:str(f,'notes'),occurredAt:focusOccurredAt(str(f,'date'),dateEdited.current)});
  if(exercise.loadType==='per_dumbbell'&&a.equipment.id==='HOME'&&log.weightKg>Math.min(12,a.equipment.dumbbellMaxKg))throw Error('Load exceeds your at-home per-hand limit.');
  if(!a.workout.isFeasible(exercise,a.equipment))throw Error('This exercise is unavailable with your current equipment. Review the plan.');
  await a.save('set',log);a.timer.start(planned.restSeconds);
  if(!log.warmup)onLogged(working+1);
 }}><div className={`focus-stepper-grid ${exercise.loadType==='bodyweight'?'is-single':''}`}>{exercise.loadType==='bodyweight'?<input type="hidden" name="weight" value="0"/>:<Stepper name="weight" label={`Load · kg${exercise.loadType==='per_dumbbell'?' per hand':''}`} value={weight} setValue={setWeight} min={0} max={initial.maximum} inputStep={0.1} buttonIncrement={exercise.loadType==='per_dumbbell'?a.equipment.dumbbellStepKg:2.5}/>}<Stepper name={timed?'seconds':'reps'} label={timed?'Duration · seconds':'Reps'} value={amount} setValue={setAmount} min={1} max={timed?3600:100} buttonIncrement={timed?5:1}/></div><fieldset className="focus-effort"><legend>Reps you had left</legend><div className="rpe-chips">{[6,7,8,9,10].map(value=><button type="button" key={value} aria-label={`Effort ${value} of 10, ${effortWords[value]}`} aria-pressed={Number(rpe)===value} onClick={()=>setRpe(String(value))}><strong>{value===10?'0':value===6?'4+':10-value}</strong><small>{value===10?'all out':'left'}</small></button>)}</div></fieldset><details className="focus-more" onInvalidCapture={e=>{e.currentTarget.open=true}}><summary>More options</summary><Field label="RPE · precise value"><input name="rpe" type="number" min="1" max="10" step="0.5" value={rpe} onChange={e=>setRpe(e.target.value)}/></Field><Field label="Date & time"><input type="datetime-local" name="date" defaultValue={localDateTime()} onChange={()=>{dateEdited.current=true}} required/></Field><label className="check"><input name="warmup" type="checkbox"/>Warm-up set</label><Field label="Set notes"><textarea name="notes" maxLength={2000}/></Field></details></AsyncForm>
 <p className="focus-next">{nextName?`Next: ${nextName}`:'Last exercise in this plan.'}</p>
 {editing&&logged.some(x=>x.id===editing)&&<Modal title="Fix this set" onClose={()=>setEditing(null)}><SetEditor log={logged.find(x=>x.id===editing)!} exercise={exercise} onDone={()=>setEditing(null)}/></Modal>}
 {cues&&<Modal title={`${exercise.name} · cues`} onClose={()=>setCues(false)}>{exercise.imageUrl&&<ExerciseImage url={exercise.imageUrl} name={exercise.name}/>}<ol>{exercise.instructions.map((line,i)=><li key={i}>{line}</li>)}</ol><p className="fine-print">{exercise.source}. Reference images may be unavailable offline.</p>{a.workout.isFeasible(exercise,a.equipment)&&<p>{a.workout.suggestProgression(exercise,a.snapshot.sets,a.equipment).note}</p>}{planned.notes&&<Notice>{warningText(planned.notes,a.equipment)}</Notice>}</Modal>}</>;
}

/** Shown once after finishing: what was done, what improved and what comes next. */
export function WorkoutDone({summary,next,week,partial=false,planned=0,onClose}:{partial?:boolean;planned?:number;summary:SessionSummary;next?:WorkoutPlan;week:{done:number;goal:number};onClose:()=>void}){
 return <Modal title={partial?'Partly done':'Workout done'} onClose={onClose}>{summary.bests.length>0&&<div className="done-hero"><Trophy size={28} aria-hidden="true"/><p>{summary.bests.length===1?'A new personal best':`${summary.bests.length} new personal bests`}</p><ul className="done-bests">{summary.bests.map(x=><li key={x.exerciseId}><span>{x.name}<small>{x.text}</small></span></li>)}</ul></div>}{partial&&<p>{summary.sets} of {planned} planned sets saved. Everything counts toward your progress, and this session stays open for a week so you can come back to it.</p>}<div className="done-stats"><div><strong>{summary.sets}</strong><small>{summary.sets===1?'working set':'working sets'}</small></div><div><strong>{summary.exercises}</strong><small>{summary.exercises===1?'exercise':'exercises'}</small></div>{summary.minutes!==null&&<div><strong>{summary.minutes}</strong><small>minutes</small></div>}</div>
  {summary.bests.length===0&&<p>{summary.firsts?`You set a starting point on ${summary.firsts} ${summary.firsts===1?'exercise':'exercises'}. Next time Lean aims a little higher.`:'No new bests today, and that is normal. Steady sessions are what add up.'}</p>}
  <p>{week.done} of {week.goal} sessions done this week.{next?` Up next: ${readableTitle(next.name)}, ${next.exercises.length} exercises.`:''}</p><button className="primary full" onClick={onClose}>Done</button></Modal>;
}

/** Identical sets read as one line, so a full session fits on a phone. */
function groupSets(logs:SetLog[]):[string,number][] {
 const groups=new Map<string,number>();
 for(const log of logs){const text=`${log.durationSeconds?`${log.durationSeconds} seconds`:`${log.reps} reps`}${log.weightKg>0?` · ${log.weightKg} kg`:''} · RPE ${log.rpe}${log.warmup?' · warm-up':''}`;groups.set(text,(groups.get(text)??0)+1)}
 return [...groups];
}
export function WorkoutFinishReview({session,logs,exercises,planned,onClose,onConfirm,onDiscard}:{planned?:number;onDiscard?:()=>Promise<void>;session:Session;logs:SetLog[];exercises:Exercise[];onClose:()=>void;onConfirm:()=>Promise<void>}){
 const working=logs.filter(x=>!x.warmup).length;
 if(!logs.length&&onDiscard)return <Modal title="Nothing logged yet" onClose={onClose}><p>This workout has no saved sets. Keep training, or discard it so it does not count as a session.</p><AsyncForm label="Discard this workout" onSubmit={onDiscard}><></></AsyncForm><button className="secondary full" onClick={onClose}>Keep training</button></Modal>;
 return <Modal title="Finish this workout?" onClose={onClose}><p>{logs.length} {logs.length===1?'set saved':'sets saved'} {logs.length>working?` · ${working} working · ${logs.length-working} warm-up`:''}{planned&&working<planned?` · ${planned-working} planned sets left`:''}</p>{logs.length?<ul className="finish-set-review">{[...new Set(logs.map(x=>x.exerciseId))].map(id=><li key={id}><strong>{exercises.find(e=>e.id===id)?.name??'Unavailable exercise'}</strong>{groupSets(logs.filter(x=>x.exerciseId===id)).map(([text,n])=><small key={text}>{n>1?`${n} × `:''}{text}</small>)}</li>)}</ul>:<Notice>No sets have been saved in this workout.</Notice>}{logs.length>0&&isPartial(working,planned)&&<Notice>Under half of the plan, so this is saved as partly done. Your sets are kept and the session stays open for a week.</Notice>}<AsyncForm label="Confirm finish workout" onSubmit={onConfirm}><p className="fine-print">Every saved set in {readableTitle(session.name)} is kept.</p></AsyncForm><button className="secondary full" onClick={onClose}>Keep training</button></Modal>;
}

/** Untouched logging means now; explicitly edited dates keep their exact local-time meaning. */
export function focusOccurredAt(input:string,edited:boolean,current=now()){
 const chosen=dateFromInput(input);
 return edited?chosen:current;
}