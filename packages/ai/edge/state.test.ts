import {expect,it} from 'vitest';
import {createSupabaseState} from './state';
import type {AIResponse} from '../../shared/src/index';

const result:AIResponse={ok:true,task:'food_vision',provider:'gemini_lite',model:'test-model',cached:false,result:{items:[{name:'banana',estimatedGrams:118,cookingMethod:'raw',confidence:.95}],questions:[]}};
it('accepts an empty successful PostgREST cache write without discarding the vision result',async()=>{
 const requests:RequestInit[]=[];
 const store=createSupabaseState('https://example.invalid','test-service-key',async(_url,options)=>{requests.push(options!);return new Response(null,{status:201});});
 await expect(store.cache('test-owner','a'.repeat(64),result)).resolves.toBeUndefined();
 const headers=new Headers(requests[0].headers);
 expect(headers.get('apikey')).toBe('test-service-key');
 expect(headers.has('Authorization')).toBe(false);
});
it('requires affirmative JSON for quota reservations even with a successful empty response',async()=>{
 const store=createSupabaseState('https://example.invalid','test-service-key',async()=>new Response(null,{status:200}));
 await expect(store.reserve('test-owner','test:model',20)).resolves.toBe(false);
});
