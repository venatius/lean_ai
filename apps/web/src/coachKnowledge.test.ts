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
it('answers the question that was asked, or says nothing',()=>{
 expect(ask('does it hurt to skip a day?')).toContain('Nothing is lost');
 expect(ask('what should I eat before a workout?')).toContain('two to three hours before');
 expect(ask('how do I change my plan?')).toContain('Rebuild this session');
 expect(ask('how much protein in 2 eggs?')).toMatch(/Egg.*13 g protein for 100 g/);
 expect(ask('what did I eat yesterday?')).toBe('Nothing is logged for yesterday.');
 for(const text of ['what should my cat eat?','which gym is cheapest near me?','is fat good for my hair?','can I train with a fever?'])expect(ask(text),text).toBeNull();
 for(const text of ['What should I do today?','What should I eat?','What’s left to eat?','What is my week?','Which muscles are fresh?','How am I doing?','Should I train today?','what can I cook for dinner?'])expect(ask(text),text).toBeTruthy();
});
it('points to people, not workouts, in a crisis',()=>{
 for(const text of ['I want to kill myself','I am suicidal','I want to hurt myself'])expect(ask(text),text).toContain('findahelpline.com');
 expect(ask('should I stop eating to lose weight')).toContain('will not help');expect(ask('I hurt myself lifting')).toContain('Do not train through pain');
});
