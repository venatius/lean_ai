import { expect, it } from 'vitest';
import { allowedRecipes, groceryList, ingredients, mealSlots, plannedEntry, plannedNutrients, planMeals, recipes, sumNutrients } from './meals';
import { FoodEntrySchema, type MealPreferences } from '@lean/shared';
const diets:MealPreferences['diet'][]=['any','no_pork','pescatarian','vegetarian','vegan'];
it('keeps every planned day near its calorie and protein targets across people, diets and meal counts',()=>{
 const misses:string[]=[];
 for(const [kcal,protein] of [[1500,110],[2000,130],[2500,135],[3000,150]])for(const diet of diets)for(const mealsPerDay of [3,4,5])for(const seed of ['a','b','c']){
  const total=sumNutrients(planMeals({kcal,protein},mealSlots(mealsPerDay),{diet,mealsPerDay,avoid:[]},seed).map(plannedNutrients));
  if(Math.abs(total.kcal-kcal)/kcal>.08||total.protein<protein*.88)misses.push(`${kcal}/${protein} ${diet} ${mealsPerDay} ${seed}: ${Math.round(total.kcal)} kcal ${Math.round(total.protein)} g`);
 }
 expect(misses).toEqual([]);
});
it('never serves an excluded food or an animal product to a vegan',()=>{
 for(const recipe of allowedRecipes({diet:'vegan',mealsPerDay:4,avoid:[]}))expect(ingredients({recipeId:recipe.id,meal:'Lunch',proteinScale:1,energyScale:1}).map(x=>x.name).join()).not.toMatch(/chicken|beef|turkey|salmon|tuna|prawn|egg|milk, |yogurt|whey|paneer|feta|honey/i);
 const noNuts=allowedRecipes({diet:'any',mealsPerDay:4,avoid:['Nuts']});
 expect(noNuts.some(x=>x.parts.some(([id])=>['almonds','peanut_butter','granola'].includes(id)))).toBe(false);
 expect(allowedRecipes({diet:'any',mealsPerDay:4,avoid:['Prawns']}).some(x=>x.id==='prawn_stir')).toBe(false);
});
it('is repeatable, keeps locked meals and avoids repeating a meal in one day',()=>{
 const prefs:MealPreferences={diet:'any',mealsPerDay:4,avoid:[]},slots=mealSlots(4),one=planMeals({kcal:2400,protein:140},slots,prefs,'day');
 expect(planMeals({kcal:2400,protein:140},slots,prefs,'day')).toEqual(one);
 for(const seed of 'abcdefghijklmnopqrst')expect(planMeals({kcal:2400,protein:140},slots,prefs,seed,{locked:[one[0],null,one[2],one[3]],exclude:one[1].recipeId})[1].recipeId).not.toBe(one[1].recipeId);
 const swapped=planMeals({kcal:2400,protein:140},slots,prefs,'swap',{locked:[one[0],null,one[2],one[3]]});
 expect(swapped[0]).toEqual(one[0]);expect(swapped[3]).toEqual(one[3]);expect(new Set(one.map(x=>x.recipeId)).size).toBe(4);
});
it('returns no plan rather than breaking an exclusion when nothing fits',()=>{
 expect(planMeals({kcal:2000,protein:120},mealSlots(3),{diet:'vegan',mealsPerDay:3,avoid:['soy','oats','beans']},'x')).toEqual([]);
});
it('has internally consistent nutrition and valid diary entries',()=>{
 for(const recipe of recipes){const meal={recipeId:recipe.id,meal:recipe.meals[0],proteinScale:1,energyScale:1},n=plannedNutrients(meal);
  // Atwater check catches typing mistakes in the ingredient table.
  expect(Math.abs(n.protein*4+n.carbs*4+n.fat*9-n.kcal)/n.kcal,recipe.id).toBeLessThan(.17);
  FoodEntrySchema.parse(plannedEntry(meal,new Date().toISOString(),'x'));}
 const day=[{recipeId:'chicken_rice',meal:'Lunch' as const,proteinScale:1,energyScale:1}];
 expect(groceryList([day,day]).find(x=>x.id==='chicken')?.grams).toBe(300);
});
