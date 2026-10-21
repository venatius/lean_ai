import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { MuscleAvatar } from '@lean/avatar';
import { MUSCLES, type Muscle, type MuscleState } from '@lean/shared';
const states:MuscleState[]=MUSCLES.map((muscle,i)=>({muscle,weeklySets:4+i%5*2,recoveryPercent:i%3===0?65:100,hoursRemaining:i%3===0?18:0,state:i%3===0?'recovering':'fresh'}));

function ActualMap({host}:{host:HTMLElement}){
 const [mode,setMode]=useState<'targeted'|'volume'|'recovery'>('targeted'),[selected,setSelected]=useState<Muscle>('chest');
 useEffect(()=>{
  const buttons=host.querySelectorAll<HTMLButtonElement>('#viewSeg button');
  function choose(event:Event){const button=event.currentTarget as HTMLButtonElement;setMode(button.dataset.v==='today'?'targeted':button.dataset.v as 'volume'|'recovery');buttons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)))}
  buttons.forEach(button=>button.addEventListener('click',choose));
  return()=>buttons.forEach(button=>button.removeEventListener('click',choose));
 },[host]);
 useEffect(()=>{
  const state=states.find(item=>item.muscle===selected)!;
  host.querySelector('#mName')!.textContent=selected.replaceAll('_',' ').replace(/^./,letter=>letter.toUpperCase());
  host.querySelector('#mText')!.textContent=mode==='volume'?`${state.weeklySets} sample hard-set equivalents this week.`:mode==='recovery'?`${state.recoveryPercent}% estimated recovery. About ${state.hoursRemaining} sample hours remaining.`:['chest','front_delts','triceps'].includes(selected)?"This muscle is on today's sample push session.":"Not trained in today's sample session.";
  const rows=mode==='targeted'?[['var(--accent)',"On today's plan"],['var(--line)','Not today']]:mode==='volume'?[['var(--accent)','More sets'],['var(--muted)','Fewer sets']]:[['var(--accent)','Fresh'],['var(--rose)','Recovering'],['var(--primary)','Fatigued']];
  host.querySelector('#legend')!.replaceChildren(...rows.map(([color,label])=>{const span=document.createElement('span'),dot=document.createElement('i');dot.style.background=color;span.append(dot,document.createTextNode(label));return span}));
 },[host,mode,selected]);
 return <>{(['front','back'] as const).map(view=>createPortal(<MuscleAvatar key={view} states={states} view={view} mode={mode} selected={selected} onSelect={setSelected} targeted={['chest','front_delts','triceps']}/>,host.querySelector(view==='front'?'#bodyF':'#bodyB')!))}</>;
}

export function mountLandingMap(host:HTMLElement){
 const node=document.createElement('div');node.dataset.landingMapRoot='';host.append(node);
 const root=createRoot(node);root.render(<ActualMap host={host}/>);
 return()=>{root.unmount();node.remove()};
}
