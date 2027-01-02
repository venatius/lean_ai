import { ArrowUpRight, Check } from 'lucide-react';
import { plannedNutrients, recipes } from '@lean/food';
import { useApp } from './store';
import { Card, SectionTitle } from './ui';
import { today } from './model';
import { unfinished } from './sessionFlow';
import { consistentWeeks, mealPlanFor, mealsLeft, weekProgress, weekView } from './planTools';
/** One list for the day: what to train, what to stretch, what to eat. */
export function TodayPlan({navigate}:{navigate:(page:string,view?:string)=>void}){
 const a=useApp(),s=a.snapshot,week=weekView(s,a.profile),day=week.find(x=>x.isToday)!,progress=weekProgress(s,s.settings,a.profile);
 const open=unfinished(s,a.equipment.id),missed=!day.items.some(x=>x.item.kind==='strength')&&week.some(x=>x.isPast&&x.items.some(i=>i.item.kind==='strength'&&!i.done));
 const meals=mealPlanFor(s.savedMeals)?.plan??[],eaten=s.foods.filter(x=>today(x.occurredAt)),isEaten=(x:(typeof meals)[number])=>eaten.some(e=>e.source===`Lean recipe · ${x.recipeId}`&&e.meal===x.meal),toEat=meals.filter(x=>!isEaten(x)),ownFood=eaten.filter(e=>!meals.some(x=>e.source===`Lean recipe · ${x.recipeId}`&&e.meal===x.meal)).map(e=>e.meal),nextMeal=toEat[mealsLeft(toEat.map(x=>x.meal),[...new Set(ownFood)])[0]??-1];
 const weeks=consistentWeeks(s,s.settings,a.profile),remaining=Math.max(0,progress.goal-progress.done);
 return <Card className="today-plan"><SectionTitle title="Your day" aside={<button className="text-button" onClick={()=>navigate('workout','week')}>Full week <ArrowUpRight size={16}/></button>}/>
  <ul className="today-list">{day.items.map((x,i)=><li key={i}><button className={`week-item ${x.done?'is-done':''}`} onClick={()=>navigate('workout',x.item.kind==='strength'?'session':x.item.kind==='mobility'?'mobility':'week')}><span>{x.done&&<Check size={16} aria-hidden="true"/>}{x.label}{x.done&&<span className="sr-only"> done</span>}</span><small>{x.detail}</small></button></li>)}
   {missed&&<li><button className="week-item" onClick={()=>navigate('workout','session')}><span>{open?'Finish your partly done workout':'Catch up on strength'}</span><small>{open?'Carry on':'Missed earlier this week'}</small></button></li>}
   {!day.items.length&&!missed&&<li className="muted">Rest day. An easy walk is plenty.</li>}
   <li><button className="week-item" onClick={()=>navigate('food','plan')}><span>{nextMeal?`Next meal: ${recipes.find(r=>r.id===nextMeal.recipeId)?.name}`:meals.length?toEat.length?'No more planned meals today':'Every planned meal is logged':'Plan today’s meals'}</span><small>{nextMeal?`${Math.round(plannedNutrients(nextMeal).kcal)} kcal`:meals.length?'':'Sized to your target'}</small></button></li></ul>
  <div className="week-goal"><div className="week-goal-head">{progress.goal?<><strong>{progress.done} of {progress.goal}</strong><span>sessions this week</span></>:<strong>First full week starts Monday</strong>}{weeks>0&&<span className="badge">{weeks} {weeks===1?'steady week':'steady weeks'}</span>}</div><div className="progress-track" role="img" aria-label={`${Math.round(progress.percent)}% of this week’s sessions done`}><span style={{width:`${progress.percent}%`}}/></div><ol className="week-dots" aria-label="This week">{week.map(d=><li key={d.date} className={`${d.isToday?'is-today':''} ${d.items.some(x=>x.done)?'is-done':''}`}><span>{new Date(`${d.date}T12:00`).toLocaleDateString(undefined,{weekday:'narrow'})}</span><span className="sr-only">{d.items.some(x=>x.done)?' trained':''}</span></li>)}</ol><p className="muted">{!progress.goal?'Anything you do before then is a head start.':remaining?`${remaining} to go. A week counts as steady at 70%, so rest days never cost you.`:'Weekly goal reached. Anything more is a bonus.'}</p></div>
 </Card>;
}
