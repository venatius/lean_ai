import type {Exercise,WorkoutPlan} from '@lean/shared';
import {Modal,AsyncForm} from './ui';
export function ReadinessReview({before,after,exercises,approve,close}:{before:WorkoutPlan;after:WorkoutPlan;exercises:Exercise[];approve:()=>Promise<void>;close:()=>void}){
 return <Modal title="Review today’s readiness adjustment" onClose={close}><p>Your exercises, loads, notes and logged history stay intact. Only planned working sets change after your approval.</p><ul>{after.exercises.map(item=><li key={item.id}>{exercises.find(x=>x.id===item.exerciseId)?.name??item.exerciseId}: {before.exercises.find(x=>x.id===item.id)?.sets} → {item.sets} sets</li>)}</ul><AsyncForm label="Approve readiness adjustment" onSubmit={approve}><p className="fine-print">An active workout is never changed by a readiness check-in.</p></AsyncForm></Modal>;
}
