import {VoiceToolSchema,type VoiceTool} from '@lean/shared';
export function parseCommand(text:string):VoiceTool {
 const t=text.toLowerCase().trim().replace(/[’]/g,"'").replace(/[?!.]$/,''); let result:unknown={type:'unknown'}; let m:RegExpMatchArray|null;
 if (/\b(and|then|or|not|don't log)\b/.test(t)) return {type:'unknown'};
 if (/^(switch (my equipment )?to|use) (home|gym)( equipment)?$/.test(t)||/^train at (the )?(home|gym) today$/.test(t)) result={type:'switch_equipment',equipmentId:t.includes('home')?'HOME':'GYM'};
 else if ((m=t.match(/^(?:log|add|i drank) (\d+(?:\.\d+)?) (ml|litre|litres|liter|liters)(?: of)? water$/))) result={type:'water',ml:Number(m[1])*(m[2]==='ml'?1:1000)};
 else if ((m=t.match(/^(?:start a|set a timer for|rest for) (\d+) (second|seconds|minute|minutes)(?: rest)?(?: timer)?$/))) result={type:'timer',seconds:Number(m[1])*(m[2].startsWith('minute')?60:1)};
 else if (/^(stop the timer|cancel my rest timer)$/.test(t)) result={type:'stop_timer'};
 else if (/^(show today's plan|read today's workout|what am i training today|tell me my exercise plan)$/.test(t)) result={type:'read',subject:'plan'};
 else if (/^(how many calories are left|show my remaining macros|how much protein do i need today|what are my macros left today)$/.test(t)) result={type:'read',subject:'macros'};
 else if (/^(show muscle recovery|are my legs recovered|which muscles are fresh|tell me my recovery status)$/.test(t)) result={type:'read',subject:'recovery'};
 else if (/^(show my streak|what is my streak)$/.test(t)) result={type:'read',subject:'streak'};
 else if ((m=t.match(/^(?:log|add|i ate) (\d+(?:\.\d+)?) (?:g|grams) ([a-z][a-z '-]{0,100})$/))) result={type:'log_food',grams:Number(m[1]),name:m[2]};
 else if ((m=t.match(/^(?:log(?: a set of)?|record|add) (\d+) reps at (\d+(?:\.\d+)?) kg$/))) result={type:'log_set',reps:Number(m[1]),weightKg:Number(m[2])};
 else if ((m=t.match(/^(?:log|record) (\d+) seconds(?: at (\d+(?:\.\d+)?) kg)?$/))) result={type:'log_set',reps:1,durationSeconds:Number(m[1]),weightKg:Number(m[2]??0)};
 else if (/^(i don't have this exercise equipment|swap this exercise for an alternative)$/.test(t)) result={type:'swap_exercise'};
 const parsed=VoiceToolSchema.safeParse(result); return parsed.success?parsed.data:{type:'unknown'};
}
