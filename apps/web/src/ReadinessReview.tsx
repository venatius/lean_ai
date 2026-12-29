import type {Exercise,WorkoutPlan} from '@lean/shared';
import {Modal,AsyncForm} from './ui';
export function ReadinessReview({before,after,exercises,approve,close}:{before:WorkoutPlan;after:WorkoutPlan;exercises:Exercise[];approve:()=>Promise<void>;close:()=>void}){
 return <Modal title="Adjust today’s sets?" onClose={close}><p>Based on your check-in, Lean suggests this for today. Exercises and weights stay the same.</p><ul>{after.exercises.filter(item=>before.exercises.find(x=>x.id===item.id)?.sets!==item.sets).map(item=><li key={item.id}>{exercises.find(x=>x.id===item.exerciseId)?.name??item.exerciseId}: {before.exercises.find(x=>x.id===item.id)?.sets} → {item.sets} sets</li>)}</ul><AsyncForm label="Use these sets today" onSubmit={approve}><></></AsyncForm><button className="secondary full" onClick={close}>Keep my plan</button></Modal>;
}
