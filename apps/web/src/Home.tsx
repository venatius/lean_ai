import { useState } from 'react';
import { Activity, ArrowUpRight, Check, Droplets, Minus, Play, Plus, Scale, Utensils } from 'lucide-react';
import { ReadinessSchema } from '@lean/shared';
import { avatar, MuscleAvatar } from '@lean/avatar';
import { nutritionTargets, workedLately } from './metrics';
import { NutritionSummary } from './NutritionSummary';
import { readableTitle, setCount } from './WorkoutInsights';
import { AsyncForm, Card, Choices, Modal, SectionTitle, num } from './ui';
import { WeightForm } from './WeightForm';
import { useApp } from './store';
import { now, progress, today, uid, type Water } from './model';
import { TodayPlan } from './TodayPlan';
import { estimatedSessionMinutes } from './planValidation';
import { consistentWeeks, weekView } from './planTools';
import { carryOn, startSession, trainedToday, unfinished } from './sessionFlow';

type Navigate=(page:string,view?:string)=>void;
const greeting=(hour=new Date().getHours())=>hour<5?'Up late':hour<12?'Good morning':hour<18?'Good afternoon':'Good evening';

/** The one thing to do now: resume, start, or rest and see what is next. */
function TodayCard({navigate}:{navigate:Navigate}){
 const a=useApp(),s=a.snapshot,plan=a.plan,active=s.sessions.find(x=>!x.endedAt),finished=trainedToday(s).filter(x=>!x.partial),[busy,setBusy]=useState(false);
 const week=weekView(s,a.profile),strength=(d:(typeof week)[number])=>d.items.some(x=>x.item.kind==='strength'&&!x.done);
 const due=week.some(d=>(d.isToday||d.isPast)&&strength(d)),nextDay=week.find(d=>!d.isPast&&!d.isToday&&strength(d));
 const title=plan?readableTitle(plan.name):'',meta=plan?`${plan.exercises.length} exercises · about ${estimatedSessionMinutes(plan)} min`:'';
 const when=nextDay?new Date(`${nextDay.date}T12:00`).toLocaleDateString(undefined,{weekday:'long'}):'next week';
 async function start(){if(!plan||busy)return;setBusy(true);try{await startSession(a,plan);navigate('workout')}catch{a.notify('The workout could not start. Try again.')}finally{setBusy(false)}}
 const startButton=<button className="primary full" disabled={busy} onClick={()=>void start()}><Play size={18}/>Start workout</button>,openPlan=<button className="secondary full" onClick={()=>navigate('workout')}>{plan?'See the plan':'Create my session'}</button>;
 const count=(id:string)=>s.sets.filter(x=>x.workoutId===id&&!x.warmup).length;
 if(active)return <Card className="hero-card"><p className="hero-label">In progress</p><h2>{readableTitle(active.name)}</h2><p>{setCount(count(active.id))} logged so far</p><button className="primary full" onClick={()=>navigate('workout')}><Play size={18}/>Resume workout</button></Card>;
 if(!plan)return <Card className="hero-card"><p className="hero-label">Today</p><h2>Your next session</h2><p>Built around your equipment and energy.</p>{openPlan}</Card>;
 const open=unfinished(s,a.equipment.id);
 async function resume(){if(!open||busy)return;setBusy(true);try{await carryOn(a,open);navigate('workout')}catch{a.notify('The workout could not be reopened. Try again.')}finally{setBusy(false)}}
 if(open)return <Card className="hero-card"><p className="hero-label">{today(open.startedAt)?'Partly done today':`Partly done on ${new Date(open.startedAt).toLocaleDateString(undefined,{weekday:'long'})}`}</p><h2>{readableTitle(open.name)}</h2><p>{setCount(count(open.id))} logged. Carry on where you stopped, whenever it suits you this week.</p><div className="hero-actions"><button className="primary full" disabled={busy} onClick={()=>void resume()}><Play size={18}/>Carry on</button>{openPlan}</div></Card>;
 if(finished.length)return <Card className="hero-card"><p className="hero-label"><Check size={16} aria-hidden="true"/>Trained today</p><h2>{readableTitle(finished.at(-1)!.name)} done</h2><p>{setCount(finished.reduce((n,x)=>n+count(x.id),0))} logged. Next: {title}, {when}.</p>{openPlan}</Card>;
 if(!due)return <Card className="hero-card"><p className="hero-label">Today</p><h2>Rest day</h2><p>Next: {title}, {when}. An easy walk or some mobility is plenty.</p>{openPlan}</Card>;
 return <Card className="hero-card"><p className="hero-label">Today’s workout</p><h2>{title}</h2><p>{meta}</p><div className="hero-actions">{startButton}{openPlan}</div></Card>;
}

function CheckIn(){
 const a=useApp(),checked=a.snapshot.readiness.filter(x=>today(x.occurredAt)).sort((x,y)=>y.occurredAt.localeCompare(x.occurredAt))[0],[open,setOpen]=useState(false);
 const words=['','Very low','Low','Steady','Good','Great'];
 return <Card className="home-checkin"><details open={open} onToggle={e=>setOpen(e.currentTarget.open)}><summary><span>{checked?'Checked in':'How are you today?'}<small>{checked?`${checked.sleepHours} h sleep · ${words[checked.energy].toLowerCase()} energy`:'Three taps. Lean adjusts today’s sets.'}</small></span></summary>
  <AsyncForm label={checked?'Update check-in':'Save check-in'} onSubmit={async f=>{const r=ReadinessSchema.parse({id:uid(),sleepHours:num(f,'sleep'),soreness:num(f,'soreness'),energy:num(f,'energy'),occurredAt:now()});await a.save('readiness',r);setOpen(false);a.reviewReadiness(r)}}>
   <Choices name="sleep" legend="Sleep · hours" options={[['4','4 or less'],['5','5'],['6','6'],['7','7'],['8','8'],['9','9+']]}/>
   <Choices name="energy" legend="Energy" options={words.slice(1).map((x,i)=>[String(i+1),x])}/>
   <Choices name="soreness" legend="Soreness" options={['None','Mild','Moderate','High','Very high'].map((x,i)=>[String(i+1),x])}/>
  </AsyncForm></details></Card>;
}

function QuickLog({navigate}:{navigate:Navigate}){
 const a=useApp(),s=a.snapshot,[weighing,setWeighing]=useState(false),[busy,setBusy]=useState(false);
 const lastWeight=[...s.weights].sort((x,y)=>y.occurredAt.localeCompare(x.occurredAt))[0],days=lastWeight?Math.floor((Date.now()-Date.parse(lastWeight.occurredAt))/86400000):0;
 async function water(){if(busy)return;setBusy(true);try{await a.save('water',{id:uid(),ml:250,occurredAt:now()} as Water);a.notify('250 ml of water added.')}catch{a.notify('Water could not be saved. Try again.')}finally{setBusy(false)}}
 return <section className="quick-log" aria-label="Quick log">
  <button onClick={()=>navigate('food')}><Utensils size={20}/><span>Food</span></button>
  <button disabled={busy} onClick={()=>void water()}><Droplets size={20}/><span>Water<small>+250 ml</small></span></button>
  <button onClick={()=>setWeighing(true)}><Scale size={20}/><span>Weight<small>{lastWeight?days>6?`${days} days ago`:`${lastWeight.weightKg} kg`:'First one'}</small></span></button>
  <button onClick={()=>navigate('workout','week')}><Activity size={20}/><span>Activity</span></button>
  {weighing&&<Modal title="Log your weight" onClose={()=>setWeighing(false)}><WeightForm onDone={()=>setWeighing(false)}/></Modal>}
 </section>;
}

function WaterToday(){
 const a=useApp(),rows=a.snapshot.water.filter(x=>today(x.occurredAt)).sort((x,y)=>y.occurredAt.localeCompare(x.occurredAt)),[busy,setBusy]=useState(false);
 async function change(fn:()=>Promise<void>){if(busy)return;setBusy(true);try{await fn()}catch{a.notify('Water could not be saved. Try again.')}finally{setBusy(false)}}
 return <div className="water-strip"><Droplets/><span><strong>{(rows.reduce((n,x)=>n+x.ml,0)/1000).toFixed(2)} L</strong> water today</span>
  <button className="icon-button" aria-label="Remove the last water entry" disabled={busy||!rows.length} onClick={()=>void change(async()=>{await a.data.remove('water',rows[0].id,a.scope);await a.refresh()})}><Minus size={18}/></button>
  <button className="icon-button" aria-label="Add 250 ml of water" disabled={busy} onClick={()=>void change(()=>a.save('water',{id:uid(),ml:250,occurredAt:now()} as Water))}><Plus size={18}/></button></div>;
}

export function Home({navigate}:{navigate:Navigate}){
 const a=useApp(),s=a.snapshot,targets=nutritionTargets(a.workout,a.profile,s.settings),eaten=a.food.totals(s.foods.filter(x=>today(x.occurredAt)));
 const p=progress(s.sets,s.foods,s.weights,new Date(),s.cardio),weeks=consistentWeeks(s,s.settings,a.profile);
 const states=avatar.muscleStates(s.sets,[...a.workout.exercises,...s.exercises]),lately=workedLately(s.sets,[...a.workout.exercises,...s.exercises]),muscles=states.filter(x=>lately.has(x.muscle)).sort((x,y)=>x.recoveryPercent-y.recoveryPercent),tired=muscles.filter(x=>x.state!=='fresh');
 return <>
  <div className="page-intro compact-intro home-intro"><h1>{greeting()}, {a.profile.name?.trim()||'there'}</h1><div className="equipment-switch" aria-label="Training location">{(['HOME','GYM'] as const).map(id=><button key={id} aria-pressed={s.settings.activeEquipment===id} onClick={()=>a.switchEquipment(id)}>{id==='HOME'?'At home':'At the gym'}</button>)}</div></div>
  <div className="home-columns">
   <div className="stack"><TodayCard navigate={navigate}/><QuickLog navigate={navigate}/><CheckIn/><TodayPlan navigate={navigate}/></div>
   <div className="stack">
    <Card><SectionTitle title="Food today" aside={<button className="text-button" onClick={()=>navigate('food')}>Diary <ArrowUpRight size={16}/></button>}/><NutritionSummary totals={eaten} targets={targets}/><WaterToday/></Card>
    <Card><SectionTitle title="Recovery" aside={<button className="text-button" onClick={()=>navigate('body')}>Body map <ArrowUpRight size={16}/></button>}/>{muscles.length>0&&<div className="recovery-mini" aria-hidden="true">{(['front','back'] as const).map(view=><MuscleAvatar key={view} states={states} view={view} mode="recovery" observedMuscles={muscles.map(x=>x.muscle)}/>)}</div>}<p className="muted">{!muscles.length?'Log a workout to see which muscles are ready again.':tired.length?`Still recovering: ${tired.slice(0,4).map(x=>x.muscle.replaceAll('_',' ')).join(', ')}.`:'Everything you trained this week is ready again.'}</p></Card>
    <Card><SectionTitle title="Your progress"/><div className="stat-pair"><div><strong>{p.level}<small>level</small></strong></div><div><strong>{s.sessions.filter(x=>x.endedAt).length}<small>workouts</small></strong></div><div><strong>{weeks}<small>{weeks===1?'steady week':'steady weeks'}</small></strong></div></div><div className="progress-track" role="img" aria-label={`${p.xp%250} of 250 points to the next level`}><span style={{width:`${p.xp%250/250*100}%`}}/></div><p className="muted">{250-p.xp%250} points to level {p.level+1}, from what you log.</p></Card>
   </div>
  </div>
 </>;
}
