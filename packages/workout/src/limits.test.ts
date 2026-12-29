import { describe, expect, it } from 'vitest';
import type { Profile } from '@lean/shared';
import { defaultEquipment, exercises, generatePlan, isExcluded, limitNote } from './index';

const profile:Profile={id:'p',name:'Test',age:20,sex:'male',heightCm:178,weightKg:70,activityFactor:1.55,goal:'recomp',targetRateKgPerWeek:0,daysPerWeek:4,sessionMinutes:60,limitations:'',createdAt:'2026-01-01T00:00:00.000Z'};
const patterns=(limitations:string)=>new Set(exercises.filter(e=>!isExcluded(e,limitations)).map(e=>e.pattern));
const planned=(limitations:string,gym=0)=>[0,1,2,3].flatMap(dayIndex=>generatePlan({...profile,limitations},defaultEquipment[gym],{dayIndex}).exercises.map(x=>exercises.find(e=>e.id===x.exerciseId)!));

describe('plain-word training limits',()=>{
 it('keeps overhead work out of every session for a sore shoulder',()=>{
  for(const gym of [0,1])expect(planned('Bad shoulder, no overhead press',gym).some(e=>['vertical_push','shoulder_abduction'].includes(e.pattern))).toBe(false);
  expect(limitNote('Bad shoulder, no overhead press')).toContain('overhead presses');
 });
 it('understands movements and areas people name',()=>{
  expect(patterns('no squats').has('squat')).toBe(false);expect(patterns('Knee pain').has('squat')).toBe(false);
  expect(planned('no pull ups').some(e=>/Pull-up/.test(e.name))).toBe(false);
  expect(isExcluded(exercises.find(e=>e.id==='barbell_rdl')!,'lower back injury')).toBe(true);
  expect(patterns('avoid shoulder press').has('shoulder_abduction')).toBe(true);
 });
 it('does not treat good news or an empty answer as a limit',()=>{
  for(const text of ['','None','no knee pain','No injuries','no current shoulder problems']){expect(exercises.some(e=>isExcluded(e,text))).toBe(false);expect(limitNote(text)).toBeNull()}
 });
 it('says so when nothing matched, and keeps the older exact codes working',()=>{
  expect(limitNote('asthma')).toContain('could not match');expect(patterns('exclude:pattern:squat').has('squat')).toBe(false);
 });
});
it('gives every planned exercise at least two sets and a personal starting weight',()=>{
 for(const gear of defaultEquipment)for(let dayIndex=0;dayIndex<4;dayIndex++)for(const item of generatePlan(profile,gear,{dayIndex}).exercises)expect(item.sets).toBeGreaterThanOrEqual(2);
 const bench=(weightKg:number)=>generatePlan({...profile,weightKg},defaultEquipment[0],{}).exercises.find(x=>x.exerciseId==='db_bench')!.weightKg;
 expect(bench(70)).toBe(7);expect(bench(200)).toBeLessThanOrEqual(12);expect(bench(40)).toBeLessThan(bench(70));
});
it('uses the rest time chosen in Settings',()=>{
 const rest=(restSeconds?:number)=>Math.min(...generatePlan(profile,defaultEquipment[0],{restSeconds}).exercises.map(x=>x.restSeconds));
 expect(rest()).toBe(90);expect(rest(60)).toBe(60);
});
