import { expect,it } from 'vitest';
import { personalCoachContext,serializeCoachContext } from './personalCoach';
import { emptySnapshot } from './model';
import { workout } from '@lean/workout';
import type { Profile } from '@lean/shared';
const profile:Profile={id:'private-profile-id',name:'Synthetic Person',age:30,sex:'male',heightCm:175,weightKg:75,activityFactor:1.55,goal:'maintain',targetRateKgPerWeek:0,daysPerWeek:3,sessionMinutes:60,limitations:'Avoid jumping',createdAt:'2026-01-01T00:00:00.000Z'};
it('grounds bounded context in own measurements and histories without identity fields or credentials',()=>{
 const snapshot=structuredClone(emptySnapshot);snapshot.chats=Array.from({length:8},(_,i)=>({id:`chat-${i}`,role:'user' as const,text:`Synthetic Person a@example.test https://example.test/?code=secret ${'history '.repeat(70)}`,occurredAt:`2026-10-${String(i+1).padStart(2,'0')}T12:00:00.000Z`}));
 snapshot.weights=[{id:'private-weight-id',weightKg:72,occurredAt:'2026-10-10T12:00:00.000Z'}];
 const equipment=workout.defaultEquipment[0],plan=workout.generatePlan(profile,equipment);
 const context=personalCoachContext(snapshot,profile,equipment,plan,workout.exercises,workout.calculateTargets(profile),[]);
 const summary=serializeCoachContext(context),parsed=JSON.parse(summary);
 expect(summary.length).toBeLessThanOrEqual(5000);expect(parsed.profile.goal).toBe('maintain');expect(parsed.equipment).toContain('per hand');expect(parsed.limitations).toBe('Avoid jumping');
 for(const secret of ['private-profile-id','private-weight-id','Synthetic Person','a@example.test','code=secret','chat-'])expect(summary).not.toContain(secret);
 expect(context.recentChat.length).toBe(6);expect(summary).toContain('72kg');
 const other=personalCoachContext(structuredClone(emptySnapshot),{...profile,goal:'bulk',weightKg:90},equipment,undefined,workout.exercises,workout.calculateTargets({...profile,weightKg:90}),[]);
 const otherSummary=serializeCoachContext(other);expect(otherSummary).not.toContain('72kg');expect(otherSummary).not.toContain('history');expect(other.profile?.weightKg).toBe(90);
});
