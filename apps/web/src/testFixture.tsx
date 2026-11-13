/** Development-only service-injection harness. Not referenced by the production entry. */
import { createRoot } from 'react-dom/client';
import { createData } from '@lean/data';
import { workout } from '@lean/workout';
import { food } from '@lean/food';
import { parseCommand } from '@lean/ai';
import { DEFAULT_SETTINGS,type AIAPI,type Profile } from '@lean/shared';
import { App } from './App';
import '@lean/shared/tokens.css';
if(!import.meta.env.DEV)throw Error('Synthetic fixture is development-only.');
const data=createData({databaseName:'lean-ui-synthetic-fixture'});
const profile:Profile={id:'profile',name:'Synthetic Test',age:30,sex:'male',heightCm:175,weightKg:75,activityFactor:1.55,goal:'maintain',targetRateKgPerWeek:0,daysPerWeek:3,sessionMinutes:60,limitations:'',createdAt:'2026-01-01T00:00:00.000Z'};
if(!(await data.list('profile')).length){await data.save('profile',profile.id,profile);await data.save('settings','settings',structuredClone(DEFAULT_SETTINGS));for(const e of workout.defaultEquipment)await data.save('equipment',e.id,e);const plan=workout.generatePlan(profile,workout.defaultEquipment[0]);await data.save('plan',plan.id,plan)}
const ai:AIAPI={parseCommand,run:async request=>{if(new URL(location.href).searchParams.get('case')==='down')return {ok:false,task:request.task,code:'unavailable',message:'Synthetic all-provider outage',retryAfterMs:1};if(new URL(location.href).searchParams.get('case')==='empty')return {ok:true,task:request.task,provider:'gemini',model:'synthetic-empty',cached:false,result:{items:[],questions:[]}};if(request.task==='food_vision')return {ok:true,task:'food_vision',provider:'gemini',model:'synthetic-vision-fixture',cached:false,result:{items:[{name:'Egg, whole, cooked, hard-boiled',estimatedGrams:100,cookingMethod:'boiled',confidence:.8}],questions:['Any oil or sauce?']}};return {ok:false,task:request.task,code:'unconfigured',message:'Synthetic test has no live AI'}}};
createRoot(document.getElementById('root')!).render(<App data={data} workout={workout} food={food} ai={ai}/>);
