import type { EquipmentProfile, Exercise } from '@lean/shared';
import { Card, Notice } from './ui';
/** Plans are stored as "upper lower 2"; show the session people actually do. */
function sessionTitle(value:string){
 return value.replace(/^(upper[ _]lower|full[ _]body|ppl) (\d+)$/i,(_,split:string,day:string)=>{
  const n=Number(day)-1,kind=split.toLowerCase();
  return kind.startsWith('upper')?['Upper body','Lower body'][n%2]:kind==='ppl'?['Push day','Pull day','Leg day'][n%3]:`Full body ${['A','B'][n%2]}`;
 });
}
export const setCount=(n:number)=>`${n} ${n===1?'set':'sets'}`;
export function readableTitle(value:string){const text=sessionTitle(value).replaceAll('_',' ');return text.charAt(0).toUpperCase()+text.slice(1);}
export function loadLabel(weight:number,kind:Exercise['loadType']){return kind==='bodyweight'?'Bodyweight':weight>0?`${weight} kg${kind==='per_dumbbell'?' per hand':''}`:'Choose load';}
export function isCriticalWarning(value:string){return /no feasible|only explicit|^injuries and limits|injury|limitation|unavailable|not available|exclude:/i.test(value);}
export function warningText(value:string,equipment:EquipmentProfile){
 const volume=value.match(/^([a-z_]+): approximately ([\d.]+) equivalent weekly sets;/);
 if(volume)return `${readableTitle(volume[1])}: about ${volume[2]} weekly sets in this plan. Review your training balance for this schedule and equipment.`;
 if(value.startsWith('Home limits:'))return `Your dumbbell limit is ${Math.min(12,equipment.dumbbellMaxKg)} kg per hand. Review load and available exercise variations as you progress.`;
 if(value.startsWith('Only explicit'))return 'Review your injuries and limitations before training. Only saved exercise, movement and muscle exclusions are automatically enforced.';
 if(value.startsWith('No feasible '))return value.replace('No feasible ','No available ').replace('in this inventory and exclusion list.','matches your equipment and saved exclusions.');
 if(value.startsWith('Equipment switch review:'))return 'Equipment changed. Your history is preserved; review the loads for different machines and equipment before training.';
 return value.replace(/\b([a-z]+(?:_[a-z]+)+)\b/g,key=>readableTitle(key)).replaceAll('HOME','At home').replaceAll('GYM','At the gym');
}
export function PlanInsights({warnings,equipment}:{warnings:string[];equipment:EquipmentProfile}){const notes=warnings.filter(w=>!isCriticalWarning(w));if(!notes.length)return null;return <Card className="plan-insights"><details><summary>Plan insights <span className="badge">{notes.length} {notes.length===1?'note':'notes'}</span></summary><div className="stack">{notes.map((note,i)=><Notice tier="detail" key={i}>{warningText(note,equipment)}</Notice>)}</div></details></Card>;}
