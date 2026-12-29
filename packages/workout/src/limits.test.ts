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
it('names the part it did not understand, and ignores good news',()=>{
 expect(limitNote('asthma, no squats')).toMatch(/squat.*could not match “asthma”/s);
 expect(planned('neck pain, no squats').some(e=>e.pattern==='vertical_push'||e.pattern==='squat')).toBe(false);
 for(const text of ['My shoulder is fine','I love squats','I have a pull-up bar']){expect(exercises.some(e=>isExcluded(e,text)),text).toBe(false);expect(limitNote(text),text).toBeNull()}
 for(const text of ['herniated disk','no bench','sore quads','hamstring strain','my shoulder is not good'])expect(exercises.some(e=>isExcluded(e,text)),text).toBe(true);
});
it('fills a 90 minute session and leads a push day with its main lifts',()=>{
 const day=(sessionMinutes:number)=>generatePlan({...profile,daysPerWeek:5,sessionMinutes},defaultEquipment[0],{dayIndex:0}).exercises,sets=(rows:{sets:number}[])=>rows.reduce((n,x)=>n+x.sets,0);
 expect(sets(day(90))).toBeGreaterThan(sets(day(60)));expect(day(60)[0].sets).toBeGreaterThanOrEqual(Math.max(...day(60).map(x=>x.sets)));
 expect(generatePlan({...profile,daysPerWeek:1},defaultEquipment[0],{restSeconds:600}).exercises.length).toBeGreaterThan(2);
});
it('separates good news from the limit next to it',()=>{
 const kept=(text:string,...list:string[])=>{for(const p of list)expect(patterns(text).has(p as never),`${text}: ${p}`).toBe(true)};
 kept('my knee is fine but my shoulder hurts','squat');expect(patterns('my knee is fine but my shoulder hurts').has('vertical_push')).toBe(false);
 kept('bad shoulder and I love squats','squat');expect(patterns('bad shoulder and I love squats').has('vertical_push')).toBe(false);
 for(const text of ['no problem with squats','no pain in my knee',"my knee doesn't hurt",'my shoulder and knee are fine'])expect(exercises.some(e=>isExcluded(e,text)),text).toBe(false);
 for(const text of ['bad shoulder and knee',"my knee doesn't hurt unless I squat",'no squats and lunges'])expect(patterns(text).has('squat'),text).toBe(false);
});
it('never lets good news hide an injury named after it',()=>{
 for(const text of ["my knee doesn't hurt and I have a bad shoulder",'no pain in my knee and shoulder hurts','no knee pain and a bad shoulder','everything is fine except my shoulder','I am healthy apart from a sore shoulder','no injuries but my shoulder is sore',"my knee doesn't hurt, bad shoulder"]){
  expect(patterns(text).has('vertical_push'),text).toBe(false);expect(limitNote(text),text).toContain('shoulder');
 }
 expect(patterns("my knee doesn't hurt and I have a bad shoulder").has('squat')).toBe(true);
});
it('always acts on the injured area, however the good news is worded',()=>{
 const areas=['shoulder','knee','lower back','wrist','elbow','hip','ankle','neck'],missed:string[]=[];
 const dropped=(text:string)=>exercises.filter(e=>isExcluded(e,text)).map(e=>e.id);
 for(const bad of areas){
  const must=dropped(`bad ${bad}`);expect(must.length,bad).toBeGreaterThan(0);
  for(const good of areas.filter(x=>x!==bad))for(const news of [`my ${good} is fine`,`no ${good} pain`,`my ${good} doesn't hurt`,`no pain in my ${good}`,`no problems with my ${good}`,`${good} is healed`])
   for(const hurt of [`my ${bad} hurts`,`I have a bad ${bad}`,`sore ${bad}`,`${bad} injury`])for(const join of [' and ',' but ',', ','. ',' although ',', but '])
    for(const text of [news+join+hurt,hurt+join+news]){const got=new Set(dropped(text));if(!must.every(id=>got.has(id)))missed.push(text)}
 }
 expect(missed.slice(0,12)).toEqual([]);
});
it('treats a named body part as a limit unless it is plainly fine',()=>{
 for(const [bad,area] of [['broken wrist','wrist'],['dislocated shoulder','shoulder'],['slipped disc','back'],['unstable shoulder','shoulder'],['swollen ankle','ankle'],['stiff neck','neck'],['weird clicking hip','hip'],['torn acl','knee'],['new shoulder','shoulder']]){
  for(const text of [`I have a ${bad}`,`I've got a ${bad}`,bad,`my elbow is fine and I have a ${bad}`,`I have a ${bad} but I love training`]){expect(exercises.some(e=>isExcluded(e,text)),text).toBe(true);expect(limitNote(text),text).toContain(area)}
 }
 for(const text of ['my knee is fine and my shoulder is dislocated','I tore my shoulder','shoulder surgery last year','recovering from a shoulder injury'])expect(patterns(text).has('vertical_push'),text).toBe(false);
 for(const text of ['my knees feel great','my shoulder is fully healed','I enjoy squats','I have a squat rack','I am healthy','all good'])expect(limitNote(text),text).toBeNull();
});
