import { useEffect, useRef, useState } from 'react';
import { Pause, Play, SkipForward } from 'lucide-react';
import { mobilityRoutines, mobilitySession } from '@lean/workout';
import { useApp } from './store';
import { Card, Notice, SectionTitle } from './ui';
import { mobilityDone, trainingPreferences } from './planTools';
import { newMobilityLog } from './WeekPlan';
import { keepAwake } from './native';
type Turn={name:string;cue:string;side:string;seconds:number};
export function Mobility(){
 const a=useApp(),p=trainingPreferences(a.snapshot.settings),[id,setId]=useState(p.mobilityFocus),[minutes,setMinutes]=useState(p.mobilityMinutes),[playing,setPlaying]=useState<Turn[]|null>(null);
 const done=mobilityDone(a.snapshot.cardio),session=mobilitySession(id,minutes,done);
 if(playing)return <Player name={session.name} turns={playing} onExit={async seconds=>{if(seconds>=60)await a.save('cardio',newMobilityLog(session.name,id,seconds));setPlaying(null);a.notify(seconds>=60?'Mobility session saved.':'Session closed. Under a minute is not logged.')}}/>;
 return <div className="week-layout"><Card><SectionTitle title="Guided mobility"/><div className="chip-grid" role="group" aria-label="Routine">{mobilityRoutines.map(r=><button key={r.id} aria-pressed={id===r.id} onClick={()=>setId(r.id)}>{r.name}</button>)}</div><p>{session.summary}</p>
  <div className="segmented compact" role="group" aria-label="Session length">{[5,10,15,20].map(n=><button key={n} aria-pressed={minutes===n} onClick={()=>setMinutes(n)}>{n} min</button>)}</div>
  <button className="primary full" onClick={()=>setPlaying(session.steps.flatMap(x=>x.sides===2?['Left side','Right side'].map(side=>({name:x.name,cue:x.cue,side,seconds:x.seconds})):[{name:x.name,cue:x.cue,side:'',seconds:x.seconds}]))}><Play size={18}/>Start {session.name.toLowerCase()}</button>
  <ol className="mobility-list">{session.steps.map(x=><li key={x.id}><strong>{x.name}</strong><span>{x.seconds}s{x.sides===2?' each side':''}</span><p>{x.cue}</p></li>)}</ol></Card>
  <div className="stack"><Card><SectionTitle title="How it progresses"/><p>Holds grow by 10 seconds after every four sessions, up to 30 seconds longer. You have finished {done}.</p><p className="muted">Stretch to a mild pull, never pain. Around 5 to 10 minutes per muscle across the week is where research sees most of the flexibility gain.</p></Card>
  <Card><SectionTitle title="Can stretching make you taller?"/><p>Not your bones. Once growth plates close, usually by the late teens and sometimes the early twenties, no exercise lengthens them.</p><p>What you can change is how much of your height you use. Stronger back and glutes, a freer chest and hips, and enough sleep help you stand at your full height.</p><p className="fine-print">If you think you may still be growing, a doctor can check with a hand or wrist X-ray.</p></Card></div></div>;
}
export function Player({name,turns,onExit}:{name:string;turns:Turn[];onExit:(seconds:number)=>Promise<void>}){
 const [index,setIndex]=useState(0),[left,setLeft]=useState(turns[0].seconds),[paused,setPaused]=useState(false),[error,setError]=useState(''),[saving,setSaving]=useState(false);
 const deadline=useRef(Date.now()+turns[0].seconds*1000),worked=useRef(0),lastTick=useRef(Date.now()),finished=index>=turns.length;
 useEffect(()=>{void keepAwake(true).catch(()=>{});return()=>{void keepAwake(false).catch(()=>{})}},[]);
 function go(next:number){setIndex(next);if(next<turns.length){deadline.current=Date.now()+turns[next].seconds*1000;setLeft(turns[next].seconds)}navigator.vibrate?.(80)}
 useEffect(()=>{if(paused||finished)return;lastTick.current=Date.now();const timer=setInterval(()=>{const t=Date.now();worked.current+=Math.min(1,(t-lastTick.current)/1000);lastTick.current=t;const remaining=Math.ceil((deadline.current-t)/1000);if(remaining<=0)go(index+1);else setLeft(remaining)},250);return()=>clearInterval(timer)},[paused,index,finished]);
 function toggle(){if(paused)deadline.current=Date.now()+left*1000;setPaused(!paused)}
 async function exit(){if(saving)return;setSaving(true);setError('');try{await onExit(worked.current)}catch(e){setError(e instanceof Error?e.message:'The session could not be saved.');setSaving(false)}}
 const turn=turns[index];
 return <Card className="mobility-player">{error&&<Notice error>{error}</Notice>}{finished?<><p className="eyebrow">{name}</p><h2>Done. Nicely moved.</h2><button className="primary full" disabled={saving} onClick={()=>void exit()}>Save session</button></>:<><p className="eyebrow">{index+1} of {turns.length}</p><h2 aria-live="polite">{turn.name}{turn.side&&` · ${turn.side}`}</h2><div className="player-clock" role="timer" aria-label="Seconds left">{left}</div><div className="progress-track"><span style={{width:`${(1-left/turn.seconds)*100}%`}}/></div><p>{turn.cue}</p>{turns[index+1]&&<p className="muted">Next: {turns[index+1].name}{turns[index+1].side&&` · ${turns[index+1].side}`}</p>}<div className="button-row"><button className="primary" onClick={toggle}>{paused?<Play size={18}/>:<Pause size={18}/>}{paused?'Resume':'Pause'}</button><button className="secondary" onClick={()=>go(index+1)}><SkipForward size={18}/>Skip</button><button className="secondary" disabled={saving} onClick={()=>void exit()}>End session</button></div></>}</Card>;
}
