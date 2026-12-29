import { servingsFor, typicalFoods } from '@lean/food';
import { nutritionTargets } from './metrics';
import { today } from './model';
import { coachAnswer, questionSubject, type CoachData } from './coachAnswers';

const facts:[RegExp,string][]=[
 [/\bcreatine\b/,'Creatine monohydrate is one of the best studied supplements. The usual dose is 3 to 5 g a day, any time, with no loading needed. It helps with strength and a little extra training volume, and you may gain about a kilo of water at first. Check with a doctor first if you have kidney problems or take medication.'],
 [/\b(pre-?workout|caffeine)\b/,'Caffeine can help a hard session: a coffee 30 to 60 minutes before is enough for most people. Skip it within about eight hours of bedtime, because sleep does more for your training.'],
 [/\b(protein (powder|shakes?)|whey|supplements?)\b/,'Protein powder is only a handy food. If your meals already reach your protein target you do not need it. If you fall short, one scoop adds about 24 g.'],
 [/\b(taller|height|grow (any )?more|growth plates?)\b/,'Most people have stopped growing in height by about 18 to 21, and exercise cannot lengthen bones after that. What training can change is how tall you stand: back strength, hip mobility and posture. The Mobility tab in Workout has a routine for it.'],
 [/\b(warm ?-?up|warming up)\b/,'Move easily for about five minutes, then do one or two light sets of your first lift before the real ones. Tick Warm-up set under More options so they do not count.'],
 [/\b(stretch(ing|es)?|flexib\w+|mobility)\b/,'Short and regular works best: about ten minutes, two or more days a week, holding each stretch for 30 to 60 seconds without pain. The Mobility tab in Workout has guided routines.'],
 [/\b(sleep|insomnia)\b/,'Aim for seven to nine hours. Poor sleep costs strength and makes hunger harder to manage. After a short night, do the check-in on Home and Lean can trim that day’s sets.'],
 [/\b(rest between|how long (should|do) i rest)\b/,'Rest about two minutes on big leg lifts and 60 to 90 seconds on smaller ones. If your reps drop sharply, rest longer. You can change the default in Settings.'],
 [/\b(abs|six ?-?pack|belly fat|lose fat from)\b/,'You cannot choose where fat comes off. Visible abs come from lower body fat over time plus training them: keep a small calorie deficit, reach your protein target and keep lifting.'],
 [/\b(miss(ed)?|skip(ped)?) (a |my |the )?(day|workout|session|gym)\b/,'Nothing is lost. Do the next session when you can and carry on from there. Lean keeps your place, so there is no need to squeeze two into one day.'],
 [/\b(how heavy|what weight|which weight|too (light|heavy))\b/,'Pick a weight that leaves you about two good reps at the end of a set. If you could do four or more, go up next time. If your form breaks, go down.'],
];
const tidy=(text:string)=>text.toLowerCase().trim().replaceAll('’',"'").replace(/[?!.]+$/,'');

function safety(t:string):string|null{
 if(/\b(chest (pain|tight\w*)|faint(ed|ing)?|pass(ed)? out|can'?t breathe|short(ness)? of breath)\b/.test(t))return 'Stop training now. Chest pain, fainting or trouble breathing needs urgent medical help, so call your local emergency number. I cannot assess this.';
 if(/\b(hurts?|hurting|pain|painful|injur\w*|sprain\w*|dizzy|swollen|numb\w*)\b/.test(t))return 'Do not train through pain. Leave out anything that brings it on, and see a doctor or physiotherapist if it is sharp, swollen, numb or not easing in a few days. I cannot assess injuries.\n\nTo keep training around it, add the area in Settings, under Training, such as “bad shoulder”. Then tap Rebuild this session in Workout and Lean leaves out the exercises that load it most.';
 return null;
}
function aboutFood(t:string,{snapshot:s,profile,workout,food}:CoachData):string|null{
 const asked=t.match(/^(?:can|could|should) i (?:eat|have|drink) (?:an? |some |the )?(.+?)(?: (?:today|tonight|now|for .+))?$/)??t.match(/^(?:how (?:many|much) (?:calories|kcal|protein)|calories|protein) (?:is |are |does )?(?:there )?(?:in )?(?:an? |some |the )?(.+?)(?: have)?$/);
 const name=asked?.[1];if(!name||/\b(left|today|need|target|had|eaten)\b/.test(name))return null;
 const found=food.search(name,[...typicalFoods,...s.products])[0];if(!found)return null;
 const servings=servingsFor(found),serving=servings[1]??servings[0],kcal=Math.round(found.per100g.kcal*serving.grams/100),protein=Math.round(found.per100g.protein*serving.grams/100);
 const left=Math.round(nutritionTargets(workout,profile,s.settings).kcal-food.totals(s.foods.filter(x=>today(x.occurredAt))).kcal);
 const portion=`${found.name}: about ${kcal} kcal and ${protein} g protein for ${serving.grams} g.`;
 if(!/^(can|could|should)/.test(t))return portion;
 return `${portion} You have ${Math.max(0,left)} kcal left today, so ${kcal<=left?'it fits':'a smaller portion fits better, or have it and eat a little lighter tomorrow'}. No food is off limits.`;
}
function technique(t:string,{workout,snapshot:s}:CoachData):string|null{
 if(!/\b(form|technique|how (do|should|to)( i| you)?( do| perform)?|cues?)\b/.test(t))return null;
 const plain=(x:string)=>x.toLowerCase().replace(/[^a-z ]/g,' ').replace(/s\b/g,'').split(/\s+/).filter(Boolean),words=new Set(plain(t)),joined=[...words].join('');
 const best=[...workout.exercises,...s.exercises].map(e=>{const name=plain(e.name),core=name.filter(x=>!['dumbbell','machine','barbell','cable','smith','stack','bodyweight'].includes(x));return {e,hit:core.length>0&&core.every(x=>words.has(x)||joined.includes(core.join(''))),size:core.length,extra:name.length-core.length}}).filter(x=>x.hit).sort((a,b)=>b.size-a.size||a.extra-b.extra)[0]?.e;
 return best?`${best.name}: ${best.instructions.join(' ')} Start light, and stop if it hurts. Workout, then How to, shows this for every exercise in your plan.`:null;
}
/** Everything Lean can answer from the device, tried in order of how much a wrong answer would matter. */
export function localReply(text:string,data:CoachData):string|null{
 const t=tidy(text),danger=safety(t);if(danger)return danger;
 const specific=aboutFood(t,data)??technique(t,data);if(specific)return specific;
 if(/\b(water|hydrat\w*|drink enough)\b/.test(t)){
  const had=data.snapshot.water.filter(x=>today(x.occurredAt)).reduce((n,x)=>n+x.ml,0)/1000,goal=Math.round(data.profile.weightKg*.033*4)/4;
  return `You have logged ${had.toFixed(2)} L today. A fair guide at your size is about ${goal} L a day from all drinks, and more when it is hot or you sweat a lot.`;
 }
 const fact=facts.find(([test])=>test.test(t));if(fact)return fact[1];
 const subject=questionSubject(text);return subject?coachAnswer(subject,data):null;
}
