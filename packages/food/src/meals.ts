import type { FoodEntry, MealPreferences, Nutrients } from '@lean/shared';

// Generic values per 100 g, rounded from typical USDA FoodData Central entries.
// They plan a meal; brands and cooking change the real figure, so entries stay "estimated".
export type Row=[string,number,number,number,number,number,number,number,string?];
export const table:Record<string,Row>={
 // name, kcal, protein, carbs, fat, fiber, sugar, sodium mg, tags
 oats:['Rolled oats, dry',379,13.2,67.7,6.5,10.1,1,6,'gluten'],
 milk:['Semi-skimmed milk',50,3.4,4.8,2,0,4.8,44,'dairy'],
 soy_milk:['Unsweetened soy milk',38,3.5,1.7,2,.5,.5,40,'soy'],
 yogurt:['Greek yogurt, low fat',73,10,3.9,1.9,0,3.6,34,'dairy'],
 cottage:['Cottage cheese, low fat',82,11.1,4.3,2.3,0,4,320,'dairy'],
 whey:['Whey protein powder',390,78,8,5,0,5,250,'dairy'],
 pea_protein:['Pea protein powder',385,80,3,6,2,0,900,''],
 egg:['Eggs, cooked',155,12.6,1.1,10.6,0,1.1,124,'egg'],
 egg_white:['Egg whites, cooked',52,10.9,.7,.2,0,.7,166,'egg'],
 chicken:['Chicken breast, cooked',165,31,0,3.6,0,0,74,'meat'],
 beef:['Lean beef mince, cooked',215,26.5,0,11.8,0,0,72,'meat'],
 turkey:['Turkey breast, cooked',147,30,0,2.1,0,0,99,'meat'],
 salmon:['Salmon, cooked',206,22.1,0,12.4,0,0,61,'fish'],
 tuna:['Tuna in water, drained',116,25.5,0,.8,0,0,247,'fish'],
 prawns:['Prawns, cooked',99,24,.2,.3,0,0,111,'fish shellfish'],
 paneer:['Paneer',300,19,4,23,0,2,30,'dairy'],
 tofu:['Firm tofu',144,17.3,2.8,8.7,2.3,.6,14,'soy'],
 tempeh:['Tempeh',192,20.3,7.6,10.8,5,0,9,'soy'],
 lentils:['Lentils, cooked',116,9,20.1,.4,7.9,1.8,2,''],
 chickpeas:['Chickpeas, cooked',164,8.9,27.4,2.6,7.6,4.8,7,''],
 beans:['Black beans, cooked',132,8.9,23.7,.5,8.7,.3,1,''],
 hummus:['Hummus',237,7.8,15,17.8,5.5,.6,426,'sesame'],
 rice:['White rice, cooked',130,2.7,28.2,.3,.4,.1,1,''],
 quinoa:['Quinoa, cooked',120,4.4,21.3,1.9,2.8,.9,7,''],
 pasta:['Pasta, cooked',158,5.8,30.9,.9,1.8,.6,1,'gluten'],
 potato:['Potato, boiled',87,1.9,20.1,.1,1.8,.9,4,'veg0'],
 sweet_potato:['Sweet potato, baked',90,2,20.7,.2,3.3,6.5,36,'veg'],
 bread:['Wholegrain bread',247,13,41,3.4,7,6,450,'gluten'],
 wrap:['Wholewheat wrap',300,9,49,7.5,7,3,600,'gluten'],
 granola:['Granola',470,10,64,20,7,20,30,'gluten nuts'],
 banana:['Banana',89,1.1,22.8,.3,2.6,12.2,1,'veg'],
 berries:['Mixed berries',50,.8,12,.3,4.5,7,1,'veg'],
 apple:['Apple',52,.3,13.8,.2,2.4,10.4,1,'veg'],
 dates:['Dates',280,2.2,75,.3,7.5,64,2,'veg0'],
 avocado:['Avocado',160,2,8.5,14.7,6.7,.7,7,'veg'],
 broccoli:['Broccoli, cooked',35,2.4,7.2,.4,3.3,1.4,41,'veg'],
 greens:['Spinach and salad leaves',21,2.2,3.4,.3,2,.7,55,'veg'],
 tomato:['Tomatoes',18,.9,3.9,.2,1.2,2.6,5,'veg'],
 cucumber:['Cucumber',15,.7,3.6,.1,.5,1.7,2,'veg'],
 peppers:['Peppers and onions, cooked',40,1,8,.8,1.8,4.5,3,'veg'],
 mixed_veg:['Mixed vegetables, cooked',60,2.9,11.5,.3,4.4,3.1,35,'veg'],
 tomato_sauce:['Tomato sauce',45,1.4,8,1.2,1.8,5,350,'veg'],
 coconut_milk:['Light coconut milk',75,.7,2.5,7,0,1.5,20,'coconut'],
 oil:['Olive oil',884,0,0,100,0,0,2,''],
 peanut_butter:['Peanut butter',598,22,22,51,5,10,430,'nuts peanut'],
 almonds:['Almonds',579,21.2,21.6,49.9,12.5,4.4,1,'nuts'],
 chia:['Chia seeds',486,16.5,42,30.7,34,0,16,''],
 feta:['Feta',265,14.2,4,21.3,0,4,917,'dairy'],
 cheddar:['Mozzarella, light',254,24.3,2.8,15.9,0,1.1,620,'dairy'],
 honey:['Honey',304,.3,82.4,0,.2,82,4,'honey'],
 
};
export type Meal=FoodEntry['meal'];
/** p = protein source (scaled for protein), c = energy source (scaled for calories), f = fixed. */
type Part=[keyof typeof table&string,number,'p'|'c'|'f'];
export type Recipe={id:string;name:string;meals:Meal[];minutes:number;parts:Part[];steps:string[]};
const r=(id:string,name:string,meals:Meal[],minutes:number,parts:Part[],...steps:string[]):Recipe=>({id,name,meals,minutes,parts,steps});
const B:Meal[]=['Breakfast'],M:Meal[]=['Lunch','Dinner'],S:Meal[]=['Snack'];
export const recipes:Recipe[]=[
 r('protein_oats','Protein oats with berries',B,8,[['oats',60,'c'],['milk',200,'f'],['whey',25,'p'],['berries',100,'f']],'Simmer the oats in the milk for five minutes.','Take off the heat, stir in the protein and top with berries.'),
 r('overnight_oats','Overnight oats, banana and chia',B,5,[['oats',55,'c'],['yogurt',180,'p'],['milk',120,'f'],['chia',10,'f'],['banana',100,'f']],'Mix everything except the banana and chill overnight.','Slice the banana on top.'),
 r('eggs_toast','Eggs, avocado and toast',B,10,[['egg',110,'p'],['egg_white',80,'p'],['bread',70,'c'],['avocado',50,'f'],['tomato',80,'f']],'Cook the eggs how you like them.','Serve on toast with avocado and tomato.'),
 r('veg_omelette','Vegetable omelette and potatoes',B,18,[['egg',150,'p'],['peppers',100,'f'],['greens',40,'f'],['potato',200,'c'],['feta',20,'f']],'Brown the cooked potatoes in a pan.','Cook the vegetables, add the eggs and fold in the feta.'),
 r('yogurt_bowl','Greek yogurt bowl',['Breakfast','Snack'],4,[['yogurt',250,'p'],['granola',40,'c'],['berries',100,'f'],['honey',8,'f']],'Layer the yogurt, granola and berries.','Finish with honey.'),
 r('tofu_scramble','Tofu scramble on toast',B,12,[['tofu',180,'p'],['peppers',100,'f'],['greens',40,'f'],['bread',80,'c']],'Crumble the tofu into a hot pan with the vegetables.','Season well and serve on toast.'),
 r('vegan_oats','Peanut butter soy oats',B,8,[['oats',60,'c'],['soy_milk',250,'f'],['pea_protein',22,'p'],['peanut_butter',12,'f'],['banana',80,'f']],'Simmer the oats in the soy milk.','Stir in the protein and peanut butter, then add banana.'),
 r('chicken_rice','Chicken, rice and greens',M,25,[['chicken',150,'p'],['rice',200,'c'],['broccoli',120,'f'],['oil',7,'f']],'Season the chicken and cook it through.','Serve with rice and broccoli, with the oil over the top.'),
 r('chicken_wrap','Chicken and hummus wrap',M,10,[['chicken',120,'p'],['wrap',70,'c'],['hummus',35,'f'],['greens',40,'f'],['tomato',60,'f']],'Spread the wrap with hummus.','Fill, roll and toast it if you like.'),
 r('beef_bowl','Beef and bean burrito bowl',M,20,[['beef',120,'p'],['rice',160,'c'],['beans',80,'f'],['peppers',80,'f'],['tomato',80,'f'],['avocado',30,'f']],'Brown the beef with cumin and paprika.','Build the bowl over rice.'),
 r('beef_pasta','Beef tomato pasta',M,25,[['beef',120,'p'],['pasta',190,'c'],['tomato_sauce',130,'f'],['greens',50,'f']],'Brown the beef, then simmer it in the sauce.','Toss with pasta and wilt in the greens.'),
 r('turkey_sweet','Turkey and sweet potato',M,30,[['turkey',150,'p'],['sweet_potato',250,'c'],['mixed_veg',150,'f'],['oil',7,'f']],'Bake the sweet potato.','Pan-cook the turkey and serve with the vegetables.'),
 r('salmon_potato','Salmon, potatoes and salad',M,25,[['salmon',140,'p'],['potato',250,'c'],['greens',60,'f'],['cucumber',80,'f']],'Roast the salmon for about 12 minutes until it flakes.','Serve with boiled potatoes and salad.'),
 r('tuna_pasta','Tuna and tomato pasta',M,15,[['tuna',120,'p'],['pasta',190,'c'],['tomato_sauce',120,'f'],['peppers',80,'f'],['oil',5,'f']],'Warm the sauce with the peppers.','Stir through the pasta and tuna.'),
 r('prawn_stir','Prawn stir-fry with rice',M,15,[['prawns',170,'p'],['rice',210,'c'],['mixed_veg',160,'f'],['oil',9,'f']],'Stir-fry the vegetables on high heat.','Add the prawns until pink and opaque, then serve on rice.'),
 r('tofu_curry','Tofu coconut curry',M,25,[['tofu',190,'p'],['rice',180,'c'],['coconut_milk',90,'f'],['mixed_veg',140,'f']],'Brown the tofu.','Simmer with curry paste, coconut milk and vegetables. Serve on rice.'),
 r('lentil_dal','Lentil dal, rice and yogurt',M,30,[['lentils',260,'p'],['rice',140,'c'],['yogurt',120,'p'],['greens',50,'f'],['oil',6,'f']],'Fry cumin, garlic and ginger in the oil, then add the lentils.','Stir in the greens. Serve with rice and yogurt.'),
 r('chickpea_quinoa','Chickpea quinoa bowl',M,15,[['chickpeas',170,'p'],['quinoa',160,'c'],['cucumber',80,'f'],['tomato',80,'f'],['feta',35,'f']],'Toss everything with lemon and herbs.','Eat warm or cold.'),
 r('paneer_wrap','Paneer tikka wrap',M,18,[['paneer',90,'p'],['wrap',65,'c'],['peppers',90,'f'],['yogurt',80,'p']],'Sear the spiced paneer and peppers.','Wrap with the yogurt.'),
 r('tempeh_noodle','Tempeh and vegetable rice bowl',M,20,[['tempeh',150,'p'],['rice',180,'c'],['mixed_veg',150,'f']],'Brown the sliced tempeh.','Add the vegetables, season with soy sauce and serve on rice.'),
 r('bean_sweet','Black bean stuffed sweet potato',M,30,[['beans',190,'p'],['sweet_potato',240,'c'],['tofu',90,'p'],['avocado',35,'f'],['tomato',70,'f']],'Bake the sweet potato.','Fill with warm beans and tofu, then avocado and tomato.'),
 r('egg_fried_rice','Egg fried rice',M,15,[['egg',130,'p'],['egg_white',120,'p'],['rice',210,'c'],['mixed_veg',140,'f'],['oil',4,'f']],'Scramble the eggs and set aside.','Fry the rice and vegetables, then stir the eggs back in.'),
 r('shake','Banana protein shake',S,3,[['whey',30,'p'],['milk',250,'f'],['banana',100,'c']],'Blend until smooth.'),
 r('vegan_shake','Berry pea-protein shake',S,3,[['pea_protein',28,'p'],['soy_milk',250,'f'],['banana',90,'c'],['berries',80,'f']],'Blend until smooth.'),
 r('apple_pb','Apple and peanut butter',S,2,[['apple',160,'c'],['peanut_butter',25,'f']],'Slice the apple and dip.'),
 r('cottage_fruit','Cottage cheese and berries',S,2,[['cottage',200,'p'],['berries',100,'c'],['almonds',12,'f']],'Top the cottage cheese with berries and almonds.'),
 r('hummus_veg','Hummus, cucumber and toast',S,4,[['hummus',60,'f'],['cucumber',120,'f'],['bread',40,'c']],'Toast the bread and dip away.'),
 r('dates_almond','Dates and almonds',S,1,[['dates',30,'c'],['almonds',20,'f']],'Handy before training.'),
 r('egg_snack','Boiled eggs and tomatoes',S,10,[['egg',100,'p'],['tomato',120,'f'],['bread',30,'c']],'Boil the eggs for eight to ten minutes.'),
];
const tagsOf=(id:string)=>(table[id][8]??'').split(' ');
const dietBlocks:Record<MealPreferences['diet'],string[]>={any:[],no_pork:[],pescatarian:['meat'],vegetarian:['meat','fish'],vegan:['meat','fish','dairy','egg','honey']};
export const DEFAULT_MEAL_PREFERENCES:MealPreferences={diet:'any',mealsPerDay:4,avoid:[]};
/** Avoid words match ingredient names, recipe names and allergen tags such as nuts, dairy or gluten. */
export function allowedRecipes(preferences:MealPreferences):Recipe[] {
 const words=preferences.avoid.flatMap(x=>{const w=x.toLowerCase().trim();return w.length>3?[w,w.replace(/s$/,'')]:[w]}).filter(Boolean),blocked=dietBlocks[preferences.diet];
 return recipes.filter(recipe=>recipe.parts.every(([id])=>{const tags=tagsOf(id),name=table[id][0].toLowerCase();return !tags.some(t=>blocked.includes(t))&&!words.some(w=>name.includes(w)||tags.includes(w))})&&!words.some(w=>recipe.name.toLowerCase().includes(w)));
}
export type PlannedMeal={recipeId:string;meal:Meal;proteinScale:number;energyScale:number};
export type Ingredient={id:string;name:string;grams:number};
const roundGrams=(g:number)=>g>=20?Math.round(g/5)*5:Math.max(1,Math.round(g));
export function ingredients(planned:PlannedMeal):Ingredient[] {
 const recipe=recipes.find(x=>x.id===planned.recipeId);if(!recipe)return [];
 return recipe.parts.map(([id,grams,kind])=>({id,name:table[id][0],grams:roundGrams(grams*(kind==='p'?planned.proteinScale:kind==='c'?planned.energyScale:1))}));
}
const zero=():Nutrients=>({kcal:0,protein:0,carbs:0,fat:0,fiber:0,sugar:0,sodiumMg:0});
const keys=['kcal','protein','carbs','fat','fiber','sugar','sodiumMg'] as const;
export function plannedNutrients(planned:PlannedMeal):Nutrients {
 const sum=zero();
 for(const item of ingredients(planned))keys.forEach((key,i)=>{sum[key]+=Number(table[item.id][i+1])*item.grams/100});
 return sum;
}
export const sumNutrients=(rows:Nutrients[]):Nutrients=>rows.reduce((sum,row)=>{keys.forEach(k=>{sum[k]+=row[k]});return sum},zero());
export function plannedEntry(planned:PlannedMeal,occurredAt:string,id:string):FoodEntry {
 const recipe=recipes.find(x=>x.id===planned.recipeId)!,items=ingredients(planned);
 return {id,name:recipe.name,grams:items.reduce((n,x)=>n+x.grams,0),nutrients:plannedNutrients(planned),meal:planned.meal,source:`Lean recipe · ${recipe.id}`,confidence:'estimated',fruitVegServings:Math.round(items.filter(x=>tagsOf(x.id).includes('veg')).reduce((n,x)=>n+x.grams/80,0)*10)/10,occurredAt};
}
export const mealSlots=(count:number):Meal[]=>count<=3?['Breakfast','Lunch','Dinner']:count===4?['Breakfast','Lunch','Snack','Dinner']:['Breakfast','Snack','Lunch','Snack','Dinner'];
function random(seed:string){let h=2166136261;for(const c of seed)h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h=Math.imul(h^(h>>>15),2246822507)+0x6D2B79F5|0;return((h^(h>>>13))>>>0)/4294967296}}
/**
 * Deterministic for a seed, so it works offline and never needs an AI provider.
 * Locked meals keep their portions; the others are chosen and scaled around them.
 */
export function planMeals(target:{kcal:number;protein:number},slots:Meal[],preferences:MealPreferences,seed:string,options:{locked?:(PlannedMeal|null)[];recent?:string[];exclude?:string;keep?:string[]}={}):PlannedMeal[] {
 const pool=allowedRecipes(preferences),locked=options.locked??[],next=random(seed),recent=new Set(options.recent??[]);
 const fixed=sumNutrients(locked.filter((x):x is PlannedMeal=>!!x).map(plannedNutrients));
 const need={kcal:Math.max(0,target.kcal-fixed.kcal),protein:Math.max(0,target.protein-fixed.protein)};
 const choices=slots.map((meal,i)=>locked[i]?[]:(()=>{const fits=pool.filter(x=>x.meals.includes(meal)&&x.id!==options.exclude),same=fits.filter(x=>x.id===options.keep?.[i]);return same.length?same:fits})());
 if(choices.some((x,i)=>!locked[i]&&!x.length))return [];
 let best:{score:number;meals:PlannedMeal[]}|null=null;
 for(let attempt=0;attempt<140;attempt++){
  const picks=choices.map(x=>x.length?x[Math.floor(next()*x.length)]:null),ids=[...picks.map(x=>x?.id),...locked.map(x=>x?.recipeId)].filter(Boolean) as string[];
  // Sum each scaling group once, then search a small grid of portion sizes.
  const group={p:[0,0],c:[0,0],f:[0,0]};
  for(const recipe of picks)if(recipe)for(const [id,grams,kind] of recipe.parts){group[kind][0]+=table[id][1]*grams/100;group[kind][1]+=table[id][2]*grams/100}
  const variety=(ids.length-new Set(ids).size)*.4+picks.filter(x=>x&&recent.has(x.id)).length*.06;
  for(let p=.6;p<=2.01;p+=.1)for(let c=.4;c<=2.41;c+=.1){
   const kcal=group.p[0]*p+group.c[0]*c+group.f[0],protein=group.p[1]*p+group.c[1]*c+group.f[1];
   const score=Math.abs(kcal-need.kcal)/Math.max(300,need.kcal)*3+Math.max(0,need.protein-protein)/Math.max(20,need.protein)*2+Math.max(0,protein-need.protein*1.25)/Math.max(20,need.protein)*.5+(Math.abs(p-1)+Math.abs(c-1))*.03+variety;
   if(!best||score<best.score)best={score,meals:slots.map((meal,i)=>locked[i]??{recipeId:picks[i]!.id,meal,proteinScale:Math.round(p*10)/10,energyScale:Math.round(c*10)/10})};
  }
 }
 return best?.meals??[];
}
export function groceryList(days:PlannedMeal[][]):Ingredient[] {
 const totals=new Map<string,Ingredient>();
 for(const item of days.flat().flatMap(ingredients)){const old=totals.get(item.id);totals.set(item.id,{...item,grams:(old?.grams??0)+item.grams})}
 return [...totals.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
