import { expect, it } from 'vitest';
import { workout } from '@lean/workout';
import { food } from '@lean/food';
import type { Profile } from '@lean/shared';
import { emptySnapshot } from './model';
import { localReply } from './coachKnowledge';
const profile:Profile={id:'p',name:'Test',age:20,sex:'male',heightCm:178,weightKg:70,activityFactor:1.55,goal:'recomp',targetRateKgPerWeek:0,daysPerWeek:4,sessionMinutes:60,limitations:'',createdAt:'2026-01-01T00:00:00.000Z'};
const ask=(text:string)=>localReply(text,{snapshot:structuredClone(emptySnapshot),profile,workout,food});
it('puts safety ahead of any training answer',()=>{
 expect(ask('My shoulder hurts, should I train?')).toContain('Do not train through pain');
 expect(ask('I get chest pain when I run')).toContain('urgent medical help');
});
it('answers everyday questions from the device',()=>{
 expect(ask('Can I eat pizza?')).toMatch(/Cheese pizza.*it fits/s);expect(ask('How much protein in eggs?')).toContain('Egg');
 expect(ask('How do I do a pull-up?')).toMatch(/^Pull-up:/);expect(ask('bench press form')).toMatch(/bench press:/);
 expect(ask('Should I take creatine?')).toContain('3 to 5 g');expect(ask('How much water should I drink?')).toContain('2.25 L');
 expect(ask('Can I get taller?')).toContain('Mobility');expect(ask('How much protein do I have left?')).toContain('Left today');
});
it('stays quiet about things it does not know',()=>{for(const text of ['What is the capital of France?','I ate a lot today'])expect(ask(text),text).toBeNull()});
