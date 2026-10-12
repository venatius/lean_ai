import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateMeals } from './evaluate-meals.mjs';

test('reports measured pre/post median and boundary share without overstating small sample', () => {
  const result = evaluateMeals([
    { id: 'a', actualGrams: 100, estimatedGrams: 120, correctedGrams: 110, weighed: true },
    { id: 'b', actualGrams: 200, estimatedGrams: 300, correctedGrams: 180, weighed: true },
  ]);
  assert.equal(result.before.medianAbsolutePercentageError, 35);
  assert.equal(result.before.shareWithin20Percent, .5);
  assert.equal(result.after.medianAbsolutePercentageError, 10);
  assert.equal(result.acceptance, 'INSUFFICIENT_MEALS');
});
test('requires fifty distinct measured meals for portion target', () => {
  const meals = Array.from({length: 50}, (_, i) => ({ id: String(i), actualGrams: 100, estimatedGrams: 140, correctedGrams: 105, weighed: true }));
  assert.equal(evaluateMeals(meals).acceptance, 'PASS_PORTION_TARGET');
  assert.equal(evaluateMeals(meals.map(meal => ({...meal, correctedGrams: 110}))).acceptance, 'PASS_PORTION_TARGET');
  assert.equal(evaluateMeals(meals.map(meal => ({...meal, correctedGrams: 120}))).acceptance, 'FAIL_PORTION_TARGET');
});
test('rejects duplicate, unweighed, missing and non-finite reference data', () => {
  const meal = { id: 'a', actualGrams: 100, estimatedGrams: 120, correctedGrams: 110, weighed: true };
  for (const input of [[], [meal, meal], [{...meal, weighed: false}], [{...meal, actualGrams: 0}], [{...meal, correctedGrams: NaN}], [{...meal, estimatedGrams: undefined}]]) assert.throws(() => evaluateMeals(input));
});
