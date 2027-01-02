import {VoiceToolSchema,type VoiceTool} from '@lean/shared';
const units=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'];
const tens=['twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
/** Speech services return words, spoken units and polite openings. Turn them into the typed form. */
function spoken(text:string):string {
 return text.replace(/^(?:(?:hey |ok |okay )?lean,? )?(?:(?:can|could) you )?(?:please )?/,'').replace(/ please$/,'')
  .replace(new RegExp(`\\b(${tens.join('|')})(?:[ -](${units.slice(1,10).join('|')}))?\\b`,'g'),(_,t:string,u?:string)=>String((tens.indexOf(t)+2)*10+(u?units.indexOf(u):0)))
  .replace(new RegExp(`\\b(${units.join('|')})\\b`,'g'),x=>String(units.indexOf(x)))
  .replace(/(\d+(?:\.\d+)?)(kg|km|k|ml|g)\b/g,'$1 $2').replace(/\b(?:kilos?|kgs|kilograms?)\b/g,'kg').replace(/\b(?:k|kms|kilomet(?:er|re)s?)\b/g,'km').replace(/\b(\d{3,5}) ?(?:m|met(?:er|re)s)\b/g,(_,n:string)=>`${Number(n)/1000} km`).replace(/\bmins?\b/g,'minutes').replace(/\b(?:an|1) hour and a half\b/g,'90 minutes').replace(/\b(an|\d+) hours? (?:and )?(\d+) minutes\b/g,(_,h:string,n:string)=>`${(h==='an'?1:Number(h))*60+Number(n)} minutes`).replace(/\bhalf an hour\b/g,'30 minutes').replace(/\b1 hour\b/g,'60 minutes').replace(/\ban hour\b/g,'60 minutes').replace(/\b(\d+) hours\b/g,(_,n:string)=>`${Number(n)*60} minutes`).replace(/\bmillilit(?:er|re)s?\b/g,'ml');
}
const moves:Record<string,string>={run:'run',ran:'run',running:'run',jog:'run',jogged:'run',swim:'swim',swam:'swim',swimming:'swim',walk:'walk',walked:'walk',walking:'walk',cycle:'cycle',cycled:'cycle',cycling:'cycle',ride:'cycle',biked:'cycle',biking:'cycle',rode:'cycle',padel:'padel',paddleboard:'paddleboard',paddleboarded:'paddleboard',paddleboarding:'paddleboard',tennis:'tennis',football:'football',basketball:'basketball',hike:'hike',hiked:'hike',hiking:'hike',row:'row',rowed:'row',rowing:'row'};
function activity(text:string):unknown {
 const t=text.replace(/\bbike ride\b/,'ride').replace(/\brode (?:my |the |a )?bike\b/,'rode').replace(/ with (?!\d)[a-z' ]+$/,'').replace(/^(?:i(?:'ve)? )?(?:just )?(?:finished|had|went for|did) (?:a |an |my )?/,'did ').replace(/^(?:i(?:'ve)? )?(?:just )?(?=\w)/,'');
 const word=Object.keys(moves).join('|');
 let m=t.match(new RegExp(`^(?:i (?:just )?)?(?:log|record|add|did|went)? ?(?:a |an )?(?:(\\d+(?:\\.\\d+)?) km )?(${word})(?: (\\d+(?:\\.\\d+)?) km)? (?:in|for) (\\d+(?:\\.\\d+)?) minutes$`));
 if(m)return {type:'log_activity',activity:moves[m[2]],minutes:Number(m[4]),...(m[1]??m[3]?{distanceKm:Number(m[1]??m[3])}:{})};
 m=t.match(new RegExp(`^(?:i (?:just )?)?(?:log|record|add|did|played) (?:(\\d+(?:\\.\\d+)?) minutes of )?(${word})(?: for (\\d+(?:\\.\\d+)?) minutes)?$`));
 if(!m){const n=t.match(new RegExp(`^(?:log|record|add|did) (?:a )?(\\d+(?:\\.\\d+)?)[ -]minutes? (${word})$`));if(n)return {type:'log_activity',activity:moves[n[2]],minutes:Number(n[1])}}
 return m&&(m[1]??m[3])?{type:'log_activity',activity:moves[m[2]],minutes:Number(m[1]??m[3])}:null;
}
/** "Ran 9 km in 51 minutes this morning" is the run. The time of day is not part of it. */
const withoutTime=(t:string)=>t.replace(/^(?:earlier today|earlier|today|this morning|this afternoon|this evening|tonight),? /,'').replace(/,? (?:earlier today|earlier|today|just now|this morning|this afternoon|this evening|tonight)$/,'').replace(/ (?:earlier today|today|this morning|this afternoon|this evening|tonight)(?= (?:in|for) \d)/,'');
export function parseCommand(text:string):VoiceTool {
 const t=spoken(text.toLowerCase().trim().replace(/[’]/g,"'").replace(/[?!.]$/,'')); let result:unknown={type:'unknown'}; let m:RegExpMatchArray|null;
 if (/\b(and|then|or|not|don't log)\b/.test(t)) return {type:'unknown'};
 if (/^(switch (my equipment )?to|use) (home|gym)( equipment)?$/.test(t)||/^train at (the )?(home|gym) today$/.test(t)) result={type:'switch_equipment',equipmentId:t.includes('home')?'HOME':'GYM'};
 else if ((m=withoutTime(t).match(/^(?:log|add|(?:i )?(?:just )?(?:drank|had)) (a|\d+(?:\.\d+)?) (ml|litres?|liters?|glass(?:es)?)(?: of)? water$/))) result={type:'water',ml:(m[1]==='a'?1:Number(m[1]))*(m[2]==='ml'?1:m[2].startsWith('glass')?250:1000)};
 else if ((m=t.match(/^(?:start a|set a timer for|rest for) (\d+) (second|seconds|minute|minutes)(?: rest)?(?: timer)?$/))) result={type:'timer',seconds:Number(m[1])*(m[2].startsWith('minute')?60:1)};
 else if (/^(stop the timer|cancel my rest timer)$/.test(t)) result={type:'stop_timer'};
 else if (/^(show today's plan|read today's workout|what am i training today|tell me my exercise plan|what should i do today|what should i train today|what's today's workout|what is today's workout)$/.test(t)) result={type:'read',subject:'plan'};
 else if (/^(how many calories are left|show my remaining macros|how much protein do i need today|what are my macros left today|what's left to eat|what is left to eat)$/.test(t)) result={type:'read',subject:'macros'};
 else if (/^(show muscle recovery|are my legs recovered|which muscles are fresh|tell me my recovery status|what's recovered|what is recovered)$/.test(t)) result={type:'read',subject:'recovery'};
 else if (/^(show my streak|what is my streak|how am i doing|how am i doing this week)$/.test(t)) result={type:'read',subject:'streak'};
 else if ((m=t.match(/^(?:log|add|i ate) (\d+(?:\.\d+)?) (?:g|grams) ([a-z][a-z '-]{0,100})$/))) result={type:'log_food',grams:Number(m[1]),name:m[2]};
 else if ((m=t.match(/^(?:log(?: a set of)?|record|add) (\d+) reps at (\d+(?:\.\d+)?) kg$/))) result={type:'log_set',reps:Number(m[1]),weightKg:Number(m[2])};
 else if ((m=t.match(/^(?:log|record) (\d+) seconds(?: at (\d+(?:\.\d+)?) kg)?$/))) result={type:'log_set',reps:1,durationSeconds:Number(m[1]),weightKg:Number(m[2]??0)};
 else if (/^(i don't have this exercise equipment|swap this exercise for an alternative)$/.test(t)) result={type:'swap_exercise'};
 else if (/^(?:what is|what's|show|show me|read) (?:my|this) week(?:'s plan)?$|^what should i do this week$/.test(t)) result={type:'read',subject:'week'};
 else if (/^what should i eat(?: today| next)?$|^(?:what is|what's|show|show me) (?:my |today's )?(?:meal plan|meals)(?: today)?$/.test(t)) result={type:'read',subject:'meals'};
 else result=activity(withoutTime(t))??result;
 const parsed=VoiceToolSchema.safeParse(result); return parsed.success?parsed.data:{type:'unknown'};
}
