import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Evaluate measured meals; never synthesize missing measurements. */
export function evaluateMeals(meals) {
  if (!Array.isArray(meals) || meals.length === 0) throw new Error('Supply a non-empty array of measured meals.');
  const ids = new Set();
  for (const meal of meals) {
    if (!meal || typeof meal.id !== 'string' || !meal.id.trim() || ids.has(meal.id)) throw new Error('Meal IDs must be unique non-empty strings.');
    ids.add(meal.id);
    for (const key of ['actualGrams', 'estimatedGrams', 'correctedGrams']) {
      if (typeof meal[key] !== 'number' || !Number.isFinite(meal[key]) || meal[key] <= 0) throw new Error(`${meal.id}: ${key} must be a positive measured number.`);
    }
    if (meal.weighed !== true) throw new Error(`${meal.id}: confirm the reference portion was weighed.`);
  }
  const summarize = (key) => {
    const errors = meals.map(meal => Math.abs(meal[key] - meal.actualGrams) / meal.actualGrams * 100).sort((a, b) => a - b);
    const middle = Math.floor(errors.length / 2);
    return {
      medianAbsolutePercentageError: errors.length % 2 ? errors[middle] : (errors[middle - 1] + errors[middle]) / 2,
      shareWithin20Percent: errors.filter(error => error <= 20 + Number.EPSILON * 100).length / errors.length,
      meanAbsoluteErrorGrams: meals.reduce((sum, meal) => sum + Math.abs(meal[key] - meal.actualGrams), 0) / meals.length,
    };
  };
  const before = summarize('estimatedGrams');
  const after = summarize('correctedGrams');
  return {
    measuredMeals: meals.length,
    metric: 'Portion mass error against kitchen-scale grams; does not certify nutrient or recognition accuracy.',
    before,
    after,
    acceptance: meals.length >= 50 ? (after.medianAbsolutePercentageError <= 10 ? 'PASS_PORTION_TARGET' : 'FAIL_PORTION_TARGET') : 'INSUFFICIENT_MEALS',
    protocol: 'Record estimates before seeing actual weight. Record corrected estimates after exactly one correction pass. Do not substitute actual weight as a model estimate. Keep separate held-out meals for generalization testing.',
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (!process.argv[2]) throw new Error('Usage: node scripts/evaluate-meals.mjs path/to/private-measured-meals.json');
    const result = evaluateMeals(JSON.parse(fs.readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, '')));
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : 'Invalid meal data'}\n`);
    process.exitCode = 1;
  }
}
