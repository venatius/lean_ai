import { describe,it,expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MUSCLES, type Exercise, type SetLog } from '@lean/shared';
import { avatar, MuscleAvatar, RECOVERY_HOURS } from './index';
import { front,back } from './anatomy';
const now=new Date('2026-10-12T12:00:00Z');
const exercise:Exercise={id:'press',name:'Press',pattern:'horizontal_push',primaryMuscles:['chest'],secondaryMuscles:['triceps'],equipment:[],loadType:'bodyweight',repMin:5,repMax:20,instructions:['Press'],source:'synthetic',unilateral:false};
const log=(overrides:Partial<SetLog>={}):SetLog=>({id:'set',workoutId:'w',exerciseId:'press',pattern:'horizontal_push',equipmentId:'HOME',weightKg:0,reps:10,rpe:8,warmup:false,notes:'',occurredAt:now.toISOString(),...overrides});
const states=(logs:SetLog[],exercises:Exercise[]=[exercise],date=now)=>avatar.muscleStates(logs,exercises,date);
describe('recovery model',()=>{
 it('returns every frozen muscle, fresh with no history',()=>{const s=states([]);expect(s.map(x=>x.muscle)).toEqual(MUSCLES);expect(s.every(x=>x.recoveryPercent===100&&x.hoursRemaining===0&&x.state==='fresh')).toBe(true);});
 it('ignores warmups and apportions secondary hard sets',()=>{const s=states([log(),log({id:'warm',warmup:true})]);expect(s.find(x=>x.muscle==='chest')?.weeklySets).toBe(1);expect(s.find(x=>x.muscle==='triceps')?.weeklySets).toBe(.5);});
 it('uses Monday local calendar boundaries and excludes future logs',()=>{const monday=new Date(now);monday.setHours(0,0,0,0);monday.setDate(monday.getDate()-((monday.getDay()+6)%7));const s=states([log({id:'before',occurredAt:new Date(+monday-1).toISOString()}),log({id:'start',occurredAt:monday.toISOString()}),log({id:'future',occurredAt:new Date(+now+1).toISOString()})]);expect(s[0].weeklySets).toBe(1);});
 it('old logs affect recovery independently of current week',()=>{const date=new Date(now);date.setHours(1,0,0,0);const s=states(Array.from({length:8},(_,i)=>log({id:String(i),occurredAt:new Date(+date-2*3600000).toISOString()})),[exercise],date);expect(s[0].weeklySets).toBe(0);expect(s[0].recoveryPercent).toBeLessThan(50);});
 it('timed holds use effort without interpreting placeholder rep1',()=>{const ex={...exercise,tracking:'seconds' as const};expect(states([log({reps:1,durationSeconds:60})],[ex])[0].recoveryPercent).toBe(states([log({reps:50,durationSeconds:60})],[ex])[0].recoveryPercent);expect(()=>states([log()],[ex])).toThrow('durationSeconds');});
 it('decays monotonically to full recovery over muscle-size windows',()=>{const logs=Array.from({length:8},(_,i)=>log({id:String(i)}));const values=[0,12,24,48,72].map(h=>states(logs,[exercise],new Date(+now+h*3600000))[0]);expect(values[0].state).toBe('fatigued');expect(values[4].recoveryPercent).toBe(100);for(let i=1;i<values.length;i++){expect(values[i].recoveryPercent).toBeGreaterThanOrEqual(values[i-1].recoveryPercent);expect(values[i].hoursRemaining).toBeLessThanOrEqual(values[i-1].hoursRemaining);}});
 it('public scalar validates and decays',()=>{expect(avatar.recoveryPercent(0,1,0)).toBe(100);expect(avatar.recoveryPercent(8,1,60)).toBe(100);for(const args of [[NaN,1,0],[-1,1,0],[1,2,0],[1,1,-1],[1,1,Infinity]])expect(()=>avatar.recoveryPercent(...args as [number,number,number])).toThrow();});
 it('validates records and leaves immutable input untouched',()=>{const logs=[Object.freeze(log())];const before=JSON.stringify(logs);states(logs);expect(JSON.stringify(logs)).toBe(before);expect(()=>states([log({rpe:NaN})])).toThrow();expect(()=>states([],[],new Date(NaN))).toThrow();expect(()=>states([log(),log()])).toThrow('Duplicate');expect(()=>states([],[exercise,exercise])).toThrow('Duplicate');});
 it('never double counts overlapping primary/secondary tags',()=>{expect(states([log()],[{...exercise,secondaryMuscles:['chest','triceps','triceps']}])[0].weeklySets).toBe(1);});
});
describe('original anatomical frontend',()=>{
 it('distinguishes unknown recovery from logged fresh muscles without hiding selection',()=>{
  const html=renderToStaticMarkup(<MuscleAvatar states={states([])} mode="recovery" observedMuscles={['chest']} selected="biceps" onSelect={()=>{}}/>);
  expect(html).toMatch(/data-muscle="chest" data-state="fresh"/);
  expect(html).toMatch(/data-muscle="biceps" data-state="unknown" data-level="none"/);
  expect(html).toContain('aria-label="biceps: no logged effort; recovery unknown" aria-pressed="true"');
  expect(html).not.toContain('biceps: 100%');
 });
 it('does not turn untrained volume or targeted modes into unknown recovery',()=>{
  for(const mode of ['volume','targeted','live'] as const){
   const html=renderToStaticMarkup(<MuscleAvatar states={states([])} mode={mode} observedMuscles={[]}/>);
   expect(html).not.toContain('data-state="unknown"');
   expect(html).not.toContain('recovery unknown');
  }
 });
 it('selects the same muscle by tap, Enter and Space; ignores other keys',()=>{
  const selected:string[]=[];
  const tree=MuscleAvatar({states:[],onSelect:m=>selected.push(m)});
  const svg=tree.props.children[0];
  const group=svg.props.children[2][0];
  let prevented=0;
  group.props.onClick();
  for(const key of ['Enter',' ','Escape'])group.props.onKeyDown({key,preventDefault:()=>prevented++});
  expect(selected).toEqual(['chest','chest','chest']);expect(prevented).toBe(2);
 });
 it('keeps every muscle-specific window within 48–72 hours',()=>{expect(Object.keys(RECOVERY_HOURS)).toHaveLength(18);expect(Object.values(RECOVERY_HOURS).every(n=>n>=48&&n<=72)).toBe(true);expect(RECOVERY_HOURS.chest).toBeGreaterThan(RECOVERY_HOURS.biceps);});
 it('covers all 18 with distinct front/back geometry',()=>{expect(new Set([...front,...back].map(r=>r.muscle)).size).toBe(18);expect(front.map(r=>r.path)).not.toEqual(back.map(r=>r.path));expect(new Set([...front,...back].map(r=>r.path)).size).toBeGreaterThanOrEqual(18);});
 it('renders every mode and accessible muscle buttons, selection, labels',()=>{for(const mode of ['recovery','volume','targeted','live'] as const){const html=renderToStaticMarkup(<MuscleAvatar states={states([log()])} mode={mode} targeted={['chest']} selected="chest" onSelect={()=>{}}/>);expect(html).toContain('role="button"');expect(html).toContain('tabindex="0"');expect(html).toContain('aria-pressed="true"');expect(html).toContain('aria-label="chest:');expect(html).toContain(`data-mode="${mode}"`);}});
 it('back view exposes posterior muscles and honest estimate text',()=>{const html=renderToStaticMarkup(<MuscleAvatar states={[]} view="back"/>);expect(html).toContain('data-muscle="glutes"');expect(html).toContain('not measured physiology');expect(html).not.toContain('role="button"');});
});
