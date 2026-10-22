import type { SupabaseClient } from '@supabase/supabase-js';
import type { LeanRecord } from '@lean/shared';
import type { LeanDB } from './database';
import { fromServer as parseServer, sameRevision, toServer, type ServerRow } from './revisions';
import { blobHash, ChunkPayloadSchema, photoJob, PhotoPayloadSchema } from './photos';
import { errorMessage, validatePayload } from './validation';
const PAGE = 500;
function fromServer(row: ServerRow): LeanRecord { return parseServer(row, validatePayload); }

export function createSyncTransport(db: LeanDB, client: SupabaseClient | null,
  currentOwner: () => string, requestAnotherPass: () => void) {
  async function uploadPending(id: string): Promise<string[]> {
    if (!client) return [];
    const errors: string[] = [];
    const pending = (await db.records.where('ownerId').equals(id).toArray()).filter(r => !r.synced);
    for (const record of pending) {
      if (currentOwner() !== id) throw new Error('Account changed during sync.');
      try {
      if (record.kind === 'photo' && !record.deleted && !ChunkPayloadSchema.safeParse(record.payload).success) {
        const photo = PhotoPayloadSchema.parse(record.payload);
        const attachment = photo.attachment;
        if (attachment?.objectPath) {
          if (attachment.objectPath !== `${id}/${attachment.sha256}`) throw new Error('Photo Storage path does not belong to this account.');
          const local = await db.photoVersions.get([id, record.id]);
          if (!local) throw new Error(`Preserved bytes for photo ${photo.id} are missing; revision remains pending.`);
          // Reuse an existing verified object for metadata-only job updates.
          const previous = (await db.records.where('[ownerId+kind+entityId]').equals([id, 'photo', photo.id]).toArray())
            .some(candidate => candidate.synced && PhotoPayloadSchema.safeParse(candidate.payload).data?.attachment?.sha256 === attachment.sha256);
          if (!previous) {
            const upload = await client.storage.from('lean-photos').upload(attachment.objectPath, local.job.blob,
              { upsert: false, contentType: attachment.type || 'application/octet-stream' });
            if (upload.error) {
              // Only an existing identical object can make a failed immutable upload successful.
              const existing = await client.storage.from('lean-photos').download(attachment.objectPath);
              if (existing.error || !existing.data || existing.data.size !== attachment.size || await blobHash(existing.data) !== attachment.sha256) throw upload.error;
            }
          }
        }
      }
      const result = await client.from('lean_records').insert(toServer(record));
      if (result.error) {
        if (result.error.code !== '23505') throw result.error;
        const existing = await client.from('lean_records').select('*').eq('id', record.id).single();
        if (existing.error || !existing.data || !sameRevision(record, fromServer(existing.data as ServerRow))) {
          throw new Error(`Revision ID collision for ${record.id}.`);
        }
      }
      await db.records.update(record.id, { synced: true });
      } catch (error) { errors.push(errorMessage(error)); }
    }
    return errors;
  }

  async function downloadPhotos(id: string): Promise<void> {
    if (!client) return;
    const errors: string[] = [];
    const records = (await db.records.where('ownerId').equals(id).toArray()).filter(record => record.kind === 'photo' && !record.deleted);
    for (const record of records) {
      try {
      if (ChunkPayloadSchema.safeParse(record.payload).success) continue;
      const photo = PhotoPayloadSchema.parse(record.payload);
      const attachment = photo.attachment;
      if (!attachment?.objectPath || await db.photoVersions.get([id, record.id])) continue;
      if (currentOwner() !== id || attachment.objectPath !== `${id}/${attachment.sha256}`) throw new Error('Photo Storage path does not belong to this account.');
      const preserved = await db.photoVersions.where('ownerId').equals(id).toArray();
      let reusable: Blob | undefined;
      for (const candidate of preserved) {
        if (candidate.job.blob.size === attachment.size && await blobHash(candidate.job.blob) === attachment.sha256) {
          reusable = candidate.job.blob; break;
        }
      }
      if (reusable) {
        await db.photoVersions.add({ ownerId: id, revisionId: record.id, job: photoJob(photo, reusable) });
        continue;
      }
      const downloaded = await client.storage.from('lean-photos').download(attachment.objectPath);
      if (downloaded.error) throw downloaded.error;
      if (!downloaded.data || downloaded.data.size !== attachment.size || await blobHash(downloaded.data) !== attachment.sha256) {
        throw new Error(`Photo ${photo.id} attachment integrity check failed; existing bytes preserved.`);
      }
      await db.photoVersions.add({ ownerId: id, revisionId: record.id, job: photoJob(photo, downloaded.data) });
      } catch (error) { errors.push(errorMessage(error)); }
    }
    if (errors.length) throw new Error(`${errors.length} photo attachments incomplete: ${errors[0]}`);
  }

  async function downloadAll(id: string): Promise<void> {
    if (!client) return;
    // Full ID-ordered scans avoid fragile client timestamps and server arrival cursors.
    // Repeat when new rows were found; a concurrent insert before the cursor is then seen.
    for (let pass = 0; pass < 4; pass++) {
      let cursor = '';
      let newCount = 0;
      let invalidCount = 0;
      for (;;) {
        if (currentOwner() !== id) throw new Error('Account changed during sync.');
        let query = client.from('lean_records').select('*').eq('user_id', id).order('id', { ascending: true }).limit(PAGE);
        if (cursor) query = query.gt('id', cursor);
        const result = await query;
        if (result.error) throw result.error;
        const rows = result.data ?? [];
        for (const raw of rows) {
          if (raw.user_id !== id) throw new Error('Server returned a record for another account.');
          let record: LeanRecord;
          try { record = fromServer(raw as ServerRow); }
          catch (error) {
            await db.quarantine.put({ ownerId: id, id: String(raw.id), row: raw as ServerRow, reason: errorMessage(error) });
            invalidCount++;
            continue;
          }
          if (record.ownerId !== id) throw new Error('Server returned a record for another account.');
          const existing = await db.records.get(record.id);
          if (existing) {
            if (!sameRevision(existing, record)) {
              await db.quarantine.put({ ownerId: id, id: record.id, row: raw as ServerRow, reason: 'Revision differs from preserved local copy.' });
              invalidCount++;
              continue;
            }
            if (!existing.synced) await db.records.update(record.id, { synced: true });
          } else { await db.records.add(record); newCount++; }
        }
        if (rows.length < PAGE) break;
        cursor = rows.at(-1)!.id;
      }
      if (invalidCount) throw new Error(`${invalidCount} invalid or colliding remote revisions preserved in quarantine; valid revisions were merged.`);
      if (!newCount) return;
    }
    // More pages may have arrived during every pass; schedule another complete scan.
    requestAnotherPass();
  }


  return { uploadPending, downloadPhotos, downloadAll };
}
