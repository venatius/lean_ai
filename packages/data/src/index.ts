import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
export {samePayload} from './revisions';
import { BetaAccessSchema, FoodProductSchema, RecordSchema, type Conflict, type BetaDataAPI, type FoodProduct,
  type LeanRecord, type PhotoJob, type RecordKind, type SyncStatus } from '@lean/shared';
import { csvCell, project } from './revisions';
import { createSyncTransport } from './sync';
import { blobBase64, blobHash, ChunkPayloadSchema, decodePhoto, photoJob, PhotoPayloadSchema } from './photos';
import { LeanDB } from './database';
import Dexie from 'dexie';
import { errorMessage, validatePayload } from './validation';
import { authCode, googleAuthorizeUrl } from './auth';
export { AuxiliaryPayloadSchemas } from './validation';
const GUEST = 'guest';
export function createData(options: { url?: string; publishableKey?: string; databaseName?: string; authRedirectTo?: string } = {}): BetaDataAPI {
  const db = new LeanDB(options.databaseName ?? 'lean-data-v1');
  const client: SupabaseClient | null = options.url && options.publishableKey
    ? createClient(options.url, options.publishableKey, { auth: { autoRefreshToken: true, persistSession: true, flowType: 'pkce',
      // The explicit callback handler validates the exact route before redeeming PKCE.
      detectSessionInUrl: false,
      storageKey: `lean-auth:${options.databaseName ?? 'lean-data-v1'}` } })
    : null;
  const listeners = new Set<() => void>();
  let owner = GUEST;
  let deviceId = '';
  let user: { id: string; email?: string } | null = null;
  let status: SyncStatus = { state: client ? 'signed_out' : 'local', pending: 0, message: client ? 'Sign in to sync.' : 'Local-only mode.' };
  let channel: RealtimeChannel | null = null;
  let channelGeneration = 0;
  let syncInFlight: { ownerId: string; promise: Promise<SyncStatus> } | null = null;
  let authTransition: Promise<void> = Promise.resolve();
  let authGeneration = 0;
  let syncTimer: ReturnType<typeof setTimeout> | undefined;
  let closed = false;
  let cloudVerified = false;
  let syncAgain = false;
  let retryMs = 1000;
  let authSubscription: { unsubscribe(): void } | undefined;

  const emit = () => { for (const listener of listeners) { try { listener(); } catch { /* A view listener must not turn a durable write into a reported failure. */ } } };
  const updateStatus = (patch: Partial<SyncStatus>) => { status = { ...status, ...patch }; emit(); };
  const countPending = async () => (await db.records.where('ownerId').equals(owner).toArray()).filter(r => !r.synced).length;

  function scheduleSync(delay = 50): void {
    if (closed || !client || owner === GUEST || !cloudVerified) return;
    if (syncInFlight?.ownerId === owner) { syncAgain = true; return; }
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => { void sync().catch(() => undefined); }, delay);
    // Node tests must not stay alive solely for a retry timer.
    (syncTimer as unknown as { unref?: () => void }).unref?.();
  }

  async function setOwner(next: string, email?: string, authenticated = false): Promise<void> {
    if (owner === next && (!!user) === authenticated && (!authenticated || channel || !client)) return;
    const generation = ++channelGeneration;
    if (channel && client) { await client.removeChannel(channel); channel = null; }
    clearTimeout(syncTimer);
    syncAgain = false;
    owner = next;
    cloudVerified = authenticated;
    user = authenticated ? { id: next, ...(email ? { email } : {}) } : null;
    if (authenticated) {
      await db.meta.put({ key: 'lastVerifiedOwner', value: next });
      const first = await db.meta.get('firstOwner');
      if (!first) await db.meta.put({ key: 'firstOwner', value: next });
      if (client) {
        channel = client.channel(`lean-records-${next}`)
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'lean_records', filter: `user_id=eq.${next}` }, () => {
            if (!closed && generation === channelGeneration && owner === next && cloudVerified) scheduleSync();
          }).subscribe(state => {
            // Removed channels may deliver delayed events, including after A -> B -> A.
            if (closed || generation !== channelGeneration || owner !== next || !cloudVerified) return;
            if (state === 'SUBSCRIBED') scheduleSync();
            if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT') {
              updateStatus({ state: 'offline', message: 'Realtime disconnected; periodic sync will retry.' });
              scheduleSync(1000);
            }
          });
      }
      updateStatus({ state: 'offline', pending: await countPending(), message: 'Account available locally; checking sync.' });
      scheduleSync();
    } else {
      updateStatus({ state: client ? 'signed_out' : 'local', pending: await countPending(),
        message: client ? 'Signed out. Guest data is available locally.' : 'Local-only mode.' });
    }
  }

  async function migrateGuest(account: string): Promise<void> {
    await db.transaction('rw', [db.records, db.photos, db.products, db.photoVersions, db.meta], async () => {
      if (await db.meta.get('guestMergeCompleted')) return;
      const originals = await db.records.where('ownerId').equals(GUEST).toArray();
      const sorted = [...originals].sort((a, b) => a.id.localeCompare(b.id));
      const newIds = sorted.map(() => crypto.randomUUID()).sort();
      // Preserve the UUID tie-break ordering when guest timestamps are identical.
      const mapping = new Map(sorted.map((record, index) => [record.id, newIds[index]]));
      for (const record of originals) {
        const photo = record.kind === 'photo' && !record.deleted ? PhotoPayloadSchema.safeParse(record.payload) : null;
        const payload = photo?.success && photo.data.attachment ? {
          ...photo.data, attachment: { ...photo.data.attachment,
            chunks: photo.data.attachment.chunks?.map(chunk => mapping.get(chunk) ?? chunk),
            objectPath: photo.data.attachment.sha256 ? `${account}/${photo.data.attachment.sha256}` : undefined },
        } : record.payload;
        await db.records.add({ ...record, id: mapping.get(record.id)!, ownerId: account,
          baseId: record.baseId ? mapping.get(record.baseId) ?? null : null, payload, synced: false });
      }
      for (const photo of await db.photos.where('ownerId').equals(GUEST).toArray()) {
        await db.photos.put({ ...photo, ownerId: account });
      }
      for (const product of await db.products.where('ownerId').equals(GUEST).toArray()) {
        await db.products.put({ ...product, ownerId: account });
      }
      for (const version of await db.photoVersions.where('ownerId').equals(GUEST).toArray()) {
        await db.photoVersions.put({ ...version, ownerId: account, revisionId: mapping.get(version.revisionId) ?? version.revisionId });
      }
      await db.meta.put({ key: 'guestMergeCompleted', value: account });
    });
  }

  const ready = (async () => {
    try {
      const device = await db.meta.get('deviceId');
      deviceId = device?.value ?? crypto.randomUUID();
      if (!device) await db.meta.put({ key: 'deviceId', value: deviceId });
      if (!client) { updateStatus({ pending: await countPending() }); return; }
      const session = await client.auth.getSession().catch(() => null);
      if (!session || session.error) {
        updateStatus({ state: 'signed_out', pending: await countPending(), message: 'Session validation unavailable. Choose the previously verified offline account to view its local data.' });
        return;
      }
      const sessionUser = session.data.session?.user;
      if (!sessionUser) { updateStatus({ pending: await countPending() }); return; }
      const verified = await client.auth.getUser().catch(() => null);
      if (verified && !verified.error && verified.data.user?.id === sessionUser.id) {
        await setOwner(sessionUser.id, sessionUser.email, true);
      } else updateStatus({ state: 'signed_out', message: 'Session validation unavailable. Choose the previously verified offline account to view its local data.' });
    } catch (error) {
      updateStatus({ state: 'error', message: `Local database or auth initialization failed: ${errorMessage(error)}` });
      throw error;
    }
  })();
  void ready.catch(() => undefined);

  if (client) authSubscription = client.auth.onAuthStateChange((event, session) => {
    if (closed) return;
    if (event === 'INITIAL_SESSION') return;
    authGeneration++;
    authTransition = authTransition.then(async () => {
      await ready;
      if (closed) return;
      if (event === 'SIGNED_OUT' || !session?.user) { await setOwner(GUEST); return; }
      if (event === 'SIGNED_IN' || event === 'USER_UPDATED' || event === 'TOKEN_REFRESHED') {
        if (owner !== session.user.id) await setOwner(GUEST);
        const verified = await client.auth.getUser();
        if (verified.error || verified.data.user?.id !== session.user.id) {
          await setOwner(GUEST);
          updateStatus({ state: 'error', message: 'Authentication could not be verified. Data remains local.' });
          return;
        }
        await setOwner(session.user.id, session.user.email, true);
      }
    }).catch(() => updateStatus({ state: 'error', message: 'Authentication transition failed. Data remains local.' }));
  }).data.subscription;

  async function current(): Promise<string> { if (closed) throw new Error('Data service is closed.'); await ready; await authTransition; return owner; }

  /** One kind straight from the index, so a long history never slows down the other lists. */
  const ofKind = (id: string, kind: RecordKind): Promise<LeanRecord[]> =>
    db.records.where('[ownerId+kind+entityId]').between([id, kind, Dexie.minKey], [id, kind, Dexie.maxKey]).toArray();

  async function revisions(kind?: RecordKind): Promise<LeanRecord[]> {
    try {
      const id = await current();
      return await (kind ? ofKind(id, kind) : db.records.where('ownerId').equals(id).toArray());
    } catch (error) {
      updateStatus({ state: 'error', message: `Local read failed: ${errorMessage(error)}` });
      throw error;
    }
  }

  async function appendRevision(id: string, kind: RecordKind, entityId: string, payload: unknown, deleted = false): Promise<LeanRecord> {
    if (!entityId.trim()) throw new Error('Entity ID is required.');
    const validated = deleted ? null : validatePayload(kind, payload);
    if (!deleted && (validated as { id?: string }).id !== entityId) throw new Error('Payload ID must match entity ID.');
    const encoded = JSON.stringify(validated);
    if (encoded === undefined || new TextEncoder().encode(encoded).length > 800000) throw new Error('Payload must be JSON and fit the server record limit.');
    const history = await db.records.where('[ownerId+kind+entityId]').equals([id, kind, entityId]).toArray();
    const record = RecordSchema.parse({ id: crypto.randomUUID(), entityId, kind, ownerId: id,
      deviceId, createdAt: new Date().toISOString(), baseId: project(history).winner?.id ?? null,
      payload: JSON.parse(encoded), deleted, synced: false });
    await db.records.add(record);
    return record;
  }

  /** `added` revisions were just written, so the pending total moves by that much without recounting the history. */
  async function saved(id: string, added?: number): Promise<void> {
    if (owner !== id) return;
    updateStatus({ state: id === GUEST ? (client ? 'signed_out' : 'local') : 'offline', pending: added === undefined ? await countPending() : status.pending + added,
      message: id === GUEST ? 'Saved locally as guest.' : 'Saved locally; pending sync.' });
    scheduleSync();
  }

  async function saveRevision(kind: RecordKind, entityId: string, payload: unknown, deleted: boolean, expectedScope?:string): Promise<void> {
    try {
      const id = await current();
      if(expectedScope!==undefined&&expectedScope!==id)throw new Error('Account changed before saving.');
      await db.transaction('rw', db.records, async () => {
        await appendRevision(id, kind, entityId, payload, deleted);
      });
      await saved(id, 1);
    } catch (error) {
      updateStatus({ state: 'error', message: `Local save failed: ${errorMessage(error)}` });
      throw error;
    }
  }

  const { uploadPending, downloadPhotos, downloadAll } = createSyncTransport(db, client, () => owner, () => { syncAgain = true; });

  async function sync(): Promise<SyncStatus> {
    const id = await current();
    if (syncInFlight?.ownerId === id) return syncInFlight.promise;
    const promise = (async () => {
      if (!client || id === GUEST) {
        updateStatus({ state: client ? 'signed_out' : 'local', pending: await countPending(),
          message: client ? 'Sign in to sync; guest data stays local.' : 'Local-only mode.' });
        return status;
      }
      updateStatus({ state: 'syncing', pending: await countPending(), message: 'Syncing revisions.' });
      try {
        const verified = await client.auth.getUser();
        if (verified.error || verified.data.user?.id !== id) throw new Error('Account verification unavailable. Data remains local.');
        if (owner !== id) throw new Error('Account changed during sync.');
        if (!cloudVerified) await setOwner(id, verified.data.user.email, true);
        const errors = await uploadPending(id);
        try { await downloadAll(id); } catch (error) { errors.push(errorMessage(error)); }
        try { await downloadPhotos(id); } catch (error) { errors.push(errorMessage(error)); }
        if (errors.length) throw new Error(`${errors.length} sync operations remain incomplete: ${errors[0]}`);
        if (owner !== id) throw new Error('Account changed during sync.');
        const pending = await countPending();
        updateStatus({ state: pending || syncAgain ? 'offline' : 'synced', pending,
          message: pending || syncAgain ? 'Revisions preserved; completing another sync pass.' : 'All revisions synchronized.' });
        retryMs = 1000;
        if (pending) syncAgain = true;
      } catch (error) {
        if (owner === id) updateStatus({ state: 'error', pending: await countPending(), message: `Sync failed: ${errorMessage(error)}` });
      }
      return status;
    })().finally(() => {
      if (syncInFlight?.promise !== promise) return;
      syncInFlight = null;
      if (owner !== id || closed) return;
      if (status.state === 'error') { retryMs = Math.min(retryMs * 2, 60000); scheduleSync(retryMs); }
      else if (syncAgain) { syncAgain = false; scheduleSync(); }
    });
    syncInFlight = { ownerId: id, promise };
    return promise;
  }

  function conflictsFor(records: LeanRecord[]): Conflict[] {
    const groups = new Map<string, LeanRecord[]>();
    for (const record of records) {
      const key = JSON.stringify([record.kind, record.entityId]);
      groups.set(key, [...(groups.get(key) ?? []), record]);
    }
    return [...groups.values()].map(group => project(group).conflict).filter((value): value is Conflict => !!value);
  }

  async function conflicts(): Promise<Conflict[]> { return conflictsFor(await revisions()); }

  function projected(records: LeanRecord[]): LeanRecord[] {
    const groups = new Map<string, LeanRecord[]>();
    for (const record of records) { const group = groups.get(record.entityId); if (group) group.push(record); else groups.set(record.entityId, [record]); }
    return [...groups.values()].map(group => project(group).winner).filter((record): record is LeanRecord => !!record && !record.deleted);
  }

  async function photosFor(id: string, records: LeanRecord[], onWarning:(message:string)=>void=()=>{}): Promise<PhotoJob[]> {
    const cached = await db.photos.where('ownerId').equals(id).toArray();
    const allPhotoRecords = records.filter(record => record.kind === 'photo');
    const metadata = projected(allPhotoRecords).filter(record => !ChunkPayloadSchema.safeParse(record.payload).success);
    const jobs: PhotoJob[] = [];
    for (const record of metadata) {
      try {
      const payload = PhotoPayloadSchema.parse(record.payload);
      if (payload.attachment) {
        const local = await db.photoVersions.get([id, record.id]);
        if (local) { jobs.push(photoJob(payload, local.job.blob)); continue; }
        if (!payload.attachment.chunks) throw new Error(`Photo ${payload.id} attachment has not downloaded; sync again when online.`);
        const chunks = payload.attachment.chunks.map(chunkId => {
          const chunkRecord = allPhotoRecords.find(candidate => candidate.id === chunkId);
          if (!chunkRecord) throw new Error(`Photo ${payload.id} has pending attachment chunks; sync again.`);
          return ChunkPayloadSchema.parse(chunkRecord.payload).base64;
        });
        jobs.push(decodePhoto(payload, chunks));
      } else {
        const local = cached.find(photo => photo.id === payload.id);
        if (local) jobs.push({ ...local.job, ...payload });
        else throw new Error(`Photo ${payload.id} metadata is available but its legacy bytes are not on this device.`);
      }
      } catch(error) { onWarning(errorMessage(error)); }
    }
    // Upgrade compatibility: legacy local-only photos may have no revision yet.
    for (const photo of cached) if (!allPhotoRecords.some(record => record.entityId === photo.id)) jobs.push(photo.job);
    return jobs;
  }

  async function serializedPhoto(job: PhotoJob): Promise<unknown> {
    return { ...job, blob: { type: job.blob.type, size: job.blob.size, base64: await blobBase64(job.blob) } };
  }

  async function exportData(format: 'json' | 'csv'): Promise<string> {
    const id = await current();
    const records = await db.records.where('ownerId').equals(id).toArray();
    const photoVersions = await db.photoVersions.where('ownerId').equals(id).toArray();
    const products = await db.products.where('ownerId').equals(id).toArray();
    const quarantined = await db.quarantine.where('ownerId').equals(id).toArray();
    // Even incomplete attachments remain fully represented by the raw revisions.
    let photos: PhotoJob[] = [];
    const photoWarnings:string[]=[];
    try { photos = await photosFor(id, records,message=>photoWarnings.push(message)); } catch (error) { photoWarnings.push(errorMessage(error)); }
    const photoWarning=photoWarnings.length?photoWarnings.join(' '):undefined;
    const serializedPhotos = await Promise.all(photos.map(serializedPhoto));
    const serializedVersions = await Promise.all(photoVersions.map(async version => ({
      revisionId: version.revisionId, job: await serializedPhoto(version.job),
    })));
    const productRecords = projected(records.filter(record => record.kind === 'product')).map(record => record.payload);
    const exportedConflicts = conflictsFor(records);
    if (owner !== id || closed) throw new Error('Account changed during export. Start a new export for the current account.');
    if (format === 'json') return JSON.stringify({ version: 1, ownerId: id, exportedAt: new Date().toISOString(),
      records, conflicts: exportedConflicts, photos: serializedPhotos, photoVersions: serializedVersions,
      photoWarning, products: productRecords, legacyProducts: products.map(p => p.product),
      pendingRecordIds: records.filter(r => !r.synced).map(r => r.id), quarantined }, null, 2);
    const header = ['section','ownerId','kind','entityId','revisionId','baseId','createdAt','deleted','synced','payload'];
    const lines = [header.map(csvCell).join(',')];
    for (const record of records) lines.push(['revision',id,record.kind,record.entityId,record.id,record.baseId,record.createdAt,record.deleted,record.synced,record.payload].map(csvCell).join(','));
    for (const conflict of exportedConflicts) lines.push(['conflict',id,conflict.kind,conflict.entityId,conflict.winnerId,'','','','',conflict].map(csvCell).join(','));
    for (const photo of serializedPhotos) lines.push(['photo',id,'photo','','','','','','',photo].map(csvCell).join(','));
    for (const version of serializedVersions) lines.push(['photo_version',id,'photo','',version.revisionId,'','','','',version.job].map(csvCell).join(','));
    if (photoWarning) lines.push(['warning',id,'photo','','','','','','',photoWarning].map(csvCell).join(','));
    for (const product of productRecords) {
      const parsed = FoodProductSchema.parse(product);
      lines.push(['product',id,'product',parsed.id,'','','','','',parsed].map(csvCell).join(','));
    }
    for (const product of products) lines.push(['legacy_product',id,'product',product.id,'','','','','',product.product].map(csvCell).join(','));
    for (const item of quarantined) lines.push(['quarantine',id,'','',item.id,'','','','',item].map(csvCell).join(','));
    return lines.join('\r\n');
  }

  const onResume = () => scheduleSync();
  const pollTimer = typeof window !== 'undefined' && client ? setInterval(onResume, 30000) : undefined;
  if (typeof window !== 'undefined' && client) {
    window.addEventListener('online', onResume);
    window.addEventListener('focus', onResume);
  }

  return {
    async list<T>(kind: RecordKind): Promise<T[]> {
      return projected(await revisions(kind)).filter(record => kind !== 'photo' || !ChunkPayloadSchema.safeParse(record.payload).success).map(record => record.payload as T);
    },
    save: async <T>(kind: RecordKind, entityId: string, payload: T, expectedScope?:string) => saveRevision(kind, entityId, payload, false, expectedScope),
    remove: async (kind: RecordKind, entityId: string, expectedScope?:string) => saveRevision(kind, entityId, null, true, expectedScope),
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    sync, getStatus: () => status, getConflicts: conflicts,
    async exportData(format) {
      try { return await exportData(format); }
      catch (error) { updateStatus({ state: 'error', message: `Export failed: ${errorMessage(error)}` }); throw error; }
    },
    async getGuestMergeStatus() {
      const id = await current();
      const first = await db.meta.get('firstOwner');
      const completed = await db.meta.get('guestMergeCompleted');
      return { eligible: cloudVerified && !!user && first?.value === id && !completed,
        records: (await db.records.where('ownerId').equals(GUEST).toArray()).length,
        photos: (await db.photos.where('ownerId').equals(GUEST).toArray()).length,
        products: (await db.products.where('ownerId').equals(GUEST).toArray()).length };
    },
    async mergeGuestData() {
      const id = await current();
      if (!client || !cloudVerified || !user || (await db.meta.get('firstOwner'))?.value !== id || await db.meta.get('guestMergeCompleted')) {
        throw new Error('Guest merge is only available once, for the authenticated first account.');
      }
      const verified = await client.auth.getUser();
      if (verified.error || verified.data.user?.id !== id || owner !== id) throw new Error('Verify the first account online before merging guest data.');
      await migrateGuest(id);
      await saved(id);
    },
    async useOfflineAccount() {
      await current();
      if (cloudVerified && user) throw new Error('Sign out before switching to a previous offline account.');
      const previous = await db.meta.get('lastVerifiedOwner');
      if (!previous) throw new Error('No previously verified account is available locally.');
      await setOwner(previous.value);
      user = { id: previous.value };
      updateStatus({ state: 'offline', pending: await countPending(), message: 'Previously verified account selected offline. Sign in to resume cloud sync.' });
    },
    async close() {
      if (closed) return;
      closed = true;
      clearTimeout(syncTimer);
      authSubscription?.unsubscribe();
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', onResume);
        window.removeEventListener('focus', onResume);
      }
      clearInterval(pollTimer);
      try { await ready; await authTransition; await syncInFlight?.promise; } catch { /* Initialization failures remain visible in status. */ }
      if (client && channel) await client.removeChannel(channel);
      channel = null;
      listeners.clear();
      db.close();
    },
    async getBetaAccess() {
      const id = await current();
      if (!client || !user || !cloudVerified) return { active: false, maxActiveMembers: 10 };
      try {
        const verified = await client.auth.getUser();
        if (verified.error || verified.data.user?.id !== id || owner !== id) throw Error();
        const result = await client.rpc('lean_get_beta_access');
        if (result.error || owner !== id) throw Error();
        return BetaAccessSchema.parse(result.data);
      } catch { throw new Error('Private beta access could not be verified. Local logging remains available.'); }
    },
    async signInWithGoogle() {
      await current();
      if (!client || !options.authRedirectTo || !options.url) throw new Error('Google sign-in is not configured.');
      try {
        const result = await client.auth.signInWithOAuth({ provider: 'google', options: {
          redirectTo: options.authRedirectTo, skipBrowserRedirect: true,
        } });
        if (result.error || !result.data.url) throw Error();
        return { url: googleAuthorizeUrl(result.data.url, options.url) };
      } catch { throw new Error('Google sign-in is unavailable. Use your existing magic-link account.'); }
    },
    async signIn(email: string) {
      await ready;
      if (!client) throw new Error('Cloud auth is not configured.');
      if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Enter a valid email address.');
      const result = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: false,
        ...(options.authRedirectTo ? { emailRedirectTo: options.authRedirectTo } : {}) } });
      if (result.error) throw result.error;
      updateStatus({ message: 'Check your email for a sign-in link.' });
    },
    async handleAuthCallback(url: string) {
      await current();
      if (!client) throw new Error('Cloud auth is not configured.');
      let verificationScope: { owner: string; generation: number } | null = { owner, generation: authGeneration };
      const exchangeGeneration = authGeneration;
      try {
        const code = authCode(url, options.authRedirectTo);
        const result = await client.auth.exchangeCodeForSession(code);
        if (result.error) throw new Error('Could not exchange sign-in link.');
        await authTransition;
        // The SDK may emit one SIGNED_IN event for this exchange. Any further
        // transition means the user has superseded this callback, even on A -> A.
        if (authGeneration !== exchangeGeneration &&
          (authGeneration !== exchangeGeneration + 1 || owner !== result.data.session?.user.id)) {
          throw new Error('Account changed while exchanging sign-in.');
        }
        verificationScope = { owner, generation: authGeneration };
        const verified = await client.auth.getUser();
        if (owner !== verificationScope.owner || authGeneration !== verificationScope.generation) {
          throw new Error('Account changed while verifying sign-in.');
        }
        if (verified.error || !verified.data.user || verified.data.user.id !== result.data.session?.user.id) {
          verificationScope = null;
          await setOwner(GUEST);
          throw new Error('Could not verify sign-in link.');
        }
        await setOwner(verified.data.user.id, verified.data.user.email, true);
      } catch {
        // Never include provider errors, callback URLs, codes or credentials here.
        const message = 'Sign-in link is invalid or expired. Request another link on this device.';
        // A rejected obsolete callback must not replace the current account's status.
        if (!verificationScope || (owner === verificationScope.owner && authGeneration === verificationScope.generation)) {
          updateStatus({ state: 'error', message });
        }
        throw new Error(message);
      }
    },
    async signOut() {
      await current();
      if (client) {
        const result = await client.auth.signOut();
        if (result.error) throw result.error;
      }
      await setOwner(GUEST);
    },
    async getUser() { await current(); return user; },
    async getAccountScope() { return current(); },
    async getAccessToken(expectedScope?:string) {
      const id = await current();
      if (!client || !user || !cloudVerified || (expectedScope!==undefined && expectedScope!==id)) return null;
      const verified = await client.auth.getUser();
      if (verified.error || verified.data.user?.id !== id || owner !== id) return null;
      const result = await client.auth.getSession();
      if (result.error || result.data.session?.user.id !== id || owner !== id) return null;
      return result.data.session.access_token;
    },
    async savePhoto(job: PhotoJob, expectedScope?:string) {
      try {
        const id = await current();
        if(expectedScope!==undefined && expectedScope!==id) throw new Error('Account changed during photo analysis.');
        if (!job.id || !(job.blob instanceof Blob)) throw new Error('A photo ID and Blob are required.');
        // Original bytes stay in immutable local versions; Storage objects are content-addressed.
        if (job.blob.size > 20 * 1024 * 1024) throw new Error('Resize the photo below 20 MiB before saving.');
        const { blob, ...metadata } = job;
        const parsed = PhotoPayloadSchema.parse(metadata);
        const sha256 = await blobHash(blob);
        await db.transaction('rw', db.records, db.photos, db.photoVersions, async () => {
          const revision = await appendRevision(id, 'photo', job.id, { ...parsed,
            attachment: { sha256, objectPath: `${id}/${sha256}`, size: blob.size, type: blob.type } });
          const preserved = { ...parsed, blob };
          await db.photoVersions.add({ ownerId: id, revisionId: revision.id, job: preserved });
          await db.photos.put({ ownerId: id, id: job.id, job: preserved });
        });
        await saved(id);
      } catch (error) {
        updateStatus({ state: 'error', message: `Photo save failed: ${errorMessage(error)}` });
        throw error;
      }
    },
    async listPhotos(expectedScope?:string) {
      const id = await current();
      const generation = authGeneration;
      const stillCurrent = () => !closed && owner === id && authGeneration === generation;
      if(expectedScope!==undefined && expectedScope!==id) throw new Error('Account changed during photo analysis.');
      try {
        const warnings:string[]=[];
        const jobs=await photosFor(id, await ofKind(id, 'photo'),message=>warnings.push(message));
        if (!stillCurrent()) throw new Error('Account changed during photo analysis.');
        if(warnings.length){const message=warnings.join(' ');if(status.message!==message)updateStatus({message});}
        return jobs;
      } catch (error) {
        if (stillCurrent()) updateStatus({ state: 'error', message: errorMessage(error) });
        throw error;
      }
    },
    async saveProduct(product: FoodProduct) {
      try {
        const id = await current();
        const parsed = FoodProductSchema.parse(product);
        await db.transaction('rw', db.records, db.products, async () => {
          await appendRevision(id, 'product', parsed.id, parsed);
          await db.products.put({ ownerId: id, id: parsed.id, product: parsed });
        });
        await saved(id);
      } catch (error) {
        updateStatus({ state: 'error', message: `Product save failed: ${errorMessage(error)}` });
        throw error;
      }
    },
    async listProducts() { return projected(await revisions('product')).map(record => FoodProductSchema.parse(record.payload)); },
  };
}
