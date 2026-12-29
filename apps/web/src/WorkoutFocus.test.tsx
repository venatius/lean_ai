import {expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {workout} from '@lean/workout';
import type {Profile,SetLog} from '@lean/shared';
import {Store,type AppStore} from './store';
import {emptySnapshot} from './model';
import {requireWeight,WorkoutFocus,WorkoutFinishReview,focusOccurredAt} from './WorkoutFocus';

const profile:Profile={id:'profile',name:'Synthetic',age:30,sex:'male',heightCm:175,weightKg:75,activityFactor:1.55,goal:'maintain',targetRateKgPerWeek:0,daysPerWeek:3,sessionMinutes:60,limitations:'',createdAt:'2026-10-18T10:00:00Z'};
const equipment=workout.defaultEquipment[0],plan=workout.generatePlan(profile,equipment),session={id:'session',name:plan.name,planId:plan.id,startedAt:'2026-10-18T10:00:00Z'};
it('focus exposes native numeric entry plus steppers, precise effort and the retained backdate path',()=>{
 const store={workout,equipment,snapshot:structuredClone(emptySnapshot),timer:{end:null}} as unknown as AppStore;
 const html=renderToStaticMarkup(<Store value={store}><WorkoutFocus plan={plan} session={session} onExit={()=>{}} onFinish={()=>{}}/></Store>);
 expect(html).toContain('Decrease Load');expect(html).toContain('Increase Reps');expect(html).toContain('RPE · precise value');
 expect(html).toContain('More options');expect(html).toContain('datetime-local');expect(html).toContain('name="warmup"');expect(html).toContain('name="notes"');
 expect(html).not.toContain('No previous sets');expect(html).not.toContain('Previous:');expect(html).toContain('Next exercise');
});
it('timed focus exposes seconds rather than the legacy reps placeholder',()=>{
 const exercise={...workout.exercises[0],id:'timed-custom',tracking:'seconds' as const};
 const timedPlan={...plan,exercises:[{...plan.exercises[0],exerciseId:exercise.id,reps:1,durationSeconds:45}]};
 const store={workout,equipment,snapshot:{...structuredClone(emptySnapshot),exercises:[exercise]},timer:{end:null}} as unknown as AppStore;
 const html=renderToStaticMarkup(<Store value={store}><WorkoutFocus plan={timedPlan} session={session} onExit={()=>{}} onFinish={()=>{}}/></Store>);
 expect(html).toContain('name="seconds"');expect(html).toContain('45 seconds');expect(html).not.toContain('name="reps"');
});
it('finish review preserves exact saved amounts, warmups and explicit confirm/cancel actions',()=>{
 const exercise=workout.exercises[0];
 const logs:SetLog[]=[{id:'saved',workoutId:session.id,exerciseId:exercise.id,pattern:exercise.pattern,equipmentId:equipment.id,weightKg:5.5,reps:9,rpe:7.5,warmup:true,notes:'',occurredAt:session.startedAt}];
 const html=renderToStaticMarkup(<WorkoutFinishReview session={session} logs={logs} exercises={workout.exercises} onClose={()=>{}} onConfirm={async()=>{}}/>);
 expect(html).toContain('1 set saved');expect(html).toContain('0 working');expect(html).toContain('9 reps');expect(html).toContain('5.5 kg');expect(html).toContain('RPE 7.5');expect(html).toContain('warm-up');expect(html).toContain('Confirm finish workout');expect(html).toContain('Keep training');
});

it('uses distinct actual save instants for untouched timestamps but preserves edited backdates exactly',()=>{
 const input='2020-01-02T10:15';
 const first=focusOccurredAt(input,false,'2026-10-18T10:15:01.123Z');
 const second=focusOccurredAt(input,false,'2026-10-18T10:15:02.456Z');
 expect(first).not.toBe(second);
 expect(focusOccurredAt(input,true,'2026-10-18T10:15:02.456Z')).toBe(new Date(input).toISOString());
});it('keeps fractional load precision independent of equipment increments and integer repetitions',()=>{
 const exercise=workout.exercises.find(e=>e.loadType==='per_dumbbell'&&e.tracking!=='seconds')!;
 const fractionalPlan={...plan,exercises:[{...plan.exercises[0],exerciseId:exercise.id,weightKg:5.1}]};
 const store={workout,equipment:{...equipment,dumbbellStepKg:2.5},snapshot:structuredClone(emptySnapshot),timer:{end:null}} as unknown as AppStore;
 const html=renderToStaticMarkup(<Store value={store}><WorkoutFocus plan={fractionalPlan} session={session} onExit={()=>{}} onFinish={()=>{}}/></Store>);
 expect(html.match(/<input[^>]*name="weight"[^>]*>/)?.[0]).toContain('step="0.1"');
 expect(html.match(/<input[^>]*name="reps"[^>]*>/)?.[0]).toContain('step="1"');
});
it('asks for a real weight on loaded lifts only',()=>{
 const lift=(loadType:string)=>({loadType}) as never;
 for(const value of ['','0'])expect(()=>requireWeight(lift('total'),value)).toThrow('Add the weight');
 expect(()=>requireWeight(lift('total'),'20')).not.toThrow();expect(()=>requireWeight(lift('bodyweight'),'0')).not.toThrow();
});
