import { describe, expect, it } from 'vitest';
import { proposalSummary } from './Coach';
describe('reviewed coach proposal copy',()=>{
 it('preserves exact quantities and units without exposing internal keys',()=>{
  expect(proposalSummary({type:'water',ml:275})).toContain('275 ml');
  expect(proposalSummary({type:'timer',seconds:75})).toContain('75 seconds');
  expect(proposalSummary({type:'log_food',name:'Rice',grams:123})).toContain('123 g of Rice');
  expect(proposalSummary({type:'log_set',reps:12,weightKg:7.5})).toContain('12 reps at 7.5 kg');
  expect(proposalSummary({type:'log_set',reps:1,durationSeconds:40,weightKg:0})).toContain('40 seconds at 0 kg');
 });
 it('labels equipment and resolves exercise names without leaking identifiers',()=>{
  expect(proposalSummary({type:'switch_equipment',equipmentId:'HOME'})).toContain('At home');
  expect(proposalSummary({type:'swap_exercise',exerciseId:'private-id'},()=> 'Dumbbell row')).toContain('Dumbbell row');
  expect(proposalSummary({type:'swap_exercise',exerciseId:'private-id'})).not.toContain('private-id');
  expect(proposalSummary({type:'stop_timer'})).toBe('Stop the current rest timer.');
 });
});
