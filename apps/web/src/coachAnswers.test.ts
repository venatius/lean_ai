import { expect, it } from 'vitest';
import { parseCommand } from '@lean/ai';
import { questionSubject } from './coachAnswers';
it('works out what a plain question is about',()=>{
 for(const [text,subject] of [['Should I train today?','plan'],["what's next",'plan'],['What can I cook for dinner?','meals'],['how much protein have I had','macros'],['Am I too sore to lift?','recovery'],['how was my week','week'],['Am I doing well?','streak']])expect(questionSubject(text),text).toBe(subject);
});
it('leaves statements, injuries and unrelated questions alone',()=>{
 for(const text of ['I ate a lot today','My knee hurts, should I train?','Is chest pain normal after a workout?','What is the capital of France?'])expect(questionSubject(text),text).toBeNull();
});
it('answers every suggestion chip without cloud AI',()=>{
 for(const text of ['What should I do today?','What should I eat?','What’s left to eat?','What is my week?','Which muscles are fresh?','How am I doing?'])expect(parseCommand(text).type,text).toBe('read');
});
