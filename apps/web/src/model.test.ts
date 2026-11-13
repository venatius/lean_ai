import { describe,it,expect } from 'vitest';
import { dayKey,dateFromInput,progress,currentSettings } from './model';
import { validatePlan,estimatedSessionMinutes } from './planValidation';
import { workout } from '@lean/workout';
import { DEFAULT_SETTINGS,type Profile,type SetLog } from '@lean/shared';
const profile:Profile={id:'synthetic',name:'Test',age:30,sex:'male',heightCm:175,weightKg:75,activityFactor:1.55,goal:'maintain',targetRateKgPerWeek:0,daysPerWeek:3,sessionMinutes:60,limitations:'',createdAt:'2026-01-01T00:00:00.000Z'};
const equipment=workout.defaultEquipment[0];
describe('UI domain decisions',()=>{
 it('upgrades only untouched legacy default chains and preserves explicit selections',()=>{
  const old={...structuredClone(DEFAULT_SETTINGS),providerOrder:{...DEFAULT_SETTINGS.providerOrder,coach_text:['gemini','groq','openrouter','cloudflare'] as typeof DEFAULT_SETTINGS.providerOrder.coach_text}};
  expect(currentSettings(old).providerOrder.coach_text).toEqual(['gemini','gemini_lite','groq','openrouter','cloudflare']);
  const custom={...old,providerOrder:{...old.providerOrder,coach_text:['groq'] as typeof old.providerOrder.coach_text}};expect(currentSettings(custom)).toBe(custom);
  const explicit={...old,modelOrder:{coach_text:[]}};expect(currentSettings(explicit)).toBe(explicit);expect(old.providerOrder.coach_text).not.toContain('gemini_lite');
 });
 it('keeps local date boundaries and rejects future logs',()=>{expect(dayKey(new Date(2026,0,2,0,5))).toBe('2026-01-02');expect(()=>dateFromInput('invalid')).toThrow();expect(()=>dateFromInput('2100-01-01T12:00')).toThrow();});
 it('counts consecutive local dates once and ignores warmups',()=>{const at=new Date(2026,0,3,12),logs=[1,2,2,3].map((day,i)=>({id:String(i),workoutId:'w',exerciseId:'e',pattern:'squat',equipmentId:'HOME',weightKg:10,reps:10,rpe:8,warmup:false,notes:'',occurredAt:new Date(2026,0,day,10).toISOString()} as SetLog));const p=progress([...logs,{...logs[0],id:'warm',warmup:true}],[],[],at);expect(p.streak).toBe(3);expect(p.xp).toBe(40);expect(p.days).toBe(3)});
 it('rejects infeasible manual or AI plan edits and excessive home load',()=>{const plan=workout.generatePlan(profile,equipment);expect(()=>validatePlan(plan,equipment,workout.exercises,workout)).not.toThrow();const weighted=plan.exercises.find(p=>workout.exercises.find(e=>e.id===p.exerciseId)?.loadType==='per_dumbbell')!;expect(()=>validatePlan({...plan,exercises:[{...weighted,weightKg:13}]},equipment,workout.exercises,workout)).toThrow(/limit/);expect(()=>validatePlan({...plan,exercises:[{...weighted,exerciseId:'unknown'}]},equipment,workout.exercises,workout)).toThrow(/unavailable/)});
 it('estimates session time from actual set and rest prescriptions',()=>{const plan=workout.generatePlan(profile,equipment);expect(estimatedSessionMinutes({...plan,exercises:[{id:'1',exerciseId:'e',sets:3,reps:10,weightKg:0,restSeconds:60,tempo:'',notes:''}]})).toBe(6)});
});
