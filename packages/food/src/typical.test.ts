import { expect, it } from 'vitest';
import { FoodProductSchema } from '@lean/shared';
import { food, lookup, servingsFor, splitQuantity, typedGrams, typicalFoods } from './index';
it('keeps every typical food valid, unique and in line with its own macros',()=>{
 expect(new Set(typicalFoods.map(x=>x.id)).size).toBe(typicalFoods.length);
 for(const p of typicalFoods){
  FoodProductSchema.parse(p);const n=p.per100g,energy=n.protein*4+(n.carbs-n.fiber)*4+n.fiber*2+n.fat*9;
  // Alcohol carries energy that the macros do not show.
  if(!['typical:beer','typical:wine'].includes(p.id))expect(Math.abs(energy-n.kcal),`${p.name}: ${energy.toFixed(0)} vs ${n.kcal}`).toBeLessThanOrEqual(Math.max(12,n.kcal*.13));
  expect(n.protein+n.carbs+n.fat,p.name).toBeLessThanOrEqual(101);expect(n.sugar,p.name).toBeLessThanOrEqual(n.carbs+.3);
 }
});
it('does not duplicate foods that have a verified record',()=>{
 const verified=food.starterFoods.map(x=>x.name.split(',')[0].toLowerCase().replace(/s$/,''));
 for(const p of typicalFoods)expect(verified).not.toContain(p.name.split(',')[0].toLowerCase().replace(/s$/,''));
});
it('gives every food specific, usable servings',()=>{
 for(const p of [...food.starterFoods,...typicalFoods]){const s=servingsFor(p);expect(s[0].label,p.name).not.toBe('50 g');expect(s.every(x=>x.grams>0&&x.grams<=500),p.name).toBe(true)}
 expect(servingsFor({id:'custom'}).map(x=>x.grams)).toEqual([50,100,150,200]);
});
it('puts the plain food first',()=>expect(food.search('egg',typicalFoods)[0].id).toBe('usda:173424'));
it('finds everyday foods offline and counts fruit',()=>{
 for(const [q,id] of [['rice','typical:rice'],['roti','typical:roti'],['chicken shaw','typical:shawarma']])expect(food.search(q,typicalFoods).some(x=>x.id===id),q).toBe(true);
 expect(food.portion(typicalFoods.find(x=>x.id==='typical:orange')!,160,'Snack').fruitVegServings).toBe(2);
});
it('finds foods by plural, everyday name and small typos',()=>{
 for(const [query,name] of [['eggs',/^Egg/],['coffee',/coffee/],['chai',/^Chai/],['coke',/^Cola/],['paratha',/^Paratha/],['protein shake',/^Protein shake/],['chiken',/^Chicken/],['bananna',/^Banana/],['tomatoes',/^Tomato/],['chapati',/^Roti/]] as [string,RegExp][])expect(food.search(query,typicalFoods)[0]?.name,query).toMatch(name);
 expect(food.search('zzzz',typicalFoods)).toEqual([]);
});
it('reads a quantity in front of a food and labels guesses as guesses',()=>{
 expect(food.search('2 eggs',typicalFoods)[0].id).toBe('usda:173424');expect(food.search('150 g rice',typicalFoods)[0].id).toBe('typical:rice');
 for(const [query,name] of [['beer','Beer'],['pear','Pear'],['sugar','Sugar, white']])expect(food.search(query,typicalFoods)[0].name).toBe(name);
 expect(lookup('eggs',typicalFoods).guess).toBe(false);expect(lookup('chiken',typicalFoods).guess).toBe(true);
 expect(splitQuantity('two slices of bread')).toEqual({name:'bread',count:2,unit:'slice'});
});
it('turns a typed amount into grams',()=>{
 const grams=(text:string)=>{const q=splitQuantity(text),p=lookup(text,typicalFoods).products[0];return p&&typedGrams(p,q)};
 for(const [text,g] of [['4 eggs',200],['200g chicken',200],['chicken 200g',200],['500 ml milk',500],['1 tbsp peanut butter',16],['two slices of bread',60],['2 bananas',240],['1 cup rice',160],['0.5 kg potato',500]] as [string,number][])expect(grams(text),text).toBe(g);
 expect(grams('eggs')).toBeUndefined();
});
it('never multiplies a handful or a cup by a count of pieces',()=>{
 const grams=(text:string)=>{const p=lookup(text,typicalFoods).products[0];return p&&typedGrams(p,splitQuantity(text))};
 for(const [text,g] of [['10 almonds',12],['5 strawberries',60],['1 cup oats',80],['10 fries',50],['3 dates',24],['2 kiwis',140],['6 sushi',168],['2 sausages',100]] as [string,number][])expect(grams(text),text).toBe(g);
 for(const p of [...food.starterFoods,...typicalFoods]){const g=typedGrams(p,{name:'',count:10});expect(g===undefined||g*p.per100g.kcal/100<=5500,`${p.name}: ${g}`).toBe(true)}
});
it('offers the everyday food first for plain words',()=>{
 for(const [query,name] of [['milk',/milk/i],['500 ml milk',/milk/i],['chicken',/^Chicken breast/],['cheese',/^Cheddar/],['peas',/^Green peas/],['nuts',/^Mixed nuts/],['onion',/^Onion/]] as [string,RegExp][])expect(lookup(query,typicalFoods).products[0].name,query).toMatch(name);
 expect(lookup('milk',typicalFoods).products[0].name).not.toMatch(/chocolate/i);
});
