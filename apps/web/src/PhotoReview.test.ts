import { describe, expect, it } from 'vitest';
import { food } from '@lean/food';
import { photoReviewTotals } from './PhotoReview';

describe('reviewed photo nutrition',()=>{
 it('grounds live totals in the selected database food and reviewed grams',()=>{
  const products=food.starterFoods.slice(0,2),a=products[0],b=products[1];
  const first=photoReviewTotals([{productId:a.id,grams:'120',weighed:true}],products);
  expect(first.kcal).toBeCloseTo(a.per100g.kcal*1.2);
  expect(first.protein).toBeCloseTo(a.per100g.protein*1.2);
  const changed=photoReviewTotals([{productId:b.id,grams:'120',weighed:false}],products);
  expect(changed.kcal).toBeCloseTo(b.per100g.kcal*1.2);
 });
 it('does not invent nutrition for unmatched or incomplete portions',()=>{
  const p=food.starterFoods[0];
  expect(photoReviewTotals([{productId:'unmatched',grams:'100',weighed:false},{productId:p.id,grams:'',weighed:false}],food.starterFoods)).toEqual({kcal:0,protein:0,carbs:0,fat:0});
 });
});
