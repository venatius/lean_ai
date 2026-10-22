import { RecordSchema, type Conflict, type LeanRecord, type RecordKind } from '@lean/shared';

export type ServerRow = {
  id: string; user_id: string; entity_id: string; kind: RecordKind; device_id: string;
  created_at: string; base_id: string | null; payload: unknown; deleted: boolean;
};

export function project(records: LeanRecord[]): { winner?: LeanRecord; conflict?: Conflict } {
  const parents = new Set(records.map(record => record.baseId));
  const leaves = records.filter(record => !parents.has(record.id));
  if (records.length && !leaves.length) throw new Error('Revision graph has no leaf; all original revisions remain available in export.');
  leaves.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  const winner = leaves.at(-1);
  return { winner, conflict: leaves.length > 1 && winner ? {
    entityId: winner.entityId, kind: winner.kind, recordIds: leaves.map(record => record.id), winnerId: winner.id,
  } : undefined };
}

export function toServer(record: LeanRecord): ServerRow {
  return { id: record.id, user_id: record.ownerId, entity_id: record.entityId,
    kind: record.kind, device_id: record.deviceId, created_at: record.createdAt,
    base_id: record.baseId, payload: record.payload, deleted: record.deleted };
}

export function fromServer(row: ServerRow, validate: (kind: RecordKind, payload: unknown) => unknown): LeanRecord {
  // Postgres timestamptz is serialized with offsets and may omit milliseconds.
  if (typeof row.created_at !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(row.created_at)) throw new Error('Invalid revision timestamp.');
  const record = RecordSchema.parse({ id: row.id, ownerId: row.user_id, entityId: row.entity_id,
    kind: row.kind, deviceId: row.device_id, createdAt: new Date(row.created_at).toISOString(),
    baseId: row.base_id, payload: row.payload, deleted: row.deleted, synced: true });
  if (!record.deleted) validate(record.kind, record.payload);
  if (!record.deleted && (record.payload as { id?: string })?.id !== record.entityId) throw new Error('Payload ID does not match remote entity ID.');
  if (record.baseId === record.id) throw new Error('A revision cannot be its own base.');
  return record;
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') return `{${Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`).join(',')}}`;
  return JSON.stringify(value) ?? 'null';
}

/** Equality for stored JSON payloads, independent of Postgres object-key order. */
export function samePayload(a: unknown, b: unknown): boolean {
  return canonical(a) === canonical(b);
}

export function sameRevision(a: LeanRecord, b: LeanRecord): boolean {
  return a.id === b.id && a.ownerId === b.ownerId && a.kind === b.kind && a.entityId === b.entityId &&
    a.deviceId === b.deviceId && a.createdAt === b.createdAt && a.baseId === b.baseId &&
    a.deleted === b.deleted && samePayload(a.payload, b.payload);
}

export function csvCell(value: unknown): string {
  const raw = typeof value === 'string' ? value : JSON.stringify(value) ?? '';
  const safe = /^[\s]*[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}
