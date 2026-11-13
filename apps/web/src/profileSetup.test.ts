import {expect,it,vi} from 'vitest';
import {persistProfileSetup} from './profileSetup';
import {workout} from '@lean/workout';
import type {Profile,RecordKind} from '@lean/shared';
const profile:Profile={id:'synthetic',name:'Test',age:30,sex:'male',heightCm:175,weightKg:75,activityFactor:1.55,goal:'maintain',targetRateKgPerWeek:0,daysPerWeek:3,sessionMinutes:60,limitations:'',createdAt:'2026-01-01T00:00:00.000Z'};
it('keeps onboarding unpublished if equipment or plan persistence is interrupted',async()=>{
 const rows:RecordKind[]=[];const save=vi.fn(async(kind:RecordKind)=>{if(kind==='plan')throw Error('interrupted');rows.push(kind);});
 await expect(persistProfileSetup(save,profile,workout.defaultEquipment,workout.generatePlan(profile,workout.defaultEquipment[0]))).rejects.toThrow('interrupted');
 expect(rows).toEqual(['equipment','equipment']);expect(rows).not.toContain('profile');
 rows.length=0;await persistProfileSetup(async kind=>{rows.push(kind)},profile,workout.defaultEquipment,workout.generatePlan(profile,workout.defaultEquipment[0]));expect(rows).toEqual(['equipment','equipment','plan','profile']);
});
