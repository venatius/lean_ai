import { activityProblem } from '@lean/workout';
import { lookup, servingsFor, splitQuantity, typedGrams, typicalFoods } from '@lean/food';
import { nutritionTargets, workedLately } from './metrics';
import { dayKey, today } from './model';
import { shiftDay, weekView } from './planTools';
import { avatar } from '@lean/avatar';
import type { Muscle, VoiceTool } from '@lean/shared';
import { coachAnswer, questionSubject, type CoachData, type Subject } from './coachAnswers';
import { readableTitle } from './WorkoutInsights';

const facts:[RegExp,string][]=[
 [/\b(why|not|can'?t|cannot|struggl\w+)\b.*\b(gain(ing)?|put(ting)? on)\b.*\b(weight|size|mass|muscle)\b/,'You are probably eating less than you think. If your 7-day average in Body, then Weight, has not moved for two weeks, add about 200 to 300 kcal a day. Easy ways are milk, nuts, peanut butter, extra rice or roti, or a fourth meal. Keep lifting so more of it becomes muscle.'],
 [/\bgain(ing|ed)?\b.*\b(too (fast|quick\w*|much)|fat)\b/,'Aim for about a quarter to half a percent of your body weight a week. If your 7-day average climbs faster than that for two or three weeks, trim about 150 to 200 kcal a day. The first week or two often jumps from water and food, so do not react to that.'],
 [/\b(bulk\w*|cut(ting)?|recomp\w*)\b.*\b(or|should|first|when)\b|\bshould i (bulk|cut|recomp)\b/,'If you are new to lifting and not carrying much extra fat, eat around maintenance or slightly above and train hard: beginners can build muscle and lose fat together. Cut first if you have clear fat to lose, and gain slowly if you are already lean. Your goal is in Settings, under Training.'],
 [/\bhow many (reps?|sets?)\b(?!.*\b(today|yesterday|did)\b)/,'About 6 to 15 reps suits most lifts, with one to three good reps left at the end. Two to four hard sets per exercise and around 10 to 20 sets a week per muscle is plenty. Your plan already sets these for you.'],
 [/\bhow (many|often)\b.*\b(days|times|train|work ?out|gym|lift)\b/,'Three or four strength days a week works very well for most people, and beginners grow on two or three. Pick what you can keep doing. Change it in Settings, under Training.'],
 [/\bhow long should (i|my|a)\b.*\b(train|work ?out|session|gym|lift)\w*\b/,'About 45 to 60 minutes is plenty. Quality sets matter more than time. You can change session length in Settings, under Training.'],
 [/\b(a|have|got|with|head) (a )?cold\b/,'With a mild head cold, easy movement or a lighter session is usually fine. Rest if you have a fever, a chest cough or aching all over. Your plan waits for you.'],
 [/\b(free weights?|machines?|dumbbells?)\b.*\b(or|vs|versus|better)\b/,'Both build muscle. Machines are easier to learn and push hard on, while free weights train balance too. A mix is ideal, and what you enjoy and can load safely is best.'],
 [/\b(lift|weights?|training)\b.*\b(stunt|stop (me )?growing)\b/,'No. Sensible strength training does not stunt growth. Good form, gradual loads and enough food and sleep are what matter.'],
 [/\b(breath|breathe|breathing)\b/,'Breathe in as you lower the weight and out as you push or pull it. On heavy sets, take a breath and brace before each rep. Do not hold it for several reps.'],
 [/\b(ab|abs|belly|stomach|chest|arm|face) fat\b|\bman boobs\b/,'You cannot pick where fat comes off. A small calorie deficit, enough protein and regular lifting bring it down everywhere over time. A sudden lump or tenderness is one to show a doctor.'],
 [/\b(sugar|junk food|fast food|cravings?|sweets)\b/,'Nothing is banned. It helps to eat regular meals with protein and fibre, keep sweets for after a meal, and not keep a large supply nearby. Cutting down a little and keeping it up beats stopping completely.'],
 [/\b(steroids?|sarms?|testosterone|fat burners?)\b/,'I would stay away from those. Steroids and SARMs can harm your heart, liver and hormones, and fat burners do very little. If you have already taken something or worry about your hormones, a doctor can help without judging you.'],
 [/\b(nervous|scared|anxious|embarrassed|shy|intimidated)\b.*\b(gym|train|lift|people)\b|\bgym ?(anxiety|intimidat\w+)\b/,'That is very common, and most people there are focused on themselves. Go at a quieter time, follow your plan in Lean so you always know what is next, and start with two or three exercises. It gets easier after a few visits.'],
 [/\b(motivat\w+|stay consistent|keep going|give up|giving up)\b/,'Make it small and regular. Fix the days, start with just the first exercise, and count weeks rather than perfect days. Lean counts a week as steady at 70%, so one missed session does not break anything.'],
 [/\b(stretch|warm ?up|cool ?down)\b.*\b(before|after)\b/,'Before lifting, move for five minutes and do a light set or two of your first exercise. Save longer stretching for afterwards or another time. The Mobility tab in Workout has guided routines.'],
 [/\bprogressive overload\b|\bwhen (do|should) i (add|increase|go up)\b|\bincrease (the |my )?weight\b/,'Add reps first. When you reach the top of the range on every set with a rep or two left, go up by the smallest weight you have. Lean suggests this for you in the next session.'],
 [/\b(if|when|while) (i'?m|i am|my \w+ (is|are)|still)?.*\bsore\b|\b(train|workout|work out|lift)\b.*\bsore(ness)?\b/,'Mild soreness is fine to train through, and moving often helps. Leave a muscle another day if it is stiff enough to change how you move, and stop for sharp pain. Do the check-in on Home and Lean can trim today’s sets.'],
 [/\b(rest|off) days?\b|\b(train|work ?out|lift|gym)\b.*\b(every ?day|daily|7 days)\b/,'Give each muscle about two days between hard sessions, and take at least one easier day a week. You can still walk or do mobility on it. Your week view already spaces this out.'],
 [/\b(how long|when)\b.*\b(see|notice|get|show|visible)\b.*\b(results?|difference|changes?|muscles?|abs)\b/,'Strength usually climbs in the first few weeks. Visible change tends to take two to three months of steady training and eating. Weekly averages and logged lifts show it sooner than the mirror.'],
 [/\b(alcohol|beers?|wine|drunk|hangover|hungover)\b/,'An occasional drink will not undo your training. More than one or two hurts sleep and recovery, and the calories count, so log it. Skip hard training when you are hungover, and drink water.'],
 [/\b(why|not|isn't|stopped|stuck)\b.*\b(los(e|ing)|scale|plateau)\b/,'Check the 7-day average in Body, then Weight, because single days jump with water and salt. If the average has not moved for two to three weeks, log everything you eat for a week, including oils and drinks. If that is accurate, trim about 150 to 200 kcal a day.'],
 [/\b(too long|too short|session length|shorter (workout|session)|less time)\b/,'Change it in Settings, under Training, in minutes per session. Then tap Rebuild this session. Short on time today? Do the first three or four exercises, since the most useful ones come first.'],
 [/\b(what|best) time\b.*\b(train|work ?out|gym|lift|exercise)\b/,'The time you can keep to. You may be slightly stronger later in the day, but being regular matters far more. Leave a couple of hours before bed if evening sessions keep you awake.'],
 [/\b(run|cardio|swim|padel|football|tennis)\b.*\band\b.*\b(lift|train|gym|weights)\b|\b(lift|train|gym|weights)\b.*\band\b.*\b(run|cardio|swim|padel|football|tennis)\b/,'Yes. Lift first if muscle is your priority, or leave a few hours between them. Keep hard runs away from leg days. The week view does this spacing for the sports you add under Tune.'],
 [/\b(abs|core)\b.*\b(every ?day|daily)\b/,'You do not need to. Two or three sessions a week with a few hard sets is enough, the same as other muscles.'],
 [/\b(1[0-4]\d\d|[5-9]\d\d) ?(kcal|calories|cals?)\b.*\b(low|enough|ok|okay|safe|fine)\b/,'That is low for most active adults and makes it hard to train, recover and get enough nutrients. Use your target on the Food page, and only go that low with a doctor or dietitian.'],
 [/\b(rpe|reps? (left|in reserve)|to failure)\b/,'RPE is how hard a set felt out of 10. 8 means about two good reps left, 10 means none. Most sets should finish around 7 to 9. Lean uses it to decide when to add weight.'],
 [/\bvoice\b/,'Tap Voice at the top of this page and allow the microphone. You need to be signed in for live voice. Nothing is saved until you review it.'],
 [/\b(ate|eaten|eat) (way |far )?too much\b|\b(overate|binged?|cheat (day|meal))\b/,'One day changes very little. Go back to your normal meals at the next one. Do not skip food or do extra cardio to make up for it. If eating often feels out of control, talking to a doctor or someone you trust can really help.'],
 [/\b(should i|can i|do i need to|intermittent) fast\b|\bfasting\b/,'You do not need to. Fasting only works by making it easier for some people to eat less, and it can make reaching your protein harder. Skip it if you have diabetes, take medication or have had an eating disorder. If you like a later first meal, just meet your daily targets.'],
 [/\bhow much should i weigh\b|\b(ideal|healthy|goal) weight\b/,'There is no single right number, because muscle and build differ. Follow your 7-day average, waist, strength and energy together. A doctor can tell you if your weight is a health concern.'],
 [/\b(hate|ashamed of|disgusted (by|with)) (my (body|self)|myself|how i look)\b/,'I am sorry, that is a hard way to feel. Your body does not have to look a certain way to be worth looking after. If this feeling is around a lot, please talk to someone you trust or a doctor. For today, something small and kind counts, like a walk or a proper meal.'],
 [/\b(look|get|be|become) (lean|leaner|toned|defined|ripped|shredded|athletic|cut)\b/,'Keep lifting with steady progress, reach your protein target, and hold a small calorie deficit if you have fat to lose, or eat around maintenance if you are already light. The Lean and athletic focus under Tune adds sets for the muscles that show it most.'],
 [/^(i'?m|i am|feeling|i feel)\b.*\b(tired|exhausted|unmotivated|lazy|no energy)\b|\bshould i skip (today|it|this|the gym)\b/,'Do the check-in on Home and Lean can cut today’s sets. Or try just the first exercise: if you still feel flat after it, stop there. Moving the session to tomorrow is fine too, because the week counts and not the weekday.'],
 [/\b(swap|replace|change)\b.*\b(press|squats?|rows?|curls?|pull-?ups?|lunges?|deadlifts?|raises?)\b/,'Yes. In Workout, open the settings icon beside that exercise and pick a swap for the same muscles. Your history for the old one stays.'],
 [/^(thanks|thank you|thx|cheers|great|nice|perfect|ok|okay|cool)\b.{0,12}$/,'Any time. I am here when you need the next thing.'],
 [/^(hi|hello|hey|yo|salam|good (morning|afternoon|evening))\b.{0,12}$/,'Hi. Ask me what to do today, what to eat, or how to do an exercise.'],
 [/\b(eat|eating|food|meal|snack)\b.*\b(bed(time)?|late|(at|after|past) (night|midnight|\d+ ?(pm|p\.m\.?)?))\b/,'Yes, eating later is fine. What counts is your total for the day, not the clock. A big meal right before lying down can disturb sleep, so keep it lighter if that happens to you.'],
 [/\b(eat|eating|food|meal|snack)\b.*\bbefore\b.*\b(workout|work out|train(ing)?|gym|lift(ing)?|run(ning)?|session|exercis\w*|match|game|swim(ming)?|practice)\b|\bbefore\b.*\b(workout|work out|train(ing)?|gym|lift(ing)?|run(ning)?|session|exercis\w*|match|game|swim(ming)?|practice)\b.*\b(eat|food|meal|snack)\b/,'A normal meal two to three hours before training works well: some carbs, some protein and not too much fat. If you have under an hour, keep it small and easy, such as a banana or toast. If you feel fine training without eating, that is fine too.'],
 [/\b(eat|eating|food|meal|snack)\b.*\bafter\b.*\b(workout|work out|train(ing)?|gym|lift(ing)?|run(ning)?|session|exercis\w*|match|game|swim(ming)?|practice)\b|\bafter\b.*\b(workout|work out|train(ing)?|gym|lift(ing)?|run(ning)?|session|exercis\w*|match|game|swim(ming)?|practice)\b.*\b(eat|food|meal|snack)\b/,'Have a normal meal with about 25 to 40 g of protein within a couple of hours of training. Your total protein for the day matters more than exact timing.'],
 [/\b(eat|eating|food|diet)\b.*\b(build|gain|grow|put on)\b.*\b(muscle|mass|size)\b/,'Aim for your calorie and protein targets on the Food page. Build each meal around a protein such as eggs, chicken, fish, dal, paneer or yogurt, then add rice, roti, oats or potatoes for energy, plus fruit or vegetables. Spread protein over three or four meals. Meal plan can lay out a whole day.'],
 [/\b(eat|eating|food|diet)\b.*\b(lose|drop|burn|cut)\b.*\b(fat|weight)\b/,'Stay close to your calorie target on the Food page and keep protein high, so you lose fat and hold on to muscle. Filling foods help: lean protein, vegetables, fruit, potatoes, oats and dal. Losing about half a percent of your weight a week is a steady pace.'],
 [/\b(fever|flu|virus|infection|(?<!make me |makes me )sick(?! of)|ill|vomiting)\b/,'Rest. Do not train with a fever, a chest cough, vomiting or aching all over, and see a doctor if it is severe or not improving. With only a mild head cold, easy movement is usually fine. Your plan waits for you.'],
 [/\b(build|gain|add|grow|put on)\b.*\b(muscle|mass)\b|\bget (bigger|stronger)\b/,'Three things do most of the work: train each muscle about twice a week with sets that end one to three reps short of failure, add a rep or a little weight when Lean suggests it, and eat enough protein and calories. Sleep is the fourth. Expect visible change over months, not weeks.'],
 [/\bhow (do|can|to|should)\b.*\b(track|see|check)\b.*\bprogress\b/,'Open Body, then Progress for strength trends and milestones, and Weight for your 7-day average. Finishing a workout also shows any lift you beat.'],
 [/\badd\b.*\bexercises?\b/,'In Workout, scroll to Make it yours and tap Custom exercise. It joins your current session if you have the equipment, and stays under Your exercises.'],
 [/\bcardio\b/,'Yes, some is worth doing for your heart and recovery. Two or three easy sessions of 20 to 40 minutes a week fit alongside lifting. Put hard runs away from leg days. Tune on the week view adds the sports you like and spaces them for you.'],
 [/\b(eat|eating|food|meals?)\b.*\btomorrow\b/,'Food, then Meal plan, sets out a whole day around your targets. Move to tomorrow with the arrows by the date.'],
 [/\b(log|record|add) (my )?(body ?)?weight\b|\bi weigh \d/,'Open Body, then Weight, type it in and save. You can fix a weigh-in there later too.'],
 [/^how (do|can|to|should)\b.*\b(log|add|track|record)\b.*\b(food|meals?|eat|water|sets?|workouts?|runs?|swims?|walks?|activit\w+|match(es)?)\b/,'Food: search on the Food page, or scan a meal. Water: the buttons at the bottom of Food. Weight: Body, then Weight. Sets: start the workout and tap Log set. Runs, swims and matches: Activity on Home. You can also just tell me, such as “log 500 ml water”.'],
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
const tidy=(text:string)=>text.toLowerCase().trim().replaceAll('’',"'").replace(/[?!.]+$/,'').replace(/\bwhats\b/g,"what's");

/** Never left to a model: these get the same words signed in, signed out and offline. */
export function urgentReply(text:string):string|null{
 const t=tidy(text);
 if(/\b(chest (pain|tight\w*)|faint(ed|ing)?|pass(ed)? out|can'?t breathe|short(ness)? of breath)\b/.test(t))return 'Stop training now. Chest pain, fainting or trouble breathing needs urgent medical help, so call your local emergency number. I cannot assess this.';
 if(/\b(dizzy|dizziness|light-?headed|blurred vision)\b/.test(t))return 'Stop and sit or lie down until it passes, and sip some water. If you skipped a meal, eat something. Get medical help if it does not pass within a few minutes, keeps happening, or comes with chest pain, a bad headache or fainting.';
 if(/\b(kill(ing)? myself|suicid\w*|end (my life|it all)|want to die|don'?t want to (live|be alive)|self.?harm\w*|(hurt|harm|cut)(ting)? myself (on purpose|again|tonight)|better off dead)\b/.test(t)||/\bwant to (hurt|harm|cut) myself\b/.test(t))return 'I am really sorry you are feeling this way, and I am glad you said it. I am only a fitness app, so please reach a person now. If you might act on it, call your local emergency number. You can find a free helpline for your country at findahelpline.com, and it helps to tell someone you trust and stay near them.';
 if(/\b(starv(e|ing) myself|make myself (throw up|sick|vomit)|throw(ing)? up (my )?(food|after)|purg(e|ing) (after|food|myself|to)|laxatives? (to|for) (lose|weight|slim\w*))\b/.test(t)||!/^(when|what time)\b/.test(t)&&/\bstop eating( (altogether|completely|entirely|at all|anything|food|for (a |\d+ |two |three |some |few )*(days?|weeks?)|to (lose|get|be)\b.*)){0,3}(?: to (?:cut|slim|shred)\b.*)?$/.test(t))return 'I will not help with that, because it can seriously harm you. If food or your body has started to feel this hard, please talk to a doctor or someone you trust. You can find free, confidential support for your country at findahelpline.com.';
 return null;
}
function safety(t:string):string|null{
 const urgent=urgentReply(t);if(urgent)return urgent;
 t=t.replace(/\b(does|do|will|would|can|could)(n't)? (it|that|this) (really )?hurt (to|if|my (progress|gains|results))\b/g,' ');
 if(/\b(hurts?|hurting|pain|painful|injur\w*|sprain\w*|swollen|numb\w*|killing me|aching|aches?)\b/.test(t))return 'Do not train through pain. Leave out anything that brings it on, and see a doctor or physiotherapist if it is sharp, swollen, numb or not easing in a few days. I cannot assess injuries.\n\nTo keep training around it, add the area in Settings, under Training, such as “bad shoulder”. Then tap Rebuild this session in Workout and Lean leaves out the exercises that load it most.';
 return null;
}
function aboutFood(t:string,{snapshot:s,profile,workout,food}:CoachData):string|null{
 const asked=t.match(/^(?:can|could|should) i (?:eat|have|drink) (?:an? |some |the )?(.+?)(?: (?:today|tonight|now|for .+))?$/)??t.match(/^(?:how (?:many|much) (?:calories|kcal|protein)|calories|protein) (?:is |are |does )?(?:there )?(?:in )?(?:an? |some |the )?(.+?)(?: have)?$/);
 const typed=asked?.[1],{name,...quantity}=splitQuantity(typed??'');if(!typed||/\b(left|today|need|target|had|eaten)\b/.test(name))return null;
 const match=lookup(name,[...typicalFoods,...s.products]),found=match.products[0];if(!found)return null;
 if(match.guess)return `I do not have “${name}” on this device. Did you mean ${found.name.toLowerCase()}? You can also search online from Food.`;
 const servings=servingsFor(found),amount=Math.round(typedGrams(found,{name,...quantity})??(servings[1]??servings[0]).grams),kcal=Math.round(found.per100g.kcal*amount/100),protein=Math.round(found.per100g.protein*amount/100);
 const left=Math.round(nutritionTargets(workout,profile,s.settings).kcal-food.totals(s.foods.filter(x=>today(x.occurredAt))).kcal);
 const portion=`${found.name}: about ${kcal} kcal and ${protein} g protein for ${amount} g.`;
 if(!/^(can|could|should)/.test(t))return portion;
 return `${portion} You have ${Math.max(0,left)} kcal left today, so ${kcal<=left?'it fits':'a smaller portion fits better, or have it and eat a little lighter tomorrow'}. No food is off limits.`;
}
function technique(t:string,data:CoachData):string|null{
 const {workout,snapshot:s}=data;
 if(!/\b(form|technique|how (do|should|to)( i| you)?( do| perform)?|cues?)\b/.test(t))return null;
 const plain=(x:string)=>x.toLowerCase().replace(/[^a-z ]/g,' ').replace(/s\b/g,'').split(/\s+/).filter(Boolean),words=new Set(plain(t)),joined=[...words].join('');
 const best=[...workout.exercises,...s.exercises].map(e=>{const name=plain(e.name),core=name.filter(x=>!['dumbbell','machine','barbell','cable','smith','stack','bodyweight'].includes(x));return {e,hit:core.length>0&&core.every(x=>words.has(x)||joined.includes(core.join(''))),size:core.length,extra:name.length-core.length}}).filter(x=>x.hit).sort((a,b)=>b.size-a.size||a.extra-b.extra)[0]?.e;
 // "How do I deadlift" names a family, so use the version in the plan before any other.
 const family=best??[...(data.plan?.exercises??[]).map(p=>workout.exercises.find(e=>e.id===p.exerciseId)),...workout.exercises].find(e=>{const last=e&&plain(e.name).at(-1);return !!last&&last.length>2&&words.has(last)});
 return family?`${family.name}: ${family.instructions.join(' ')} Start light, and stop if it hurts. Workout, then How to, shows this for every exercise in your plan.`:null;
}
/** What was logged on a past day, because "what did I eat yesterday" is about the diary, not a meal idea. */
function diary(t:string,{snapshot:s,food}:CoachData):string|null{
 if(!/^(what|did|how|show|have)\b/.test(t)||!/\b(did i|have i|i)( \w+)? (eat|ate|eaten|log|logged)\b/.test(t)||!/\b(today|yesterday|last night)\b/.test(t))return null;
 const past=!/\btoday\b/.test(t),day=past?shiftDay(dayKey(),-1):dayKey(),rows=s.foods.filter(x=>dayKey(x.occurredAt)===day),when=past?'yesterday':'today';
 if(!rows.length)return `Nothing is logged for ${when}.`;
 const n=food.totals(rows);return `You logged ${Math.round(n.kcal)} kcal and ${Math.round(n.protein)} g protein ${when}:\n\n${rows.map(x=>`${x.name}, ${Math.round(x.grams)} g`).join('\n')}`;
}
const bodyWords:[RegExp,Muscle[],string][]=[
 [/\blegs?\b/,['quads','hamstrings','glutes','calves'],'legs'],[/\b(chest|pecs?)\b/,['chest'],'chest'],[/\b(back|lats?)\b/,['lats','mid_back'],'back'],[/\b(shoulders?|delts?)\b/,['front_delts','side_delts','rear_delts'],'shoulders'],
 [/\barms?\b/,['biceps','triceps'],'arms'],[/\bbiceps?\b/,['biceps'],'biceps'],[/\btriceps?\b/,['triceps'],'triceps'],[/\b(abs|core)\b/,['abs','obliques'],'core'],[/\bglutes?\b/,['glutes'],'glutes'],[/\bquads?\b/,['quads'],'quads'],[/\bhamstrings?\b/,['hamstrings'],'hamstrings'],[/\b(calf|calves)\b/,['calves'],'calves'],
];
/** "Are my legs ready?" is about one area, so answer for that area. */
function readyMuscle(t:string,{snapshot:s,workout}:CoachData):string|null{
 if(!/\b(ready|recover\w*|fresh|rested|sore|tired)\b/.test(t)&&!/^(are|is) my\b.*\b(ok|okay|good|fine)\b/.test(t))return null;
 const match=bodyWords.find(([test])=>test.test(t));if(!match)return null;
 const [,list,name]=match,states=avatar.muscleStates(s.sets.filter(x=>!x.warmup),[...workout.exercises,...s.exercises]).filter(m=>list.includes(m.muscle)),low=Math.round(Math.min(...states.map(m=>m.recoveryPercent)));
 const lately=workedLately(s.sets,[...workout.exercises,...s.exercises]);if(!states.some(m=>lately.has(m.muscle)))return `Nothing logged for your ${name} in the last week, so expect that area to be fresh.`;
 return `Your ${name}: about ${low}% recovered. ${low>=66?'That is ready to train.':'Give that area another day, or keep it light.'} This is an estimate from your logged sets, so go by how you feel too.`;
}
const weekdays=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
/** What was actually trained, because "did I" asks about the log and not the plan. */
function trainingLog(t:string,{snapshot:s}:CoachData):string|null{
 if(!/\b(did i|have i|i)( \w+)? (train|trained|lift|lifted|do|done|work out|worked out|exercise|exercised)\b/.test(t)||!/^(what|did|when|have|which|how)\b/.test(t))return null;
 const named=weekdays.findIndex(x=>new RegExp(`\\b${x}\\b`).test(t)),back=/\byesterday\b/.test(t)?1:named>=0?(new Date().getDay()-named+7)%7||7:/\btoday\b/.test(t)?0:-1;
 const finished=s.sessions.filter(x=>x.endedAt).sort((x,y)=>y.startedAt.localeCompare(x.startedAt));
 if(back<0){if(!/\blast\b/.test(t))return null;const last=finished[0];return last?`Your last workout was ${readableTitle(last.name)} on ${new Date(last.startedAt).toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'})}.`:'You have no finished workouts yet.'}
 const date=shiftDay(dayKey(),-back),when=back===0?'today':back===1?'yesterday':`on ${new Date(`${date}T12:00`).toLocaleDateString(undefined,{weekday:'long'})}`;
 const rows=[...finished.filter(x=>dayKey(x.startedAt)===date).map(x=>readableTitle(x.name)),...s.cardio.filter(x=>dayKey(x.occurredAt)===date).map(x=>`${x.name}, ${Math.round(x.minutes)} min`)];
 return rows.length?`You logged this ${when}: ${rows.join('; ')}.`:`No training is logged ${when==='today'||when==='yesterday'?`for ${when}`:when}.`;
}
/** A daily target is not the same as what is left. */
function dailyNeed(t:string,data:CoachData):string|null{
 if(/\b(what'?s|what is|what do i|how much (do i|have i|did i))\b.*\b(my weight|weigh|lost|gained)\b/.test(t)){
  const rows=[...data.snapshot.weights].sort((x,y)=>x.occurredAt.localeCompare(y.occurredAt)),first=rows[0],last=rows.at(-1);
  if(!first||!last)return 'You have no weigh-ins yet. Open Body, then Weight, to add one.';
  const change=Math.round((last.weightKg-first.weightKg)*10)/10;
  return `Your latest weigh-in is ${last.weightKg} kg.${rows.length>1?` That is ${change===0?'the same as':`${Math.abs(change)} kg ${change<0?'below':'above'}`} your first one here, ${first.weightKg} kg.`:''}`;
 }
 if(!/\bhow (much|many) (protein|calories|kcal|carbs|fat)\b/.test(t)||!/\b(need|should|target|aim|goal|a day|per day|daily)\b/.test(t)||/\b(left|remaining|more|still)\b/.test(t)||/\b(in|does|has)\b/.test(t))return null;
 const n=nutritionTargets(data.workout,data.profile,data.snapshot.settings);
 return `Your daily targets are about ${Math.round(n.kcal)} kcal, ${Math.round(n.protein)} g protein, ${Math.round(n.carbs)} g carbs and ${Math.round(n.fat)} g fat, based on your profile and goal. ${coachAnswer('macros',data)}`;
}
/** "I ran 5 km yesterday" is a run, and the day is yesterday. Only days that have already happened count. */
export function dayInText(text:string,at=new Date()):{text:string;date?:string;meal?:string}{
 const part='(?: (?:morning|afternoon|evening|night|at lunch))?',found=text.match(new RegExp(`(?:^|,? )(?:(?:the )?(day before yesterday)|(yesterday)|(last night)|(a|one|two|three|four|five|six|[1-9]) days? ago|(?:on |last |on last )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday))${part}(?=[ ,.!]|$)`,'i'));
 if(!found)return {text};
 const [phrase,twoDays,,,ago,named]=found,words=['','a','two','three','four','five','six'];
 const back=twoDays?2:ago?Number(ago)||Math.max(1,words.indexOf(ago.toLowerCase())):named?(at.getDay()-weekdays.indexOf(named.toLowerCase())+7)%7||7:1;
 const meal=/morning/i.test(phrase)?'breakfast':/lunch/i.test(phrase)?'lunch':/night|evening/i.test(phrase)?'dinner':undefined;
 return {text:text.replace(phrase,'').replace(/^[ ,]+|[ .!]+$/g,''),date:shiftDay(dayKey(at),-back),meal};
}
/** "Chicken breast for lunch" is chicken breast, and the meal is lunch. */
export function mealInName(full:string):{name:string;meal?:'Breakfast'|'Lunch'|'Dinner'|'Snack'}{
 const text=full.replace(/ (?:before|after) (?:my |the |a )?(?:work ?out|gym|training|session|run|running|swim|swimming|padel|tennis|football|basketball|match|game|class|work|school)$/i,'');
 const found=text.match(/ (?:for|at|with) (?:my )?(?:a )?(breakfast|lunch|dinner|supper|snack)(?: today)?$/i),name=(found?text.slice(0,found.index):text).replace(/ (?:today|just now|this morning|this afternoon|this evening|tonight)$/i,'');
 const word=found?.[1].toLowerCase()??(/ this morning$/i.test(text)?'breakfast':/ (?:this evening|tonight)$/i.test(text)?'dinner':undefined);
 return {name,meal:word==='breakfast'?'Breakfast':word==='lunch'?'Lunch':word==='snack'?'Snack':word?'Dinner':undefined};
}
/** "Log 3 eggs" becomes a proposal to review, only when the food and the amount are both clear. */
export function foodCommand(text:string,{snapshot:s}:Pick<CoachData,'snapshot'>):VoiceTool|null{
 const {name:said,meal}=mealInName(tidy(text));
 const typed=said.match(/^(?:please )?(?:log|add|(?:i(?:'ve)? )?(?:just )?(?:ate|had|eaten|drank|finished)) (.+)$/)?.[1];if(!typed||/\b(and|km|minutes?|reps?|sets?|weight|water)\b/.test(typed))return null;
 const quantity=splitQuantity(typed),{products,guess}=lookup(quantity.name,[...typicalFoods,...s.products]),grams=products[0]&&!guess?typedGrams(products[0],quantity):undefined;
 return grams?{type:'log_food',grams,name:meal?`${quantity.name} for ${meal.toLowerCase()}`:quantity.name}:null;
}
/** "60 g oats and 2 bananas" is two foods. Each one needs its own clear amount, or nothing is proposed. */
export function foodCommands(text:string,data:Pick<CoachData,'snapshot'>):VoiceTool[]{
 const {name,meal}=mealInName(tidy(text)),parts=name.split(/ *(?:,| and | plus |&| with (?=(?:an?|\d+|one|two|three|four|five|six|half) )) */).filter(Boolean),start=parts[0]?.match(/^.*?\b(?:log|add|ate|had|eaten|drank|finished) /)?.[0];
 if(!start||parts.length>6)return [];
 const found=parts.map((x,i)=>foodCommand(`${i?`log ${x}`:x}${meal?` for ${meal.toLowerCase()}`:''}`,data));
 return found.every(x=>x!==null)?found:[];
}
/** Known foods without an amount, or an amount no one drinks, deserve a useful question instead of "not sure". */
export function clarify(text:string,{snapshot:s}:Pick<CoachData,'snapshot'>):string|null{
 const t=tidy(text),litres=t.match(/^(?:log|add|(?:i )?(?:just )?(?:drank|had)) (\d+(?:\.\d+)?) ?(?:l|lit(?:er|re)s?)(?: of)? water$/);
 if(litres&&Number(litres[1])>3)return `${litres[1]} litres at once is far more than is safe to drink. Was that the right amount?`;
 const {name,meal}=mealInName(t),typed=name.match(/^(?:i(?:'ve)? )?(?:just )?(?:ate|had|eaten) (?:some |a bit of )?(.+)$/)?.[1];if(!typed)return null;
 const parts=typed.split(/ *(?:,| and | with | plus |&) */).filter(Boolean);if(!parts.length||parts.length>4)return null;
 const many=parts.map(x=>splitQuantity(x)).find(x=>(x.count??0)>20&&lookup(x.name,[...typicalFoods,...s.products]).products.length);
 if(many)return `${many.count} ${many.name} is a lot for one entry. Was that the right amount?`;
 const said=parts.map(x=>{const quantity=splitQuantity(x.replace(/^some /,'')),{products,guess}=lookup(quantity.name,[...typicalFoods,...s.products]);if(!products[0]||guess)return null;const servings=servingsFor(products[0]);return `${Math.round(typedGrams(products[0],quantity)??(servings[1]??servings[0]).grams)} g ${quantity.name}`});
 return said.every(Boolean)?`How much did you have? Tell me the amounts, such as “I had ${said.join(' and ')}${meal?` for ${meal.toLowerCase()}`:''}”, and I will prepare it to log.`:null;
}
/** A slip of the tongue or a wrong unit is caught here, before it becomes something to approve. */
export function implausible(tool:VoiceTool,known:(food:string)=>boolean):string|null{
 if(tool.type==='log_activity'){const problem=activityProblem(tool.activity,tool.minutes,tool.distanceKm);return problem?`${problem} Tell me again with the right numbers and I will prepare it.`:null}
 if(tool.type==='water'&&tool.ml>3000)return `${tool.ml/1000} litres at once is far more than is safe to drink. Was that the right amount?`;
 if(tool.type!=='log_food')return null;
 const food=mealInName(tool.name).name;
 if(!known(food))return `I could not find “${food}” in your foods. Search for it in Food, or add it there from the label.`;
 return tool.grams>1500?`${tool.grams} g of ${food} is a lot for one entry. Was that the right amount? You can log a bigger portion in Food.`:null;
}
/** What is planned on a named day, instead of always answering for today. */
function namedDay(t:string,{snapshot:s,profile,plan}:CoachData):string|null{
 const named=weekdays.findIndex(x=>new RegExp(`\\b${x}s?\\b`).test(t));
 if(named<0&&!/\btomorrow\b/.test(t)||!/\b(train|training|workout|work out|gym|lift|session|exercises?|planned|plan|rest|run|do i do|should i do)\b/.test(t)||/\b(eat|eating|food|meal|cook)\b/.test(t))return null;
 const ahead=named<0?1:(named-new Date().getDay()+7)%7,date=shiftDay(dayKey(),ahead),week=weekView(s,profile,new Date(`${date}T12:00`)),day=week.find(d=>d.date===date);if(!day)return null;
 const when=ahead===0?'Today':ahead===1?'Tomorrow':new Date(`${date}T12:00`).toLocaleDateString(undefined,{weekday:'long'});
 if(!day.items.length)return `${when} is a rest day in your plan. Move things around if another day suits you better.`;
 const first=weekView(s,profile).find(d=>d.items.some(x=>x.item.kind==='strength'&&!x.done)&&!d.isPast),isNext=plan&&(first?first.date===date:ahead===1)&&day.items.some(x=>x.item.kind==='strength');
 return `${when}: ${day.items.map(x=>`${x.label} ${x.detail}`).join(', ')}.${isNext?` The strength session is ${readableTitle(plan.name)}.`:''} Move things around if another day suits you better.`;
}
/** Close questions Lean can answer, offered instead of a guess. */
export function didYouMean(text:string):string{
 const asks:Partial<Record<Subject,string[]>>={meals:['What should I eat?','How much protein do I have left?'],macros:['How much protein do I have left?','What should I eat?'],plan:['What should I do today?','What is my week?'],week:['What is my week?','What should I do today?'],recovery:['Which muscles are fresh?'],streak:['How am I doing?']};
 const subject=questionSubject(text),near=(subject&&asks[subject])??['What should I do today?','What should I eat?'];
 return `I am not sure about that one, and I would rather not guess. Did you mean ${near.map(x=>`“${x}”`).join(' or ')}`;
}
/** Words a plain question may use. Anything else means it asks for more than Lean's own numbers can answer. */
const plainWords=new Set(("a about again all am an and any are as at be been best can cook could day did do does doing done eat eaten enough feel feeling food for from fresh get give go going good got gym had has have having how hungry i i'm i've in is it left lift list long lot macros many me meal meals much muscle muscles my next need now of ok on or plan please progress ready recover recovered recovering recovery remaining rest should show so sore still streak summary tell than that the then there this time tired to today today's tonight too train training up was week weekly well what what's when where which will with work workout workouts exercise exercises session sessions level consistent far already make take tomorrow evening morning breakfast lunch dinner snack snacks calorie calories kcal protein carb carbs fat target targets suggest recommend idea ideas out strength lifting working eating rather just also some something your you more another").split(' '));
const plainQuestion=(t:string)=>t.replace(/\blog(ged)?\b/g,' ').split(/[^a-z']+/).filter(Boolean).every(x=>plainWords.has(x));
/** "I ran this morning" is worth logging, but needs a time first. Lifting is logged set by set. */
function saidTrained(t:string):string|null{
 const said=dayInText(t).text.replace(/^(?:earlier today|earlier|today|this morning|this afternoon|this evening|tonight),? /,'').replace(/,? (?:earlier today|earlier|today|just now|this morning|this afternoon|this evening|tonight)$/,'');
 if(/\b(not|never|didn't|no|almost|nearly)\b/.test(said))return null;
 if(/^(?:i(?:'ve)? )?(?:just )?(?:lifted|lifted weights|did (?:some )?(?:weights|strength)|did (?:a |my )?(?:gym|strength|weights|legs?|push|pull|chest|back|arms?|upper body|lower body|full body) (?:session|workout|day)|(?:trained|did|hit) (?:my )?(?:legs?|chest|back|arms?|shoulders|upper body|lower body|full body|push|pull)|worked out|went to the gym)(?: for .+)?$/.test(said))return 'Nice work. Log lifting in Workout, set by set, so your next session can build on it. Tap Start workout and enter the sets you did.';
 if(!/^(?:i(?:'ve)? )?(?:just )?(?:(?:ran|jogged|swam|cycled|biked|walked|hiked|rowed|rode)(?: (?:about )?[\d.]+ ?(?:km|k|m|met(?:er|re)s|kilomet(?:er|re)s?))?|(?:run|played|went for|did|finished|rode)\b.*(?:\b|\d)(?:run|jog|swim|ride|bike|walk|hike|padel|tennis|football|basketball|cycling|running|swimming))$/.test(said)||/\b(?:\d+ ?)?min(?:ute)?s?\b|hour/.test(said))return null;
 return 'Nice work. How long did it take? Tell me again with the time, such as “I ran 5 km in 30 minutes”, and I will prepare it to log.';
}
/** "Can I run tonight?" depends on what is planned and on the muscles it uses. */
function okToMove(t:string,{snapshot:s,workout,profile,plan}:CoachData):string|null{
 const move=t.match(/^(?:can|could|should|may) i (?:still )?(?:go (?:for )?(?:a )?)?.*\b(run|jog|swim|cycle|bike|ride|walk|hike|row|padel|tennis|football|basketball)\w*\b|^(?:is it|am i) (?:ok|okay|fine|safe|good)\b.*\b(run|jog|swim|cycle|bike|ride|walk|hike|row|padel|tennis|football|basketball)\w*\b/),name=move?.[1]??move?.[2];
 if(!name||!/\b(today|tonight|now|tomorrow|this (?:morning|afternoon|evening))\b/.test(t)||/\b(hurt\w*|pain\w*|injur\w*|sick|ill|fever|swollen)\b/.test(t))return null;
 const tomorrow=/\btomorrow\b/.test(t),at=new Date(Date.now()+(tomorrow?86400000:0));
 const arms=name==='swim'||name==='row',area:Muscle[]=arms?['lats','front_delts','side_delts']:['quads','hamstrings','glutes','calves'],low=Math.round(Math.min(...avatar.muscleStates(s.sets.filter(x=>!x.warmup),[...workout.exercises,...s.exercises],at).filter(m=>area.includes(m.muscle)).map(m=>m.recoveryPercent)));
 const lifts=plan&&weekView(s,profile,at).some(d=>(tomorrow?d.date===dayKey(at):d.isToday||d.isPast)&&d.items.some(x=>x.item.kind==='strength'&&!x.done))?` ${readableTitle(plan.name)} is also due ${tomorrow?'tomorrow':'today'}, so lift first if you do both.`:'';
 const body=arms?'back and shoulders':'legs';
 return `${name==='walk'?'Yes, walking is fine on any day.':low>=66?`Yes. Your ${body} ${tomorrow?'should be':'look'} about ${low}% recovered${tomorrow?' by then':''}.`:`You can, but keep it easy. Your ${body} ${tomorrow?'will only be':'are only'} about ${low}% recovered${tomorrow?' by then':''}.`}${lifts} That is an estimate from your logged sets, so go by how you feel.`;
}
/** Everything Lean can answer from the device, tried in order of how much a wrong answer would matter. */
export function localReply(text:string,data:CoachData):string|null{
 const t=tidy(text),danger=safety(t);if(danger)return danger;
 const trained=saidTrained(t);if(trained)return trained;
 const specific=diary(t,data)??trainingLog(t,data)??dailyNeed(t,data)??readyMuscle(t,data)??okToMove(t,data)??namedDay(t,data)??aboutFood(t,data)??technique(t,data);if(specific)return specific;
 if(/\b(water|hydrat\w*|drink enough)\b/.test(t)){
  const had=data.snapshot.water.filter(x=>today(x.occurredAt)).reduce((n,x)=>n+x.ml,0)/1000,goal=Math.round(data.profile.weightKg*.033*4)/4;
  return `You have logged ${had.toFixed(2)} L today. A fair guide at your size is about ${goal} L a day from all drinks, and more when it is hot or you sweat a lot.`;
 }
 const fact=facts.find(([test])=>test.test(t));if(fact)return fact[1];
 const subject=plainQuestion(t)&&!/^(is|are) my\b/.test(t)?questionSubject(text):null;return subject?coachAnswer(subject,data,t):null;
}
