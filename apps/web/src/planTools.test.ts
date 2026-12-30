import { expect, it } from 'vitest';
import { parseCommand } from '@lean/ai';
import { DEFAULT_PREFERENCES } from '@lean/workout';
import { SettingsSchema, type Profile, type Settings } from '@lean/shared';
import { activityType, consistentWeeks, planTuning, weekProgress, weekView } from './planTools';
import { carryOn, isPartial, sessionsDone, unfinished } from './sessionFlow';
const at=new Date('2026-12-23T12:00:00'),day=(n:number)=>new Date(at.getTime()-n*86400000).toISOString();
const profile={daysPerWeek:3,sessionMinutes:60} as Profile;
const settings={trainingPreferences:{...DEFAULT_PREFERENCES,mobilityDays:1,activities:[{type:'run',perWeek:1}]}} as unknown as Settings;
const move=(n:number,name:string)=>({id:`${name}${n}`,name,minutes:20,occurredAt:day(n)});
const session=(n:number)=>({id:`s${n}`,startedAt:day(n),endedAt:day(n)}) as never;
it('recognises older typed activity names',()=>{
 for(const [name,type] of [['Morning run','run'],['Swimming','swim'],['Paddle','padel'],['Paddle board','paddleboard'],['Yoga','other']])expect(activityType(move(0,name))).toBe(type);
});
it('counts sessions done on any weekday and caps extras',()=>{
 const p=weekProgress({sessions:[session(0),session(1),session(2)],cardio:[move(0,'Run'),move(1,'Run')]},settings,profile,'2026-12-21');
 expect(p.done).toBe(4);expect(p.goal).toBe(5);
});
it('keeps a steady run of weeks through rest days and an unfinished current week',()=>{
 const sessions=[7,8,9,14,15,16].map(session),cardio=[move(7,'Run'),move(14,'Run')];
 expect(consistentWeeks({sessions,cardio},settings,profile,at)).toBe(2);
 expect(consistentWeeks({sessions:sessions.slice(3),cardio},settings,profile,at)).toBe(0);
});
it('shows one Monday-first week with today marked',()=>{
 const week=weekView({settings,sessions:[],cardio:[]},profile,at);
 expect(week).toHaveLength(7);expect(week[0].date).toBe('2026-12-21');expect(week.filter(x=>x.isToday).map(x=>x.date)).toEqual(['2026-12-23']);
});
it('stops resting an exercise and easing the week when the dates pass',()=>{
 const s={trainingPreferences:{...DEFAULT_PREFERENCES,easyUntil:'2026-12-22',restingExercises:[{id:'a',until:'2026-12-22'},{id:'b',until:'2027-01-01'}]}} as unknown as Settings;
 expect(planTuning(s,'2026-12-23')).toEqual({focus:'balanced',avoid:['b'],easy:false});
});
it('keeps tuned preferences through the settings contract',()=>{
 expect(SettingsSchema.shape.trainingPreferences.parse(settings.trainingPreferences)).toEqual(settings.trainingPreferences);
});
it('understands natural speech for activities, week and meals',()=>{
 const run={type:'log_activity',activity:'run',minutes:30,distanceKm:5};
 for(const t of ['Log a 5 km run in 30 minutes','I ran five k in thirty minutes.','hey lean, i ran 5 kilometers in 30 mins'])expect(parseCommand(t),t).toEqual(run);
 expect(parseCommand('log 20 minutes of swimming')).toEqual({type:'log_activity',activity:'swim',minutes:20});
 expect(parseCommand('I played padel for an hour')).toEqual({type:'log_activity',activity:'padel',minutes:60});
 expect(parseCommand("what's my week?")).toEqual({type:'read',subject:'week'});
 expect(parseCommand('what should I eat')).toEqual({type:'read',subject:'meals'});
 for(const t of ['I did not run for 30 minutes','I ran','run 5 km and log water'])expect(parseCommand(t)?.type??'unknown',t).toBe('unknown');
});
it('moves a session done early to the day it happened without inflating the week',()=>{
 const count=(kind:string,w:ReturnType<typeof weekView>)=>w.flatMap(d=>d.items).filter(x=>x.item.kind===kind).length;
 const week=weekView({settings,sessions:[session(1)],cardio:[move(1,'Run')]},profile,at),tuesday=week[1];
 expect(tuesday.items.filter(x=>x.done).map(x=>x.label)).toEqual(expect.arrayContaining(['Strength','Running']));
 expect(count('strength',week)).toBe(3);expect(count('activity',week)).toBe(1);
 expect(week[0].items.some(x=>x.item.kind==='strength')).toBe(false);
});
it('only asks a new person for what was still possible in their first week',()=>{
 const joined={...profile,createdAt:new Date('2026-12-24T09:00:00').toISOString()} as Profile,late=new Date('2026-12-24T12:00:00');
 const week=weekView({settings,sessions:[],cardio:[]},joined,late);
 expect(week.slice(0,3).every(d=>d.items.length===0)).toBe(true);
 const first=weekProgress({sessions:[],cardio:[]},settings,joined,'2026-12-21');
 expect(first.goal).toBe(week.flatMap(d=>d.items).length);expect(first.goal).toBeLessThan(5);
 expect(weekProgress({sessions:[],cardio:[]},settings,joined,'2026-12-28').goal).toBe(5);
});
it('leaves the week open after a partly done session',()=>{
 const part={...(session(0) as object),partial:true} as never;
 expect(weekProgress({sessions:[part],cardio:[]},settings,profile,'2026-12-21').done).toBe(0);
 expect(weekView({settings,sessions:[part],cardio:[]},profile,at).flatMap(d=>d.items).filter(x=>x.item.kind==='strength'&&x.done)).toHaveLength(0);
 expect(isPartial(1,21)).toBe(true);expect(isPartial(11,21)).toBe(false);expect(isPartial(3)).toBe(false);
 expect(sessionsDone([{id:'a',name:'',planId:'plan-HOME-1-0',startedAt:day(1),endedAt:day(1)},{id:'b',name:'',planId:'plan-HOME-1-1',startedAt:day(0),endedAt:day(0),partial:true}],3)).toBe(1);
});
it('offers to carry on a partly done workout for a week, at the same place',async()=>{
 const at=new Date(),ago=(days:number)=>new Date(at.getTime()-days*864e5).toISOString(),part=(days:number)=>({id:'p',name:'Upper',planId:'plan-HOME-1-0',startedAt:ago(days),endedAt:ago(days),partial:true}),plans=[{id:'plan-HOME-1-0',equipmentId:'HOME'}] as never;
 expect(unfinished({sessions:[part(2)],plans},'HOME')?.id).toBe('p');
 expect(unfinished({sessions:[part(8)],plans},'HOME')).toBeUndefined();expect(unfinished({sessions:[part(2)],plans},'GYM')).toBeUndefined();
 expect(unfinished({sessions:[part(2),{id:'n',name:'Upper',planId:'plan-HOME-1-0',startedAt:ago(1),endedAt:ago(1)}],plans},'HOME')).toBeUndefined();
 const saved:object[]=[];await carryOn({save:async(_:string,x:object)=>{saved.push(x)}} as never,part(2));
 expect(saved[0]).toMatchObject({id:'p'});expect(saved[0]).not.toHaveProperty('endedAt');expect(saved[0]).not.toHaveProperty('partial');expect((saved[0] as {startedAt:string}).startedAt>ago(1)).toBe(true);
});
