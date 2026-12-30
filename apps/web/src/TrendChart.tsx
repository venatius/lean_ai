import { useState, type PointerEvent } from 'react';
import { rounded, shortDate } from './model';
export type TrendPoint={at:string;value:number};
const DAY=86400000,ranges=[['1M',30],['3M',91],['All',Infinity]] as const;
const time=(at:string)=>new Date(at.length===10?`${at}T12:00`:at).getTime();
/** Average of the seven days up to each point, which hides the daily ups and downs of water and food. */
export const sevenDayAverage=(points:TrendPoint[]):TrendPoint[]=>points.map(p=>{const near=points.filter(x=>time(x.at)<=time(p.at)&&time(p.at)-time(x.at)<7*DAY);return {at:p.at,value:near.reduce((n,x)=>n+x.value,0)/near.length}});
/** Line over real dates, with the scale and the dates written on it. Tap or drag to read any point. */
export function TrendChart({points,label,unit,average=false,now=Date.now()}:{points:TrendPoint[];label:string;unit:string;average?:boolean;now?:number}){
 const [range,setRange]=useState<string>('All'),[picked,setPicked]=useState<number|null>(null);
 const all=[...points].sort((x,y)=>x.at.localeCompare(y.at)),needed=3-all.length;
 if(!all.length)return <p className="muted">No {label.toLowerCase()} recorded yet.</p>;
 const change=(from:TrendPoint,to:TrendPoint)=>{const d=to.value-from.value;return Math.abs(d)<.05?`Same as ${shortDate(from.at)}`:`${rounded(Math.abs(d))} ${unit} ${d<0?'down':'up'} since ${shortDate(from.at)}`},headline=(value:number,text:string)=><p className="weight-now"><strong>{rounded(value)}<small>{unit}</small></strong><span>{text}</span></p>;
 const span=all.length>1?(now-time(all[0].at))/DAY:0,limit=ranges.find(([id])=>id===range)![1],rows=all.filter(x=>now-time(x.at)<=limit*DAY),smooth=average?sevenDayAverage(all).slice(all.length-rows.length):rows;
 const chooser=span>30&&<div className="segmented compact chart-ranges" role="group" aria-label={`${label} period`}>{ranges.map(([id])=><button key={id} aria-pressed={range===id} onClick={()=>{setRange(id);setPicked(null)}}>{id}</button>)}</div>;
 if(all.length<3)return <div className="trend-start">{average?headline(all.at(-1)!.value,all.length===1?`Your first entry, ${shortDate(all[0].at)}`:change(all[0],all.at(-1)!)):<p><strong>{rounded(all.at(-1)!.value)}<small>{unit}</small></strong><span>{shortDate(all.at(-1)!.at)}</span></p>}<p className="muted">{needed} more {needed===1?'entry':'entries'} to see a trend.</p></div>;
 if(rows.length<2)return <div className="trend-start">{chooser}<p className="muted">Not enough entries in this period.</p></div>;
 const W=340,H=170,left=38,right=10,top=12,bottom=26,values=rows.map(x=>x.value),low=Math.min(...values),high=Math.max(...values),pad=Math.max((high-low)*.15,.5),min=low-pad,max=high+pad,t0=time(rows[0].at),t1=time(rows.at(-1)!.at);
 const x=(p:TrendPoint)=>left+(t1===t0?1:(time(p.at)-t0)/(t1-t0))*(W-left-right),y=(v:number)=>top+(max-v)/(max-min)*(H-top-bottom);
 const pick=(e:PointerEvent<SVGSVGElement>)=>{const box=e.currentTarget.getBoundingClientRect(),at=(e.clientX-box.left)/box.width*W;setPicked(rows.reduce((best,p,i)=>Math.abs(x(p)-at)<Math.abs(x(rows[best])-at)?i:best,0))};
 const at=picked===null||!rows[picked]?rows.length-1:picked,shown=rows[at],line=smooth.map(p=>`${x(p).toFixed(1)},${y(p.value).toFixed(1)}`).join(' '),marks=[max-pad,(low+high)/2,min+pad].filter((v,i,list)=>i===0||Math.abs(v-list[i-1])>.05);
 return <figure className="trend">{average&&headline(shown.value,picked===null?change(rows[0],rows.at(-1)!):`${shortDate(shown.at)} · 7-day average ${rounded(smooth[at].value)}`)}{chooser}{!average&&<figcaption><strong>{rounded(shown.value)} {unit}</strong><span>{shortDate(shown.at)}{picked===null?` · ${change(rows[0],rows.at(-1)!)}`:''}</span></figcaption>}
  <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label} from ${shortDate(rows[0].at)} to ${shortDate(rows.at(-1)!.at)}: started at ${rounded(rows[0].value)}, now ${rounded(rows.at(-1)!.value)}, lowest ${rounded(low)}, highest ${rounded(high)} ${unit}.`} onPointerDown={pick} onPointerMove={e=>{if(e.pointerType==='mouse'||e.buttons)pick(e)}} onPointerLeave={e=>{if(e.pointerType==='mouse')setPicked(null)}}>
   {marks.map(v=><g key={v}><line x1={left} x2={W-right} y1={y(v)} y2={y(v)}/><text x={left-8} y={y(v)+4} textAnchor="end">{rounded(v)}</text></g>)}
   <text x={left} y={H-6}>{shortDate(rows[0].at)}</text><text x={W-right} y={H-6} textAnchor="end">{shortDate(rows.at(-1)!.at)}</text>
   {average&&rows.map((p,i)=><circle key={`${p.at}-${i}`} className="trend-dot" cx={x(p)} cy={y(p.value)} r="2.5"/>)}
   <polyline points={line}/>
   <line className="trend-cursor" x1={x(shown)} x2={x(shown)} y1={top} y2={H-bottom}/><circle className="trend-pick" cx={x(shown)} cy={y(shown.value)} r="5"/>
  </svg>{average&&<p className="trend-key"><i/>7-day average<b/>Each weigh-in</p>}</figure>;
}
