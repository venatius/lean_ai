import 'fake-indexeddb/auto';
import { expect, it } from 'vitest';
import { createData } from '@lean/data';
import { workout } from '@lean/workout';
import type { LeanRecord, Profile } from '@lean/shared';
import { emptySnapshot, readKind, readSnapshot } from './model';
import { personalCoachContext, serializeCoachContext } from './personalCoach';

const at = new Date('2026-10-21T12:00:00.000Z');
const profile: Profile = { id: 'profile', name: 'Synthetic Person', age: 30, sex: 'male', heightCm: 175, weightKg: 75, activityFactor: 1.5, goal: 'maintain', targetRateKgPerWeek: 0, daysPerWeek: 3, sessionMinutes: 60, limitations: '', createdAt: at.toISOString() };

it('reopens tracking and chat continuity offline while exporting original edits and tombstones', async () => {
 const databaseName = `lean-assurance-${crypto.randomUUID()}`;
 const data = createData({ databaseName });
 try {
  await data.save('profile', 'profile', profile);
  await data.save('weight', 'weight', { id: 'weight', weightKg: 74, occurredAt: at.toISOString() });
  await data.save('weight', 'weight', { id: 'weight', weightKg: 73.5, occurredAt: at.toISOString() });
  await data.save('readiness', 'check', { id: 'check', sleepHours: 7.5, soreness: 2, energy: 4, occurredAt: at.toISOString() });
  await data.save('workout', 'session', { id: 'session', name: 'Synthetic session', planId: 'plan', startedAt: at.toISOString() });
  await data.save('chat', 'chat', { id: 'chat', role: 'user', text: 'Synthetic saved continuity', occurredAt: at.toISOString() });
  await data.save('water', 'water', { id: 'water', ml: 250, occurredAt: at.toISOString() });
  await data.remove('water', 'water');
 } finally { await data.close(); }
 const reopened = createData({ databaseName });
 try {
  const snapshot = await readSnapshot(reopened);
  expect(snapshot.weights).toEqual([{ id: 'weight', weightKg: 73.5, occurredAt: at.toISOString() }]);
  expect(snapshot.readiness[0]).toMatchObject({ sleepHours: 7.5, energy: 4 });
  expect(snapshot.sessions[0]).toMatchObject({ id: 'session', startedAt: at.toISOString() });
  expect(snapshot.chats[0].text).toBe('Synthetic saved continuity');
  expect(snapshot.water).toEqual([]);
  const exported = JSON.parse(await reopened.exportData('json')) as { records: LeanRecord[]; pendingRecordIds: string[] };
  expect(exported.records).toHaveLength(8);
  expect(exported.pendingRecordIds).toHaveLength(8);
  expect(exported.records.filter(r => r.kind === 'weight').map(r => (r.payload as { weightKg: number }).weightKg).sort()).toEqual([73.5, 74]);
  expect(exported.records.some(r => r.kind === 'water' && r.deleted)).toBe(true);
 } finally { await reopened.close(); }
});

it('selects chronological saved observations, excludes future logs and keeps an honest bounded context', () => {
 const snapshot = structuredClone(emptySnapshot);
 snapshot.weights = Array.from({ length: 20 }, (_, i) => ({ id: `weight-${i}`, weightKg: 70 + i / 10, occurredAt: new Date(at.getTime() - i * 86400000).toISOString() }));
 snapshot.weights.unshift({ id: 'future', weightKg: 249, occurredAt: '2027-01-01T00:00:00.000Z' });
 snapshot.chats = Array.from({ length: 9 }, (_, i) => ({ id: `chat-${i}`, role: 'user' as const, text: `message-${i} Synthetic Person test@example.test password=synthetic https://example.test/private`, occurredAt: new Date(at.getTime() - i * 86400000).toISOString() }));
 const context = personalCoachContext(snapshot, profile, workout.defaultEquipment[0], undefined, workout.exercises, workout.calculateTargets(profile), [], at);
 expect(context.recentWeights).toHaveLength(14);
 expect(context.recentWeights.at(-1)).toContain('70kg');
 expect(context.recentWeights.join(' ')).not.toContain('249kg');
 expect(context.recentChat).toHaveLength(6);
 expect(context.recentChat.at(-1)?.text).toContain('message-0');
 const serialized = serializeCoachContext(context);
 for (const omitted of ['Synthetic Person', 'test@example.test', 'password=synthetic', 'https://example.test/private']) expect(serialized).not.toContain(omitted);
 expect(serialized.length).toBeLessThanOrEqual(5000);
 expect(context.coverage).toContain('absent logs are not zero');
 expect(context.unknowns).toContain('No separate model trained for this account');
 expect(context.currentPlan).toBeNull();
});
it('updates only the list that was saved and keeps the rest', async () => {
  const lists: Record<string, unknown[]> = { water: [{ id: 'w', ml: 250 }], settings: [] }, asked: string[] = [];
  const data = { list: async (kind: string) => { asked.push(kind); return lists[kind] ?? []; } } as never;
  const before = { ...structuredClone(emptySnapshot), foods: [{ id: 'f' }] as never };
  const after = (await readKind(data, 'water'))(before);
  expect(after.water).toEqual(lists.water); expect(after.foods).toBe(before.foods); expect(asked).toEqual(['water']);
  expect((await readKind(data, 'settings'))(before).settings).toEqual(emptySnapshot.settings);
});
