import { expect, it } from 'vitest';
import { ProfileSchema, type Profile, type SetLog } from '@lean/shared';
import { workout, exercises } from './index';

it('replays 52 simulated weeks for ten varied profiles without losing history or violating equipment/session limits', () => {
 const began = performance.now(); let plans = 0, prescriptions = 0;
 for (let user = 0; user < 10; user++) {
  const profile: Profile = ProfileSchema.parse({ id: `simulation-${user}`, name: `Synthetic ${user}`, age: 20 + user * 5,
   sex: user % 2 ? 'female' : 'male', heightCm: 150 + user * 5, weightKg: 45 + user * 11,
   activityFactor: 1.2 + user % 4 * .2, goal: ['cut', 'maintain', 'bulk', 'recomp'][user % 4],
   targetRateKgPerWeek: .25, daysPerWeek: 1 + user % 6, sessionMinutes: 15 + user * 10,
   limitations: user % 3 === 0 ? 'exclude:pattern:squat' : '', createdAt: '2025-01-01T00:00:00.000Z' });
  const history: SetLog[] = [];
  for (let week = 1; week <= 52; week++) {
   const equipment = structuredClone(workout.defaultEquipment[week < 27 ? 0 : 1]);
   if (equipment.id === 'HOME') equipment.dumbbellMaxKg = 5 + user * .5;
   const before = structuredClone(history);
   const plan = workout.generatePlan(profile, equipment, { week, dayIndex: (week - 1) % profile.daysPerWeek, history,
    readiness: { id: 'check', sleepHours: week % 9 ? 8 : 4, soreness: week % 9 ? 2 : 5,
     energy: week % 9 ? 4 : 1, occurredAt: new Date(Date.UTC(2025, 0, week * 7)).toISOString() } });
   expect(history).toEqual(before);
   expect(new Set(plan.exercises.map(item => item.id)).size).toBe(plan.exercises.length);
   if (week % 7 === 0) expect(plan.warnings.some(w => w.startsWith('Deload:'))).toBe(true);
   let estimatedSeconds = 300 + plan.exercises.length * 60;
   for (const item of plan.exercises) {
    const exercise = exercises.find(row => row.id === item.exerciseId)!;
    expect(exercise).toBeDefined(); expect(workout.isFeasible(exercise, equipment)).toBe(true);
    expect(exercise.equipment.every(tag => equipment.equipment.includes(tag))).toBe(true);
    if (exercise.equipment.includes('incline_bench')) expect(equipment.benchInclines).toBe(true);
    if (exercise.loadType === 'per_dumbbell') expect(equipment.equipment).toContain('dumbbell');
    if (profile.limitations) expect(exercise.pattern).not.toBe('squat');
    if (equipment.id === 'HOME' && exercise.loadType === 'per_dumbbell') expect(item.weightKg).toBeLessThanOrEqual(equipment.dumbbellMaxKg);
    expect(item.sets).toBeGreaterThan(0); expect(item.weightKg).toBeGreaterThanOrEqual(0);
    estimatedSeconds += item.sets * (item.restSeconds + 45); prescriptions++;
    history.push({ id: `${user}-${week}-${item.id}`, workoutId: `u${user}-week${week}`, exerciseId: exercise.id,
     pattern: exercise.pattern, equipmentId: equipment.id, weightKg: item.weightKg, reps: item.reps,
     ...(item.durationSeconds ? { durationSeconds: item.durationSeconds } : {}), rpe: 8, warmup: false,
     notes: item.notes, occurredAt: new Date(Date.UTC(2025, 0, week * 7)).toISOString() });
   }
   expect(estimatedSeconds).toBeLessThanOrEqual(profile.sessionMinutes * 60 + .001); plans++;
   expect(history.every(log => log.id.startsWith(`${user}-`))).toBe(true);
  }
 }
 console.log(JSON.stringify({ scope: 'Synthetic safety-invariant replay; not measured training outcomes', users: 10, weeks: 52, plans, prescriptions, durationMs: Math.round(performance.now() - began) }));
}, 30_000);
