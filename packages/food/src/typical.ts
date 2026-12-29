import type { FoodProduct } from '@lean/shared';
import { table, type Row } from './meals';

// Everyday foods for offline logging. Rounded typical values per 100 g, not a lab record or a brand
// label, so the app marks entries made from them as estimated.
const more:Record<string,Row>={
 // name, kcal, protein, carbs, fat, fiber, sugar, sodium mg, tags
 chicken_thigh:['Chicken thigh, cooked',209,26,0,10.9,0,0,88],
 steak:['Beef steak, cooked',206,29,0,9.2,0,0,60],
 lamb:['Lamb, cooked',294,24.5,0,20.9,0,0,72],
 white_fish:['White fish, cooked',105,22.8,0,.9,0,0,78],
 roti:['Roti or chapati',297,11.3,46.4,7.5,4.9,2.7,409],
 dal:['Dal, cooked',100,6,14,2.5,4,1.5,300],
 biryani:['Chicken biryani',160,8,19.5,5.5,1,1.5,350],
 shawarma:['Chicken shawarma wrap',215,13,19,9.5,1.5,2,500],
 falafel:['Falafel',333,13.3,31.8,17.8,4.9,0,294],
 samosa:['Samosa',262,3.5,24,17,2.1,1.6,420],
 pizza:['Cheese pizza',266,11.4,33.3,10,2.3,3.6,598],
 burger:['Beef burger with bun',254,13,24,12,1.2,4.5,470],
 fries:['French fries',312,3.4,41.4,14.7,3.8,.3,210],
 white_bread:['White bread',265,9,49,3.2,2.7,5,491],
 croissant:['Croissant',406,8.2,45.8,21,2.6,11.3,384],
 pancakes:['Pancakes, plain',227,6.4,28.3,9.7,1,5,439],
 cornflakes:['Cornflakes',357,7.5,84,.4,3.3,10,729],
 noodles:['Egg noodles, cooked',138,4.5,25.2,2.1,1.2,.4,5],
 couscous:['Couscous, cooked',112,3.8,23.2,.2,1.4,.1,5],
 baked_beans:['Baked beans',94,4.8,21,.4,4.1,7.8,343],
 whole_milk:['Whole milk',61,3.2,4.8,3.3,0,4.8,43],
 plain_yogurt:['Plain yogurt, whole milk',61,3.5,4.7,3.3,0,4.7,46],
 cheddar_cheese:['Cheddar cheese',403,23,3.1,33,0,.5,650],
 butter:['Butter',717,.9,.1,81,0,.1,643],
 mayonnaise:['Mayonnaise',680,1,.6,75,0,.6,635],
 ketchup:['Ketchup',101,1,27.4,.1,.3,21.3,907],
 orange:['Orange',47,.9,11.8,.1,2.4,9.4,0,'veg'],
 grapes:['Grapes',69,.7,18.1,.2,.9,15.5,2,'veg'],
 watermelon:['Watermelon',30,.6,7.6,.2,.4,6.2,1,'veg'],
 pineapple:['Pineapple',50,.5,13.1,.1,1.4,9.9,1,'veg'],
 strawberries:['Strawberries',32,.7,7.7,.3,2,4.9,1,'veg'],
 carrots:['Carrots, raw',41,.9,9.6,.2,2.8,4.7,69,'veg'],
 cashews:['Cashews',553,18.2,30.2,43.9,3.3,5.9,12],
 walnuts:['Walnuts',654,15.2,13.7,65.2,6.7,2.6,2],
 dark_chocolate:['Dark chocolate',598,7.8,46,43,11,24,20],
 milk_chocolate:['Milk chocolate',535,7.7,59,30,3.4,52,79],
 crisps:['Potato crisps',536,7,53,35,4.8,.4,525],
 ice_cream:['Vanilla ice cream',207,3.5,23.6,11,.7,21.2,80],
 protein_bar:['Protein bar',370,33,38,11,8,6,300],
 sugar:['Sugar, white',387,0,100,0,0,100,1],
 beer:['Beer',43,.5,3.6,0,0,0,4],
 wine:['Wine',84,.1,2.7,0,0,.8,5],
 pear:['Pear',57,.4,15.2,.1,3.1,9.8,1,'veg'],
 black_coffee:['Black coffee, no sugar',1,.1,0,0,0,0,2],
 tea:['Tea, no milk or sugar',1,0,.3,0,0,0,3],
 chai:['Chai with milk and sugar',47,1.2,7,1.6,0,6.8,17],
 cappuccino:['Cappuccino, whole milk',40,2.2,3.3,2.1,0,3.2,30],
 protein_shake:['Protein shake, whey and water',36,7.1,.7,.5,0,.5,23],
 energy_drink:['Energy drink',45,0,11,0,0,11,40],
 paratha:['Paratha',326,6.4,45.4,13.2,9.6,4.2,452],
 naan:['Naan',291,9.6,50.4,5.7,2.2,3.6,465],
 idli:['Idli',128,4,26,.5,1.5,.5,300],
 dosa:['Dosa, plain',165,3.9,29,3.7,.9,.5,250],
 poha:['Poha',160,3,27,4.5,1.5,1,250],
 butter_chicken:['Butter chicken',150,11,5,9.5,1,3.5,380],
 chicken_curry:['Chicken curry',126,11.7,5.3,6.5,1.2,2,350],
 chana_masala:['Chana masala, chickpea curry',141,6,18,5,5,3,350],
 rajma:['Rajma, kidney bean curry',119,6,17,3,5,1.5,300],
 fried_egg:['Fried egg',196,13.6,.8,14.8,0,.4,207],
 omelette:['Omelette',154,10.6,.6,11.7,0,.3,155],
 chicken_sandwich:['Chicken sandwich',230,14,24,8.5,1.8,3,480],
 instant_noodles:['Instant noodles, prepared',95,2,13,3.8,.6,.3,390],
 biscuits:['Biscuits, plain',470,6.5,68,19,2,22,400],
 cola:['Cola',42,0,10.6,0,0,10.6,4],
 orange_juice:['Orange juice',45,.7,10.4,.2,.2,8.4,1],
 latte:['Latte, semi-skimmed milk',43,2.8,4.1,1.6,0,4.1,40],
};
// Foods the verified starter list already covers under a USDA record.
const covered=new Set(['egg','apple','banana','avocado','oil']);
const rows=Object.entries({...table,...more}).filter(([key])=>!covered.has(key));
export const TYPICAL_SOURCE='lean-typical';
export const typicalFoods:FoodProduct[]=rows.map(([key,[name,kcal,protein,carbs,fat,fiber,sugar,sodiumMg]])=>({id:`typical:${key}`,name,source:'manual',sourceId:TYPICAL_SOURCE,updatedAt:'2026-12-29T00:00:00.000Z',per100g:{kcal,protein,carbs,fat,fiber,sugar,sodiumMg}}));
export const typicalFruitVeg=new Set(rows.filter(([,row])=>(row[8]??'').split(' ').includes('veg')).map(([key])=>`typical:${key}`));
export const isTypical=(product:Pick<FoodProduct,'sourceId'>)=>product.sourceId===TYPICAL_SOURCE;

export type Serving={label:string;grams:number};
const serve=(...items:[string,number][]):Serving[]=>items.map(([label,grams])=>({label,grams}));
const cup=(grams:number)=>serve(['Half cup',Math.round(grams/2)],['1 cup',grams]),slice=(grams:number)=>serve(['1 slice',grams],['2 slices',grams*2]),spoon=(grams:number)=>serve(['1 tsp',Math.round(grams/3)],['1 tbsp',grams]),palm=serve(['Small',100],['Medium',150],['Large',200]),each=(grams:number)=>serve(['1',grams],['2',grams*2],['3',grams*3]);
const servings:Record<string,Serving[]>={
 'usda:171688':serve(['Small',150],['Medium',180],['Large',220]),'usda:173944':serve(['Small',100],['Medium',120],['Large',135]),'usda:171705':serve(['Half',70],['Whole',140]),'usda:171077':palm,'usda:168462':serve(['Handful',30],['Bowl',60]),'usda:173424':each(50),'usda:169910':serve(['Half',100],['Whole',200]),'usda:171413':spoon(14),'off:3017620422003':spoon(18),
 ...Object.fromEntries((Object.entries({
  oats:serve(['Small bowl',40],['Bowl',60],['Large bowl',80]),milk:cup(240),soy_milk:cup(240),whole_milk:cup(240),latte:serve(['Small',240],['Medium',350],['Large',470]),yogurt:serve(['Pot',150],['Bowl',200]),plain_yogurt:serve(['Pot',150],['Bowl',200]),cottage:cup(210),whey:serve(['1 scoop',30],['2 scoops',60]),pea_protein:serve(['1 scoop',30],['2 scoops',60]),egg_white:each(33),
  chicken:palm,beef:palm,turkey:palm,salmon:palm,chicken_thigh:palm,steak:serve(['Small',120],['Medium',180],['Large',250]),lamb:palm,white_fish:palm,tuna:serve(['Small tin',60],['1 tin',110]),prawns:serve(['Handful',60],['Portion',120]),paneer:serve(['Small',50],['Portion',100]),tofu:serve(['Portion',100],['Half block',175]),tempeh:serve(['Portion',100]),
  lentils:cup(200),chickpeas:cup(165),beans:cup(170),baked_beans:serve(['Half tin',200],['1 tin',400]),dal:cup(200),hummus:serve(['1 tbsp',15],['Portion',50]),rice:serve(['Half cup',80],['1 cup',160],['Large',250]),quinoa:cup(185),pasta:serve(['Half cup',70],['1 cup',140],['Large',250]),noodles:cup(160),couscous:cup(155),biryani:serve(['Small',250],['Plate',400]),
  potato:serve(['Small',120],['Medium',175],['Large',280]),sweet_potato:serve(['Small',100],['Medium',150],['Large',200]),fries:serve(['Small',80],['Medium',115],['Large',155]),bread:slice(40),white_bread:slice(30),wrap:each(60),roti:each(40),croissant:each(60),pancakes:each(40),falafel:each(17),samosa:each(60),pizza:slice(107),burger:serve(['1',200],['2',400]),shawarma:serve(['Half',125],['1',250]),granola:serve(['Small bowl',40],['Bowl',60]),cornflakes:serve(['Bowl',30],['Large bowl',45]),
  berries:cup(145),strawberries:cup(150),grapes:cup(150),watermelon:serve(['Cup',150],['Wedge',285]),pineapple:cup(165),orange:serve(['Small',95],['Medium',130],['Large',185]),dates:each(8),carrots:serve(['1',60],['2',120]),broccoli:cup(155),greens:serve(['Handful',30],['Bowl',80]),tomato:each(120),cucumber:serve(['Half',150],['Whole',300]),peppers:cup(150),mixed_veg:cup(160),tomato_sauce:cup(240),coconut_milk:cup(240),
  peanut_butter:spoon(16),almonds:serve(['Handful',28]),cashews:serve(['Handful',28]),walnuts:serve(['Handful',28]),chia:spoon(12),honey:spoon(21),butter:spoon(14),mayonnaise:spoon(14),ketchup:spoon(17),feta:serve(['Portion',30]),cheddar:serve(['Portion',30]),cheddar_cheese:slice(28),dark_chocolate:serve(['2 squares',20],['Small bar',45]),milk_chocolate:serve(['2 squares',20],['Small bar',45]),crisps:serve(['Small bag',28],['Large bag',50]),ice_cream:each(66),protein_bar:each(60),sugar:serve(['1 tsp',4],['1 tbsp',12]),beer:serve(['1 can',330],['Half pint',284]),wine:serve(['Glass',150]),pear:serve(['Small',150],['Medium',180]),black_coffee:serve(['Small',240],['Large',350]),tea:serve(['Cup',240],['Mug',350]),chai:serve(['Small',100],['Cup',200]),cappuccino:serve(['Small',180],['Medium',300]),protein_shake:serve(['1 scoop, mixed',330],['Half',165]),energy_drink:serve(['Can',250],['Large can',500]),paratha:each(80),naan:serve(['Half',45],['1 naan',90]),idli:each(40),dosa:each(100),poha:cup(180),butter_chicken:cup(240),chicken_curry:cup(240),chana_masala:cup(200),rajma:cup(200),fried_egg:each(46),omelette:serve(['2 eggs',120],['3 eggs',180]),chicken_sandwich:serve(['Half',100],['1 sandwich',200]),instant_noodles:serve(['1 pack, prepared',350]),biscuits:serve(['1',10],['3',30]),cola:serve(['1 can',330],['Bottle',500]),orange_juice:cup(248),
 }) as [string,Serving[]][]).map(([key,value])=>[`typical:${key}`,value])),
};
/** Household portions for a food, falling back to plain gram amounts. */
export const servingsFor=(product:Pick<FoodProduct,'id'>):Serving[]=>servings[product.id]??[50,100,150,200].map(grams=>({label:`${grams} g`,grams}));
