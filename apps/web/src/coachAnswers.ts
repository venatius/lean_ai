import { avatar } from '@lean/avatar';
import { ingredients, planMeals, recipes } from '@lean/food';
import type { FoodAPI, Profile, VoiceTool, WorkoutAPI, WorkoutPlan } from '@lean/shared';
import { nutritionTargets, workedLately } from './metrics';
import { dayKey, label, mealForHour, today, type Snapshot } from './model';
import { consistentWeeks, mealPlanFor, mealPreferences, weekProgress, weekView } from './planTools';
import { trainedToday } from './sessionFlow';
import { readableTitle } from './WorkoutInsights';

export type Subject=Extract<VoiceTool,{type:'read'}>['subject'];
export type CoachData={snapshot:Snapshot;profile:Profile;plan?:WorkoutPlan|null;workout:WorkoutAPI;food:FoodAPI};
const sentence=(items:string[])=>items.length<2?items.join(''):`${items.slice(0,-1).join(', ')} and ${items.at(-1)}`;
const weekday=(date:string)=>new Date(`${date}T12:00`).toLocaleDateString(undefined,{weekday:'long'});

/**
 * What a plain question is about, for when cloud AI cannot answer.
 * Only questions match, so "I ate a lot today" never turns into a readout.
 */
export function questionSubject(text:string):Subject|null {
 const t=text.toLowerCase().trim().replace(/[’]/g,"'");
 if(!/\?$/.test(t)&&!/\b(ideas?|suggestions?)\b/.test(t)&&!/^(what|which|how|when|should|am|is|are|do|did|can|could|show|tell|give|where)\b/.test(t))return null;
 if(/\b(hurt|hurts|pain|painful|injur\w*|dizzy|medicine|medication)\b/.test(t))return null;
 if(/\bweek\b/.test(t))return 'week';
 if(/\b(sore|recover\w*|fresh|tired|muscles?)\b/.test(t))return 'recovery';
 if(/\b(calories?|kcal|protein|carbs?|fat|macros?)\b/.test(t))return 'macros';
 if(/\b(eat|eating|food|meals?|breakfast|lunch|dinner|snack|cook|hungry)\b/.test(t))return 'meals';
 if(/\b(streak|progress|level|consistent|doing)\b/.test(t))return 'streak';
 if(/\b(train|training|workout|exercises?|session|today|gym|lift|next|plan)\b/.test(t))return 'plan';
 return null;
}

function planAnswer({snapshot:s,plan,workout,profile}:CoachData):string {
 if(!plan)return 'You have no session yet. Open Workout and tap Create my session.';
 const names=[...workout.exercises,...s.exercises],list=plan.exercises.map(p=>`${names.find(e=>e.id===p.exerciseId)?.name??'Exercise'}, ${p.sets} ${p.sets===1?'set':'sets'}`).join('\n');
 const title=readableTitle(plan.name),active=s.sessions.find(x=>!x.endedAt),done=trainedToday(s).at(-1),week=weekView(s,profile);
 if(active)return `You are in the middle of ${readableTitle(active.name)}. Open Workout to carry on.`;
 const next=week.find(d=>!d.isPast&&!d.isToday&&d.items.some(x=>x.item.kind==='strength'&&!x.done)),when=next?weekday(next.date):'next week';
 if(done)return `You have already trained today: ${readableTitle(done.name)}. Next is ${title}, ${when}.\n\n${list}`;
 const others=week.find(d=>d.isToday)?.items.filter(x=>x.item.kind!=='strength'&&!x.done).map(x=>`${x.label.toLowerCase()} (${x.detail})`)??[];
 const due=week.some(d=>(d.isToday||d.isPast)&&d.items.some(x=>x.item.kind==='strength'&&!x.done));
 const extra=others.length?` Also planned: ${sentence(others)}.`:'';
 return due?`Today is ${title}.${extra}\n\n${list}`:`Today is a rest day from lifting.${extra} Next is ${title}, ${when}.`;
}
/** The meal someone asks about by name, whatever the time is now. */
const mealAsked=(text:string)=>(['Breakfast','Lunch','Dinner','Snack'] as const).find(x=>new RegExp(`\\b${x}s?\\b`,'i').test(text));
function mealsAnswer(data:CoachData,text:string):string {
 const {snapshot:s,profile,workout,food}=data,targets=nutritionTargets(workout,profile,s.settings),eaten=food.totals(s.foods.filter(x=>today(x.occurredAt)));
 const plan=mealPlanFor(s.savedMeals)?.plan,left={kcal:Math.round(targets.kcal-eaten.kcal),protein:Math.max(0,Math.round(targets.protein-eaten.protein))};
 const asked=mealAsked(text),chosen=asked?plan?.filter(x=>x.meal===asked):undefined;
 if(asked&&chosen?.length)return `${asked} in your plan today: ${chosen.map(x=>`${recipes.find(r=>r.id===x.recipeId)?.name}, ${sentence(ingredients(x).map(i=>`${i.grams} g ${i.name.split(',')[0].toLowerCase()}`))}`).join('. Also ')}. Food, then Meal plan, has the method.`;
 if(plan?.length)return `Today’s meals:\n\n${plan.map(x=>`${x.meal}: ${recipes.find(r=>r.id===x.recipeId)?.name}`).join('\n')}`;
 if(left.kcal<150)return 'You are at your calorie target for today. Eat if you are hungry, and start fresh tomorrow.';
 const slot=asked??mealForHour(),share=slot==='Snack'?.2:.35,size={kcal:Math.min(left.kcal,targets.kcal*share),protein:Math.min(left.protein,targets.protein*share)};
 const idea=planMeals(size,[slot],mealPreferences(s.settings),`${dayKey()}-${slot}`)[0],recipe=recipes.find(r=>r.id===idea?.recipeId);
 return `You have ${left.kcal} kcal and ${left.protein} g protein left today.${recipe?` For ${slot==='Snack'?'a snack':slot.toLowerCase()}, try ${recipe.name}: ${sentence(ingredients(idea).map(x=>`${x.grams} g ${x.name.split(',')[0].toLowerCase()}`))}.`:''} Food, then Meal plan, sets out a whole day.`;
}
/** Answers from what is on the device, so they work signed out and offline. */
export function coachAnswer(subject:Subject,data:CoachData,text=''):string {
 const {snapshot:s,profile,workout,food}=data;
 if(subject==='plan')return planAnswer(data);
 if(subject==='meals')return mealsAnswer(data,text);
 if(subject==='macros'){const t=nutritionTargets(workout,profile,s.settings),n=food.totals(s.foods.filter(x=>today(x.occurredAt))),left=(k:'kcal'|'protein'|'carbs'|'fat')=>Math.max(0,Math.round(t[k]-n[k]));return `Left today: ${left('kcal')} kcal, ${left('protein')} g protein, ${left('carbs')} g carbs and ${left('fat')} g fat. Targets are estimates.`}
 if(subject==='week')return weekView(s,profile).map(d=>`${weekday(d.date)}: ${sentence(d.items.map(x=>`${x.label} ${x.detail}${x.done?' (done)':''}`))||'Rest'}`).join('\n');
 if(subject==='streak'){const week=weekProgress(s,s.settings,profile),weeks=consistentWeeks(s,s.settings,profile),lifted=s.sessions.filter(x=>x.endedAt).length;return `${week.done} of ${week.goal} sessions done this week. You have ${weeks} steady ${weeks===1?'week':'weeks'} in a row and ${lifted} ${lifted===1?'workout':'workouts'} logged.`}
 const names=[...workout.exercises,...s.exercises],lately=workedLately(s.sets,names),trained=avatar.muscleStates(s.sets.filter(x=>!x.warmup),names).filter(m=>lately.has(m.muscle)),tired=trained.filter(m=>m.state!=='fresh').sort((x,y)=>x.recoveryPercent-y.recoveryPercent);
 if(!trained.length)return 'Nothing trained in the last week, so everything should be fresh.';
 return `${tired.length?`Still recovering: ${sentence(tired.map(m=>`${label(m.muscle).toLowerCase()} (${Math.round(m.recoveryPercent)}%)`))}. The rest are ready.`:'Everything you trained this week is ready again.'} This is an estimate from your logged sets.`;
}
