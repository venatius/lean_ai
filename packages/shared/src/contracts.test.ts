import { describe,it,expect } from 'vitest';
import { MUSCLES,PATTERNS,AIRequestSchema,SetLogSchema,SettingsSchema,DEFAULT_SETTINGS,ProfileSchema,EquipmentProfileSchema } from './index';
describe('frozen contracts',()=>{
 it('has unique muscle and pattern vocabularies',()=>{expect(MUSCLES).toHaveLength(18);expect(new Set(MUSCLES).size).toBe(18);expect(new Set(PATTERNS).size).toBe(PATTERNS.length);});
 it('forbids paid fallback activation',()=>{expect(SettingsSchema.safeParse(DEFAULT_SETTINGS).success).toBe(true);expect(SettingsSchema.safeParse({...DEFAULT_SETTINGS,paidFallbackEnabled:true}).success).toBe(false);});
 it('rejects unsupported AI task and provider',()=>{expect(AIRequestSchema.safeParse({id:'1',task:'arbitrary',input:{}}).success).toBe(false);expect(AIRequestSchema.safeParse({id:'1',task:'coach_text',input:{},providerOrder:['paid']} ).success).toBe(false);});
 it('rejects missing personal measurements and negative logs',()=>{expect(ProfileSchema.safeParse({name:'Test'}).success).toBe(false);expect(SetLogSchema.safeParse({weightKg:-5}).success).toBe(false);});
 it('validates load bounds on otherwise valid logs',()=>{
  const log={id:'set-1',workoutId:'workout-1',exerciseId:'row',pattern:'horizontal_pull',equipmentId:'HOME',weightKg:12,reps:10,rpe:8,warmup:false,notes:'',occurredAt:'2026-10-11T00:00:00.000Z'};
  expect(SetLogSchema.safeParse(log).success).toBe(true);
  expect(SetLogSchema.safeParse({...log,weightKg:-1}).success).toBe(false);
 });
 it('rejects equipment minimum above maximum',()=>{
  const equipment={id:'HOME',name:'Home',equipment:[],dumbbellMinKg:2.5,dumbbellMaxKg:12,dumbbellStepKg:.5,benchInclines:false};
  expect(EquipmentProfileSchema.safeParse(equipment).success).toBe(true);
  expect(EquipmentProfileSchema.safeParse({...equipment,dumbbellMinKg:13}).success).toBe(false);
 });
 it('preserves timed set duration and rejects invalid durations',()=>{
  const log={id:'hold-1',workoutId:'workout-1',exerciseId:'plank',pattern:'core',equipmentId:'HOME',weightKg:0,reps:1,durationSeconds:45,rpe:8,warmup:false,notes:'',occurredAt:'2026-10-12T00:00:00.000Z'};
  expect(SetLogSchema.parse(log).durationSeconds).toBe(45);
  expect(SetLogSchema.safeParse({...log,durationSeconds:0}).success).toBe(false);
  expect(SetLogSchema.safeParse({...log,durationSeconds:3601}).success).toBe(false);
 });
});
