import { z } from 'zod';
import {
  EquipmentProfileSchema, ExerciseSchema, FoodEntrySchema, FoodProductSchema, ProfileSchema,
  ReadinessSchema, SettingsSchema, SetLogSchema, WeightEntrySchema, WorkoutPlanSchema, type RecordKind,
} from '@lean/shared';
import { StoredPhotoPayloadSchema } from './photos';

const Base = z.object({ id: z.string().min(1) }).passthrough();
const Dated = Base.extend({ occurredAt: z.string().datetime() });
export const AuxiliaryPayloadSchemas = {
  water: Dated.extend({ ml: z.number().positive().max(5000) }),
  workout: Base.extend({ startedAt: z.string().datetime().optional(), endedAt: z.string().datetime().optional() }),
  cardio: Dated.extend({ minutes: z.number().positive().max(1440) }),
  saved_meal: Base.extend({ name: z.string().min(1), entries: z.array(FoodEntrySchema) }),
  photo: StoredPhotoPayloadSchema,
  correction: Base.extend({ productId: z.string().min(1), factor: z.number().positive() }),
  chat: Dated.extend({ role: z.enum(['user', 'assistant']), text: z.string().max(12000) }),
} as const;
const payloadSchemas: Record<RecordKind, z.ZodTypeAny> = {
  profile: ProfileSchema, equipment: EquipmentProfileSchema, plan: WorkoutPlanSchema,
  set: SetLogSchema, food: FoodEntrySchema, weight: WeightEntrySchema,
  readiness: ReadinessSchema, settings: SettingsSchema, exercise: ExerciseSchema,
  product: FoodProductSchema, ...AuxiliaryPayloadSchemas,
};

export function validatePayload(kind: RecordKind, payload: unknown): unknown {
  return payloadSchemas[kind].parse(payload);
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message :
    error && typeof error === 'object' && 'message' in error ? String(error.message) : String(error);
}
