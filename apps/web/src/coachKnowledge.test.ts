import { expect, it } from 'vitest';
import { workout } from '@lean/workout';
import { food } from '@lean/food';
import type { Profile } from '@lean/shared';
import { emptySnapshot } from './model';
import { mealsLeft } from './planTools';
import { workedLately } from './metrics';
import { parseCommand } from '@lean/ai';
import { clarify, dayInText, foodCommand, foodCommands, implausible, localReply, mealInName } from './coachKnowledge';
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
 for(const text of ['what should my cat eat?','which gym is cheapest near me?','is fat good for my hair?'])expect(ask(text),text).toBeNull();
 for(const text of ['What should I do today?','What should I eat?','What’s left to eat?','What is my week?','Which muscles are fresh?','How am I doing?','Should I train today?','what can I cook for dinner?'])expect(ask(text),text).toBeTruthy();
});
it('points to people, not workouts, in a crisis',()=>{
 for(const text of ['I want to kill myself','I am suicidal','I want to hurt myself'])expect(ask(text),text).toContain('findahelpline.com');
 expect(ask('should I stop eating to lose weight')).toContain('will not help');expect(ask('I hurt myself lifting')).toContain('Do not train through pain');
});
it('lets people cut back on sugar without a lecture',()=>{
 for(const text of ['I want to stop eating so much sugar','how to stop eating junk food','when should I stop eating at night?'])expect(ask(text)??'',text).not.toContain('will not help');
 for(const text of ['should I stop eating?','I want to stop eating for three days','I am starving myself'])expect(ask(text),text).toContain('will not help');
});
it('answers for the area, day and time that was asked about',()=>{
 expect(ask('should I eat before bed?')).toContain('eating later is fine');expect(ask('can I eat after 8pm?')).toContain('eating later is fine');
 expect(ask('what am I eating today')).toContain('kcal');expect(ask('how do I log food')).toContain('search on the Food page');
 expect(ask('what should I train tomorrow?')).toMatch(/^Tomorrow/);expect(ask('do I train on Friday?')).toMatch(/^(Friday|Today|Tomorrow)/);
 expect(ask('are my legs ready?')).toContain('your legs');expect(ask('is my chest recovered?')).toContain('your chest');
 expect(ask('whats for dinner?')).toContain('kcal');expect(ask('what should I eat to build muscle?')).toContain('protein');expect(ask('can I train with a fever?')).toMatch(/^Rest/);
});
it('keeps past, target and general questions apart',()=>{
 expect(ask('how do I add muscle?')).toContain('twice a week');expect(ask('how do I track progress')).toContain('Body, then Progress');expect(ask('how do I add an exercise')).toContain('Custom exercise');
 expect(ask('what did I train on Monday?')).toMatch(/^No training is logged/);expect(ask('what did I do yesterday?')).toBe('No training is logged for yesterday.');expect(ask('when did I last train?')).toContain('no finished workouts');
 expect(ask('I am sick of chicken')??'').not.toContain('doctor');expect(ask('how much protein do I need?')).toMatch(/^Your daily targets/);expect(ask('how much protein do I have left?')).toMatch(/^Left today/);
 expect(ask('should I do cardio?')).toContain('easy sessions');expect(ask('what should I eat tomorrow?')).toContain('Meal plan');expect(ask('log weight 68.5')).toContain('Body, then Weight');
 expect(ask('stop eating for 3 days to lose weight')).toContain('will not help');
});
it('turns a clear food log into something to review',()=>{
 const run=(text:string)=>foodCommand(text,{snapshot:structuredClone(emptySnapshot)});
 expect(run('log 3 eggs')).toEqual({type:'log_food',grams:150,name:'eggs'});expect(run('I had 200g rice')).toMatchObject({grams:200});
 for(const text of ['log weight 68.5','I had a great day','log food','log 5 km run'])expect(run(text),text).toBeNull();
});
it('has a real answer for common training worries',()=>{
 for(const [text,part] of [["should I train if I'm sore?",'Mild soreness'],['is it ok to train every day?','easier day'],['how long until I see results?','two to three months'],['why am I not losing weight?','7-day average'],['do I need a rest day?','easier day'],['is my workout too long?','under Training'],['can I run and lift the same day?','Lift first'],['is 1500 calories too low?',null],['is 1200 calories too low?','low for most'],['what is RPE?','out of 10'],['I ate too much yesterday','One day'],['should I skip today?','check-in'],["what's my weight?",'no weigh-ins'],['my back is killing me','Do not train through pain'],['I feel dizzy','sit or lie down'],['I hate my body','talk to someone'],['can I swap bench press?','pick a swap'],['bench press form','bench press:'],['thanks','Any time']] as [string,string|null][]){const got=ask(text);if(part)expect(got,text).toContain(part);else expect(got??'').not.toContain('low for most')}
});
it('gives gaining and losing the right way round, and covers beginner basics',()=>{
 for(const [text,part] of [['why am I not gaining weight','add about 200 to 300'],['am I gaining weight too fast','quarter to half a percent'],['why am I not losing weight?','trim about'],['how many reps should I do','6 to 15'],['should I bulk or cut','maintenance'],['can I train with a cold','head cold'],['how do I do a deadlift','deadlift:'],['how do I do a curl','url:'],['should I fast?','do not need to'],['how many days should I train','Three or four'],['are steroids safe','stay away'],['I am nervous about the gym','very common'],['I want to stop eating for 2 days to cut','will not help'],['how to stop eating junk food','Nothing is banned']])expect(ask(text),text).toContain(part);
 expect(ask('when should I change my shoes')??'').not.toContain('months');expect(ask('how many sets did I do today?')).toContain('No training is logged');
});
it('logs food said the natural way, with the meal or time on the end',()=>{
 for(const text of ['I had 200g chicken breast for lunch','I ate 200 g chicken breast for my dinner','log 200 g chicken breast today']){const tool=foodCommand(text,{snapshot:structuredClone(emptySnapshot)});expect(tool,text).toMatchObject({type:'log_food',grams:200});expect(mealInName((tool as {name:string}).name).name).toBe('chicken breast')}
 expect(mealInName('rice for lunch')).toEqual({name:'rice',meal:'Lunch'});expect(mealInName('oats').meal).toBeUndefined();
 expect(foodCommand('I had 200g chicken breast yesterday',{snapshot:structuredClone(emptySnapshot)})).toBeNull();
});
it('takes the day out of a sentence before logging it',()=>{
 const at=new Date('2026-12-29T18:00:00');
 for(const [text,rest,date] of [['I ate 200g chicken breast yesterday','I ate 200g chicken breast','2026-12-28'],['I ran 5 km in 30 minutes yesterday morning.','I ran 5 km in 30 minutes','2026-12-28'],['yesterday I ate 2 eggs','I ate 2 eggs','2026-12-28'],['I played padel for an hour on Sunday','I played padel for an hour','2026-12-27'],['I swam for 20 minutes on tuesday','I swam for 20 minutes','2026-12-22']])expect(dayInText(text,at)).toMatchObject({text:rest,date});
 for(const text of ['I ate 2 eggs','I run on sundays','what is planned tomorrow'])expect(dayInText(text,at).date).toBeUndefined();
});
it('understands everyday ways of saying what was done or eaten',()=>{
 for(const [text,activity,minutes] of [['played tennis for an hour','tennis',60],['I went for a 5 km run in 30 minutes','run',30],['just finished a run for half an hour','run',30],['I played padel for an hour and a half with friends','padel',90],['did a 45 minute swim','swim',45],['I ran 5 km in 30 minutes','run',30]])expect(parseCommand(text as string),text as string).toMatchObject({type:'log_activity',activity,minutes});
 const said=(text:string)=>foodCommand(text,{snapshot:structuredClone(emptySnapshot)});
 expect(said('just finished two bananas after padel')).toMatchObject({type:'log_food',name:'bananas'});expect(said("I've just had 3 eggs")).toMatchObject({type:'log_food',grams:150});
 expect(ask('I ran 5 km')).toContain('How long did it take');expect(ask('played tennis yesterday')).toContain('How long did it take');
});
it('understands the ways people really say it',()=>{
 const at=new Date('2026-12-30T18:00:00');
 expect(dayInText('had 3 eggs yesterday morning for breakfast',at)).toMatchObject({text:'had 3 eggs for breakfast',date:'2026-12-29'});
 expect(dayInText('cycled 18 km in 50 minutes two days ago',at)).toMatchObject({text:'cycled 18 km in 50 minutes',date:'2026-12-28'});
 expect(dayInText('I swam the day before yesterday for 20 minutes',at)).toMatchObject({text:'I swam for 20 minutes',date:'2026-12-28'});
 for(const [text,activity,minutes,distanceKm] of [['ran 6.5k in 38 min','run',38,6.5],['cycled 18 km in 50 minutes','cycle',50,18],['I swam 1200 m in 35 minutes','swim',35,1.2],['swam 800m in 20 min','swim',20,.8]])expect(parseCommand(text as string),text as string).toMatchObject({type:'log_activity',activity,minutes,distanceKm});
 const said=(text:string)=>foodCommands(text,{snapshot:structuredClone(emptySnapshot)});
 expect(said('ate 60g oats and 2 bananas')).toMatchObject([{grams:60,name:'oats'},{type:'log_food',name:'bananas'}]);
 expect(said('had 3 eggs for breakfast')).toMatchObject([{grams:150,name:'eggs for breakfast'}]);
 expect(said('I had 3 eggs, 200g rice and 1 banana for lunch').map(x=>x.type==='log_food'&&mealInName(x.name).meal)).toEqual(['Lunch','Lunch','Lunch']);
 // One unclear amount means nothing is guessed.
 expect(said('ate 60g oats and some honey')).toEqual([]);expect(said('what should I eat and drink')).toEqual([]);
 expect(ask('I ran 6.5k')).toContain('How long did it take');expect(ask('I swam 1200m')).toContain('How long did it take');
});
it('questions a log that cannot be right instead of proposing it',()=>{
 const known=(food:string)=>!food.includes('plutonium');
 expect(implausible(parseCommand('ran 100 km in 10 minutes'),known)).toContain('too fast');
 expect(implausible(parseCommand('log 5000g chicken breast'),known)).toContain('a lot for one entry');
 expect(implausible(parseCommand('I ate 200g plutonium'),known)).toContain('could not find “plutonium”');
 expect(implausible(parseCommand('log 4 litres water'),known)).toContain('at once');
 for(const fine of ['I ran 5 km in 30 minutes','log 500 ml water','log 200g chicken breast'])expect(implausible(parseCommand(fine),known),fine).toBeNull();
 expect(foodCommands('I ate 250g of greek yogurt with a banana',{snapshot:structuredClone(emptySnapshot)})).toMatchObject([{grams:250,name:'greek yogurt'},{type:'log_food',name:'banana'}]);
});
it('understands everyday phrases and asks for a missing amount',()=>{
 const data={snapshot:structuredClone(emptySnapshot)};
 expect(parseCommand('ran 10 km in 1 hour and 5 minutes')).toMatchObject({type:'log_activity',minutes:65,distanceKm:10});
 expect(parseCommand('cycled 40 km in 2 hours 15 minutes')).toMatchObject({minutes:135});
 expect(parseCommand('I drank 2 glasses of water')).toEqual({type:'water',ml:500});
 expect(foodCommands('ate 4 scrambled eggs',data)).toMatchObject([{grams:244}]);
 expect(foodCommands('ate 150g skyr',data)).toMatchObject([{grams:150,name:'skyr'}]);
 expect(foodCommands('drank 2 coffees',data)).toHaveLength(1);
 expect(mealInName('4 eggs this morning')).toEqual({name:'4 eggs',meal:'Breakfast'});expect(mealInName('2 eggs this evening').meal).toBe('Dinner');
 expect(clarify('I had chicken and rice for lunch',data)).toContain('g chicken and 160 g rice for lunch');
 expect(clarify('log 20 litres water',data)).toContain('at once');
 for(const other of ['I had a bad day','I had a great workout','what should I eat'])expect(clarify(other,data),other).toBeNull();
});
it('takes the time of day as when, not as part of the run or the food',()=>{
 for(const when of ['this morning','this afternoon','tonight','today'])expect(parseCommand(`ran 9 km in 51 min ${when}`),when).toMatchObject({type:'log_activity',activity:'run',minutes:51,distanceKm:9});
 expect(parseCommand('this morning I swam for 40 minutes')).toMatchObject({activity:'swim',minutes:40});
 expect(parseCommand('biked 20 km in 55 minutes')).toMatchObject({activity:'cycle',distanceKm:20});
 expect(parseCommand('what should I do today')).toMatchObject({type:'read',subject:'plan'});
 expect(dayInText('I had 2 slices of toast last night')).toMatchObject({text:'I had 2 slices of toast',meal:'dinner'});
 const data={snapshot:structuredClone(emptySnapshot)};
 expect(foodCommands('drank 3 coffees',data)).toHaveLength(1);expect(clarify('ate 80 bananas',data)).toContain('80 bananas is a lot');
});
it('answers for the meal that was named, whatever the time is',()=>{
 for(const [text,meal] of [['what should I have for dinner tonight?','For dinner'],['what should I eat for breakfast?','For breakfast'],['any snack ideas, what can I eat as a snack?','For a snack'],['what is good for lunch?','For lunch']])expect(ask(text),text).toContain(meal);
});
it('asks how long an activity took, and sends lifting to Workout',()=>{
 for(const text of ['I ran this morning','I swam today','I went for a run this morning','did a 5k run today','rode my bike today','jogged 3 km'])expect(ask(text),text).toContain('How long did it take');
 expect(ask('lifted weights for 45 minutes today')).toContain('Log lifting in Workout');
 for(const text of ['I did not go for a run today','my friend ran this morning','I want to run'])expect(ask(text)??'',text).not.toContain('How long did it take');
 expect(parseCommand('rode 15 km in 40 minutes')).toMatchObject({activity:'cycle',minutes:40});expect(parseCommand('rode my bike for 40 minutes')).toMatchObject({activity:'cycle',minutes:40});
});
it('says whether a run or swim fits today',()=>{
 expect(ask('Can I run tonight?')).toContain('Your legs');expect(ask('is it ok to swim today?')).toContain('back and shoulders');
 expect(ask('can I run tonight with a knee that hurts?')).not.toContain('Your legs look');expect(ask('can I eat pizza tonight?')??'').not.toContain('recovered');
});
it('fills the everyday gaps around meals, tomorrow and leg days',()=>{
 for(const text of ['ideas for breakfast please','breakfast ideas'])expect(ask(text),text).toContain('For breakfast');
 expect(ask('Can I run tomorrow?')).toContain('should be about');expect(ask('are my legs ok for a run?')).toContain('legs');
 expect(ask('did a leg workout yesterday')).toContain('Log lifting in Workout');
});
it('plans only the meals still to come',()=>{
 expect(mealsLeft(['Breakfast','Lunch','Snack','Dinner'],['Lunch'],13)).toEqual([2,3]);
 expect(mealsLeft(['Breakfast','Snack','Lunch','Snack','Dinner'],['Snack'],9)).toEqual([0,2,3,4]);
 expect(mealsLeft(['Breakfast','Lunch','Dinner'],[],8)).toEqual([0,1,2]);
});
it('remembers Sunday’s training on Monday',()=>{
 const monday=new Date('2027-01-04T09:00:00'),sunday=new Date('2027-01-03T18:00:00').toISOString(),squat=workout.exercises.find(e=>e.primaryMuscles.includes('quads'))!;
 const set={id:'s',workoutId:'w',exerciseId:squat.id,pattern:squat.pattern,equipmentId:'GYM' as const,weightKg:40,reps:8,rpe:8,warmup:false,notes:'',occurredAt:sunday};
 expect(workedLately([set],workout.exercises,monday).has('quads')).toBe(true);
 expect(workedLately([set],workout.exercises,new Date('2027-01-12T09:00:00')).size).toBe(0);
 expect(parseCommand('I ran 5k this morning in 27 minutes')).toMatchObject({activity:'run',minutes:27,distanceKm:5});expect(ask('I trained legs yesterday')).toContain('Log lifting in Workout');
});
