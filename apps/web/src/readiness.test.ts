import {it,expect} from 'vitest';
import {readinessPlan} from './readiness';
import type {WorkoutPlan} from '@lean/shared';
import {samePayload} from '@lean/data';
const plan:WorkoutPlan={id:'test',name:'Original',equipmentId:'HOME',dayIndex:0,week:1,createdAt:'2026-01-01T00:00:00.000Z',warnings:[],exercises:[{id:'one',exerciseId:'db-row',sets:5,reps:10,weightKg:10,restSeconds:90,tempo:'3-1-1',notes:'My custom note',supersetId:'pair'}]};
it('preserves movement edits and uses the stable baseline across repeated check-ins',()=>{
 const tired=readinessPlan(plan,.65,'2026-01-01',60);expect(tired.exercises[0]).toEqual({...plan.exercises[0],sets:3});expect(plan.exercises[0].sets).toBe(5);
 expect(readinessPlan(tired,.65,'2026-01-01',60).exercises[0].sets).toBe(3);
 expect(readinessPlan(tired,1.1,'2026-01-01',60).exercises[0].sets).toBe(6);
 const manual={...tired,exercises:[{...tired.exercises[0],sets:8}]};expect(readinessPlan(manual,1,'2026-01-01',60).exercises[0].sets).toBe(8);
});
it('caps raised sets to the time budget without removing movements',()=>{
 const adjusted=readinessPlan(plan,1.1,'2026-01-01',12);expect(adjusted.exercises).toHaveLength(1);expect(adjusted.exercises[0].sets).toBe(2);
});
it('does not mistake cloud JSON key ordering for an intervening plan change',()=>{
 const reordered={...Object.fromEntries(Object.entries(plan).reverse()),exercises:plan.exercises.map(item=>Object.fromEntries(Object.entries(item).reverse()))};
 expect(JSON.stringify(reordered)).not.toBe(JSON.stringify(plan));expect(samePayload(reordered,plan)).toBe(true);
 expect(samePayload({...plan,exercises:[{...plan.exercises[0],sets:4}]},plan)).toBe(false);
});
