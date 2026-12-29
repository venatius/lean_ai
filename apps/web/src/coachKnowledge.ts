import { lookup, servingsFor, splitQuantity, typicalFoods } from '@lean/food';
import { nutritionTargets } from './metrics';
import { dayKey, today } from './model';
import { shiftDay } from './planTools';
import { coachAnswer, questionSubject, type CoachData } from './coachAnswers';

const facts:[RegExp,string][]=[
 [/\b(eat|food|meal|snack)\b.*\bbefore\b|\bbefore\b.*\b(eat|food|meal|snack)\b/,'A normal meal two to three hours before training works well: some carbs, some protein and not too much fat. If you have under an hour, keep it small and easy, such as a banana or toast. If you feel fine training without eating, that is fine too.'],
 [/\b(eat|food|meal|snack)\b.*\bafter\b|\bafter\b.*\b(eat|food|meal|snack)\b/,'Have a normal meal with about 25 to 40 g of protein within a couple of hours of training. Your total protein for the day matters more than exact timing.'],
 [/\b(change|edit|swap|replace|rebuild|adjust|customi[sz]e)\b.*\b(plan|workout|exercises?|session|routine|program(me)?)\b/,'In Workout, open an exercise to change its sets, swap it or remove it. Rebuild this session makes a new one from your latest settings. Training days, session length and injuries are in Settings, under Training, and your sports and physique focus are under Tune on the week view.'],
 [/\b(fix|delete|remove|undo|change|edit|correct)\b.*\b(food|meal|entry|water|weight|weigh-?in|sets?|run|activity)\b/,'Tap the thing you want to fix. Foods open from the Diary, weigh-ins from Body under Weight, activities from Recent movement in the week view, and sets from the workout they belong to.'],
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

/** Never left to a model: these get the same words signed in, signed out and offline. */
export function urgentReply(text:string):string|null{
 const t=tidy(text);
 if(/\b(chest (pain|tight\w*)|faint(ed|ing)?|pass(ed)? out|can'?t breathe|short(ness)? of breath)\b/.test(t))return 'Stop training now. Chest pain, fainting or trouble breathing needs urgent medical help, so call your local emergency number. I cannot assess this.';
 if(/\b(kill(ing)? myself|suicid\w*|end (my life|it all)|want to die|don'?t want to (live|be alive)|self.?harm\w*|(hurt|harm|cut)(ting)? myself (on purpose|again|tonight)|better off dead)\b/.test(t)||/\bwant to (hurt|harm|cut) myself\b/.test(t))return 'I am really sorry you are feeling this way, and I am glad you said it. I am only a fitness app, so please reach a person now. If you might act on it, call your local emergency number. You can find a free helpline for your country at findahelpline.com, and it helps to tell someone you trust and stay near them.';
 if(/\b(starv(e|ing) myself|stop eating|make myself (throw up|sick|vomit)|throw(ing)? up (my )?(food|after)|purg(e|ing)|laxatives?)\b/.test(t))return 'I will not help with that, because it can seriously harm you. If food or your body has started to feel this hard, please talk to a doctor or someone you trust. You can find free, confidential support for your country at findahelpline.com.';
 return null;
}
function safety(t:string):string|null{
 const urgent=urgentReply(t);if(urgent)return urgent;
 t=t.replace(/\b(does|do|will|would|can|could)(n't)? (it|that|this) (really )?hurt (to|if|my (progress|gains|results))\b/g,' ');
 if(/\b(hurts?|hurting|pain|painful|injur\w*|sprain\w*|dizzy|swollen|numb\w*)\b/.test(t))return 'Do not train through pain. Leave out anything that brings it on, and see a doctor or physiotherapist if it is sharp, swollen, numb or not easing in a few days. I cannot assess injuries.\n\nTo keep training around it, add the area in Settings, under Training, such as “bad shoulder”. Then tap Rebuild this session in Workout and Lean leaves out the exercises that load it most.';
 return null;
}
function aboutFood(t:string,{snapshot:s,profile,workout,food}:CoachData):string|null{
 const asked=t.match(/^(?:can|could|should) i (?:eat|have|drink) (?:an? |some |the )?(.+?)(?: (?:today|tonight|now|for .+))?$/)??t.match(/^(?:how (?:many|much) (?:calories|kcal|protein)|calories|protein) (?:is |are |does )?(?:there )?(?:in )?(?:an? |some |the )?(.+?)(?: have)?$/);
 const typed=asked?.[1],{name,count,grams}=splitQuantity(typed??'');if(!typed||/\b(left|today|need|target|had|eaten)\b/.test(name))return null;
 const match=lookup(name,[...typicalFoods,...s.products]),found=match.products[0];if(!found)return null;
 if(match.guess)return `I do not have “${name}” on this device. Did you mean ${found.name.toLowerCase()}? You can also search online from Food.`;
 const servings=servingsFor(found),amount=Math.round(grams??(count===undefined?(servings[1]??servings[0]).grams:servings[0].grams*count)),kcal=Math.round(found.per100g.kcal*amount/100),protein=Math.round(found.per100g.protein*amount/100);
 const left=Math.round(nutritionTargets(workout,profile,s.settings).kcal-food.totals(s.foods.filter(x=>today(x.occurredAt))).kcal);
 const portion=`${found.name}: about ${kcal} kcal and ${protein} g protein for ${amount} g.`;
 if(!/^(can|could|should)/.test(t))return portion;
 return `${portion} You have ${Math.max(0,left)} kcal left today, so ${kcal<=left?'it fits':'a smaller portion fits better, or have it and eat a little lighter tomorrow'}. No food is off limits.`;
}
function technique(t:string,{workout,snapshot:s}:CoachData):string|null{
 if(!/\b(form|technique|how (do|should|to)( i| you)?( do| perform)?|cues?)\b/.test(t))return null;
 const plain=(x:string)=>x.toLowerCase().replace(/[^a-z ]/g,' ').replace(/s\b/g,'').split(/\s+/).filter(Boolean),words=new Set(plain(t)),joined=[...words].join('');
 const best=[...workout.exercises,...s.exercises].map(e=>{const name=plain(e.name),core=name.filter(x=>!['dumbbell','machine','barbell','cable','smith','stack','bodyweight'].includes(x));return {e,hit:core.length>0&&core.every(x=>words.has(x)||joined.includes(core.join(''))),size:core.length,extra:name.length-core.length}}).filter(x=>x.hit).sort((a,b)=>b.size-a.size||a.extra-b.extra)[0]?.e;
 return best?`${best.name}: ${best.instructions.join(' ')} Start light, and stop if it hurts. Workout, then How to, shows this for every exercise in your plan.`:null;
}
/** What was logged on a past day, because "what did I eat yesterday" is about the diary, not a meal idea. */
function diary(t:string,{snapshot:s,food}:CoachData):string|null{
 if(!/^(what|did|how|show|have)\b/.test(t)||!/\b(did i|have i|i)( \w+)? (eat|ate|eaten|log|logged)\b/.test(t)||!/\b(today|yesterday|last night)\b/.test(t))return null;
 const past=!/\btoday\b/.test(t),day=past?shiftDay(dayKey(),-1):dayKey(),rows=s.foods.filter(x=>dayKey(x.occurredAt)===day),when=past?'yesterday':'today';
 if(!rows.length)return `Nothing is logged for ${when}.`;
 const n=food.totals(rows);return `You logged ${Math.round(n.kcal)} kcal and ${Math.round(n.protein)} g protein ${when}:\n\n${rows.map(x=>`${x.name}, ${Math.round(x.grams)} g`).join('\n')}`;
}
/** Words a plain question may use. Anything else means it asks for more than Lean's own numbers can answer. */
const plainWords=new Set(("a about again all am an and any are as at be been best can cook could day did do does doing done eat eaten enough feel feeling food for from fresh get give go going good got gym had has have having how hungry i i'm i've in is it left lift list long lot macros many me meal meals much muscle muscles my next need now of ok on or plan please progress ready recover recovered recovering recovery remaining rest should show so sore still streak summary tell than that the then there this time tired to today today's tonight too train training up was week weekly well what what's when where which will with work workout workouts exercise exercises session sessions level consistent far already make take tomorrow evening morning breakfast lunch dinner snack snacks calorie calories kcal protein carb carbs fat target targets suggest recommend idea ideas out strength lifting working eating rather just also some something your you more another").split(' '));
const plainQuestion=(t:string)=>t.replace(/\blog(ged)?\b/g,' ').split(/[^a-z']+/).filter(Boolean).every(x=>plainWords.has(x));
/** Everything Lean can answer from the device, tried in order of how much a wrong answer would matter. */
export function localReply(text:string,data:CoachData):string|null{
 const t=tidy(text),danger=safety(t);if(danger)return danger;
 const specific=diary(t,data)??aboutFood(t,data)??technique(t,data);if(specific)return specific;
 if(/\b(water|hydrat\w*|drink enough)\b/.test(t)){
  const had=data.snapshot.water.filter(x=>today(x.occurredAt)).reduce((n,x)=>n+x.ml,0)/1000,goal=Math.round(data.profile.weightKg*.033*4)/4;
  return `You have logged ${had.toFixed(2)} L today. A fair guide at your size is about ${goal} L a day from all drinks, and more when it is hot or you sweat a lot.`;
 }
 const fact=facts.find(([test])=>test.test(t));if(fact)return fact[1];
 const subject=plainQuestion(t)?questionSubject(text):null;return subject?coachAnswer(subject,data):null;
}
