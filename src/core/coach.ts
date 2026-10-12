export type Intent={type:'read';subject:'macros'|'plan'|'recovery'|'streak'}|{type:'timer';seconds:number}|{type:'stopTimer'}|{type:'switch';profile:'home'|'gym'}|{type:'logSet';reps:number;weight:number}|{type:'water';ml:number}|{type:'unknown'};
export function parseCommand(text:string):Intent{
 const s=text.toLowerCase().trim();if(/stop|cancel/.test(s)&&/timer|rest/.test(s))return {type:'stopTimer'};
 if(/timer|rest/.test(s)){const n=s.match(/(\d+)\s*(minute|min|second|sec|s\b)/);if(n){const seconds=Number(n[1])*(n[2].startsWith('min')?60:1);if(seconds>0&&seconds<=3600)return {type:'timer',seconds};}}
 if(/switch|change|use/.test(s)&&/home|gym/.test(s))return {type:'switch',profile:s.includes('gym')?'gym':'home'};
 if(/water|drink|drank/.test(s)){const n=s.match(/(\d+(?:\.\d+)?)\s*(ml|milliliter|litre|liter|l\b)/);if(n){const ml=Number(n[1])*(n[2]==='ml'||n[2].startsWith('milli')?1:1000);if(ml>0&&ml<=5000)return {type:'water',ml};}}
 if(/log|did|record|add/.test(s)&&/rep/.test(s)){const reps=s.match(/(\d+)\s*rep/);const weight=s.match(/(\d+(?:\.\d+)?)\s*(kg|kilo)/);if(reps&&Number(reps[1])>0&&Number(reps[1])<=100)return {type:'logSet',reps:Number(reps[1]),weight:weight?Number(weight[1]):0};}
 if(/macro|calorie|protein|carbs|fat left/.test(s))return {type:'read',subject:'macros'};
 if(/recovery|recover|muscle|sore/.test(s))return {type:'read',subject:'recovery'};
 if(/plan|workout|train today/.test(s))return {type:'read',subject:'plan'};
 if(/streak|consistency/.test(s))return {type:'read',subject:'streak'};
 return {type:'unknown'};
}
