import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Dexie from 'dexie';
import { createData } from './index';
import type { LeanDB } from './database';
import type { DataAPI, FoodProduct, LeanRecord } from '@lean/shared';

type Row = Record<string, unknown> & { id: string; user_id: string };
const state = vi.hoisted(() => ({ db: null as LeanDB | null, rows: [] as Row[], user: null as { id: string; email: string } | null,
  listener: null as null | ((event: string, session: { user: { id: string; email: string } } | null) => void),
  insertError: null as null | { code: string; message: string }, queryError: null as null | { message: string },
  onInsert: null as null | (() => void), onQuery: null as null | (() => void),
  userError: null as null | { message: string }, sessionError:null as null | {message:string}, onVerify:null as null | (()=>void), nextVerification:null as null | Promise<{data:{user:{id:string;email:string}|null};error:null}>, storageError: false,
  storage: new Map<string, Blob>(), uploadCalls: 0, downloadCalls: 0,
  realtime: null as null | (() => void), subscribed: null as null | ((state: string) => void),
  beta: {active:true,maxActiveMembers:10} as unknown, betaError:false, oauth:null as unknown, oauthUrl:'https://example.supabase.co/auth/v1/authorize?provider=google', otp: null as unknown, created: 0, unsubscribed: 0,
  onExchange:null as null | (()=>Promise<void>), exchangeCalls: 0, codes: new Set<string>(), clientOptions: null as unknown }));

vi.mock('./database', async importOriginal => {
 const original=await importOriginal<typeof import('./database')>();
 return {...original,LeanDB:class extends original.LeanDB {constructor(name:string){super(name);state.db=this;}}};
});

vi.mock('@supabase/supabase-js', () => ({ createClient: (_url:string,_key:string,options:unknown) => { state.clientOptions=options; return ({
  rpc: async () => ({data:state.beta,error:state.betaError?{message:"private failure"}:null}),
  auth: {
    getSession: async () => ({ data: { session: state.user ? { user: state.user, access_token: 'synthetic-token' } : null }, error: state.sessionError }),
    getUser: async () => {state.onVerify?.();const pending=state.nextVerification;state.nextVerification=null;return pending??{ data: { user: state.user }, error: state.userError };},
    signInWithOAuth: async (input:unknown) => {state.oauth=input;return {data:{url:state.oauthUrl},error:null}},
    signInWithOtp: async (input: unknown) => { state.otp = input; return { error: null }; },
    exchangeCodeForSession: async (code: string) => {
      state.exchangeCalls++;
      if (state.codes.has(code)) return { data: { session: null }, error: { message: `used secret code ${code}` } };
      state.codes.add(code);
      state.user = { id: 'account-one', email: 'one@example.test' };
      const exchangedUser=state.user;
      state.listener?.('SIGNED_IN', { user: exchangedUser });
      await state.onExchange?.();
      return { data: { session: { user: exchangedUser, access_token: 'synthetic-token' } }, error: null };
    },
    signOut: async () => { state.user = null; state.listener?.('SIGNED_OUT', null); return { error: null }; },
    onAuthStateChange: (callback: typeof state.listener) => { state.listener = callback; state.created++; return { data: { subscription: { unsubscribe() { state.unsubscribed++; } } } }; },
  },
  channel: () => ({ on(_type: string, _filter: unknown, listener: () => void) { state.realtime = listener; return this; },
    subscribe(listener: (state: string) => void) { state.subscribed = listener; return this; } }),
  removeChannel: async () => undefined,
  storage: { from: () => ({
    upload: async (path: string, blob: Blob, options: { upsert: boolean }) => {
      expect(options.upsert).toBe(false);
      state.uploadCalls++;
      if (state.storageError) return { error: { message: 'Storage offline' } };
      if (!path.startsWith(`${state.user?.id}/`)) return { error: { message: 'Storage RLS' } };
      if (state.storage.has(path)) return { error: { message: 'already exists', statusCode: '409' } };
      state.storage.set(path, blob); return { error: null };
    },
    download: async (path: string) => {
      state.downloadCalls++;
      return { data: state.storage.get(path) ?? null,
        error: state.storageError || !state.storage.has(path) ? { message: 'Storage unavailable' } : null };
    },
  }) },
  from: () => ({
    insert: async (row: Row) => {
      state.onInsert?.();
      if (state.insertError) return { error: state.insertError };
      if (row.user_id !== state.user?.id) return { error: { code: '42501', message: 'RLS' } };
      if (state.rows.some(existing => existing.id === row.id)) return { error: { code: '23505', message: 'duplicate' } };
      const normalized = { ...row, created_at: String(row.created_at).replace('.000Z', '+00:00'),
        payload: Object.fromEntries(Object.entries(row.payload as object ?? {}).reverse()) };
      state.rows.push(normalized); return { error: null };
    },
    select: () => {
      const filters: ((row: Row) => boolean)[] = [];
      let max = Infinity;
      const query = {
        eq(field: string, value: string) { filters.push(row => row[field] === value); return query; },
        gt(field: string, value: string) { filters.push(row => String(row[field]) > value); return query; },
        order() { return query; },
        limit(value: number) { max = value; return query; },
        single: async () => ({ data: state.rows.find(row => filters.every(filter => filter(row))) ?? null, error: null }),
        then(resolve: (value: { data: Row[]; error: typeof state.queryError }) => void) {
          state.onQuery?.();
          resolve({ data: state.rows.filter(row => filters.every(filter => filter(row))).sort((a,b) => a.id.localeCompare(b.id)).slice(0,max), error: state.queryError });
        },
      };
      return query;
    },
  }),
}); } }));

const config = { url: 'https://example.supabase.co', publishableKey: 'synthetic-public' };
let sequence = 0;
const nextDb = () => `lean-test-${++sequence}`;
const services: DataAPI[] = [];
function service(options: Parameters<typeof createData>[0] = {}) {
  const data = createData({ databaseName: nextDb(), ...options });
  services.push(data); return data;
}
const water = (id: string, ml = 250) => ({ id, occurredAt: '2026-10-12T10:00:00.000Z', ml });
const product = (name = 'Synthetic food'): FoodProduct => ({ id: 'product-1', name, source: 'manual', sourceId: 'synthetic',
  updatedAt: '2026-10-12T10:00:00.000Z', per100g: { kcal: 200, protein: 10, carbs: 20, fat: 5, fiber: 1, sugar: 2, sodiumMg: 10 } });
const photo = (bytes = 'original-photo', status: 'pending' | 'analyzed' = 'pending') => ({ id: 'photo-1',
  imageHash: 'synthetic-image-hash', blob: new Blob([bytes], { type: 'image/jpeg' }), hint: '', status,
  createdAt: '2026-10-12T10:00:00.000Z' });
function remote(id: string, entityId = id, ml = 250): Row {
  return { id, user_id: 'account-one', entity_id: entityId, kind: 'water', device_id: 'remote-device',
    created_at: '2026-10-12T10:00:00+00:00', base_id: null, payload: water(entityId, ml), deleted: false };
}
async function login(id: string) {
  state.user = { id, email: `${id}@example.test` };
  state.listener?.('SIGNED_IN', { user: state.user });
}
async function settle() { await new Promise(resolve => setTimeout(resolve, 30)); }

beforeEach(() => {
  state.beta={active:true,maxActiveMembers:10};state.betaError=false;state.oauth=null;state.oauthUrl='https://example.supabase.co/auth/v1/authorize?provider=google';
  state.rows = []; state.user = null; state.listener = null; state.insertError = null; state.queryError = null;
  state.onInsert = null; state.onQuery = null; state.userError = null; state.sessionError=null; state.onVerify=null; state.nextVerification=null; state.storageError = false;
  state.storage.clear(); state.uploadCalls = 0; state.realtime = null; state.subscribed = null;
  state.onExchange=null; state.downloadCalls = 0; state.exchangeCalls = 0; state.codes.clear();
  state.otp = null; state.created = 0; state.unsubscribed = 0;
});
afterEach(async () => { for (const data of services.splice(0)) await data.close(); });

it('disables automatic URL authentication so strict callbacks alone redeem codes',async()=>{
 for(const authRedirectTo of ['https://lean.example/?app','app.lean.personal://auth/callback']){
  const data=service({...config,authRedirectTo}); await data.getUser();
  expect(state.clientOptions).toMatchObject({auth:{flowType:'pkce',detectSessionInUrl:false}});
  expect(state.exchangeCalls).toBe(0);
 }
});

it('rejects queued-photo reads writes and tokens bound to another account scope',async()=>{
 const data=service();expect(await data.getAccountScope()).toBe('guest');
 await expect(data.savePhoto(photo(),'other-account')).rejects.toThrow('Account changed');
 await expect(data.listPhotos('other-account')).rejects.toThrow('Account changed');
 expect(await data.getAccessToken('other-account')).toBeNull();expect(await data.listPhotos('guest')).toEqual([]);
});
it('keeps complete photos usable when another attachment is not downloaded',async()=>{
 const data=service();await data.savePhoto(photo());
 const incomplete={id:'incomplete-photo',imageHash:'synthetic-hash',hint:'',status:'pending',createdAt:'2026-10-12T10:00:00.000Z',attachment:{type:'image/jpeg',size:20,sha256:'a'.repeat(64),objectPath:'guest/pending'}};
 await data.save('photo',incomplete.id,incomplete);
 const jobs=await data.listPhotos();expect(jobs.map(job=>job.id)).toEqual(['photo-1']);expect(await jobs[0].blob.text()).toBe('original-photo');
 expect(data.getStatus().message).toContain('has not downloaded');
 const exported=JSON.parse(await data.exportData('json'));expect(exported.photos).toHaveLength(1);expect(exported.photoWarning).toContain('has not downloaded');expect(exported.records.some((record:LeanRecord)=>record.entityId==='incomplete-photo')).toBe(true);
});

describe('data revisions', () => {
  it('keeps immutable history and tombstones and exports pending records', async () => {
    const data = service();
    await data.save('water', 'w1', water('w1'));
    await data.save('water', 'w1', water('w1', 300));
    expect(await data.list('water')).toEqual([water('w1', 300)]);
    await data.remove('water', 'w1');
    expect(await data.list('water')).toEqual([]);
    const exported = JSON.parse(await data.exportData('json'));
    expect(exported.records).toHaveLength(3);
    expect(exported.records.filter((r: LeanRecord) => r.baseId !== null)).toHaveLength(2);
    expect(exported.records.filter((r: LeanRecord) => r.deleted)).toHaveLength(1);
    expect(exported.records.every((r: LeanRecord) => r.ownerId === 'guest')).toBe(true);
    expect((await data.exportData('csv')).split('\r\n')).toHaveLength(4);
  });

  it('validates payloads and reports IndexedDB write failure without fake success', async () => {
    const data = service();
    await expect(data.save('water', 'bad', { id: 'bad', ml: -1 })).rejects.toThrow();
    expect(await data.list('water')).toEqual([]);
    const broken = service();
    const failure = vi.spyOn(Dexie.prototype, 'transaction').mockImplementationOnce(() => Promise.reject(new Error('disk failed')) as never);
    await expect(broken.save('water', 'w1', water('w1'))).rejects.toThrow();
    expect(broken.getStatus().state).toBe('error');
    failure.mockRestore();
  });

  it('isolates accounts and preserves guest originals in first account migration', async () => {
    const data = service(config);
    await data.save('water', 'guest-water', water('guest-water'));
    const guestBefore = JSON.parse(await data.exportData('json')).records;
    await login('account-one');
    await settle();
    expect((await data.getUser())?.id).toBe('account-one');
    expect(await data.list('water')).toEqual([]);
    expect((await data.getGuestMergeStatus()).eligible).toBe(true);
    await data.mergeGuestData();
    expect(await data.list('water')).toEqual([water('guest-water')]);
    const migrated = JSON.parse(await data.exportData('json')).records;
    expect(migrated[0].id).not.toBe(guestBefore[0].id);
    expect(migrated[0].ownerId).toBe('account-one');
    await data.signOut();
    expect(await data.list('water')).toEqual([water('guest-water')]);
    await login('account-two');
    await settle();
    expect(await data.list('water')).toEqual([]);
    await expect(data.mergeGuestData()).rejects.toThrow();
    expect(await data.getAccessToken()).toBe('synthetic-token');
  });

  it('unions sibling revisions and exposes a visible conflict', async () => {
    const data = service(config);
    await login('account-one'); await settle();
    await data.save('water', 'w1', water('w1'));
    await data.sync();
    const base = state.rows[0];
    state.rows.push({ ...base, id: crypto.randomUUID(), base_id: base.id, payload: water('w1', 300), created_at: '2026-10-12T11:00:00.000Z' });
    state.rows.push({ ...base, id: crypto.randomUUID(), base_id: base.id, payload: water('w1', 400), created_at: '2026-10-12T12:00:00.000Z' });
    const result = await data.sync();
    expect(result.state).toBe('synced');
    expect((await data.getConflicts())[0].recordIds).toHaveLength(2);
    expect(await data.list('water')).toEqual([water('w1', 400)]);
    expect(JSON.parse(await data.exportData('json')).records).toHaveLength(3);
  });

  it('retains pending data on server failure and retries idempotently', async () => {
    const data = service(config);
    await login('account-one'); await settle();
    state.insertError = { code: '503', message: 'offline' };
    await data.save('water', 'w1', water('w1'));
    await data.sync();
    expect(data.getStatus().state).toBe('error');
    expect(data.getStatus().pending).toBe(1);
    state.insertError = null;
    await data.sync(); await data.sync();
    expect(state.rows).toHaveLength(1);
    expect(data.getStatus().pending).toBe(0);
  });

  it('exports photo bytes, metadata, pending revisions, and quarantined remote rows', async () => {
    const data = service(config);
    await login('account-one'); await settle();
    state.insertError = { code: '503', message: 'offline' };
    await data.savePhoto({ id: 'photo-1', imageHash: 'hash', blob: new Blob(['photo-bytes'], { type: 'image/jpeg' }),
      hint: '', status: 'pending', createdAt: '2026-10-12T10:00:00.000Z' });
    await settle();
    let exported = JSON.parse(await data.exportData('json'));
    expect(exported.photos[0].blob.base64).toBe(btoa('photo-bytes'));
    expect(exported.pendingRecordIds).toHaveLength(1);
    state.insertError = null;
    state.rows.push({ id: crypto.randomUUID(), user_id: 'account-one', entity_id: 'bad', kind: 'water',
      device_id: 'remote', created_at: '2026-10-12T10:00:00.000Z', base_id: null,
      payload: { id: 'bad', ml: -5 }, deleted: false });
    expect((await data.sync()).state).toBe('error');
    exported = JSON.parse(await data.exportData('json'));
    expect(exported.quarantined).toHaveLength(1);
    expect(exported.quarantined[0].row.payload.ml).toBe(-5);
    expect((await data.exportData('csv'))).toContain('quarantine');
  });

  it('keeps a concurrent local edit pending for a subsequent sync', async () => {
    const data = service(config);
    await login('account-one'); await settle();
    let once = false;
    state.onInsert = () => {
      if (once) return;
      once = true;
      void data.save('water', 'w2', water('w2'));
    };
    await data.save('water', 'w1', water('w1'));
    await settle();
    await data.sync();
    await vi.waitFor(() => expect(state.rows.map(row => row.entity_id).sort()).toEqual(['w1','w2']), { timeout: 2000 });
    expect(state.rows.map(row => row.entity_id).sort()).toEqual(['w1','w2']);
    expect((await data.exportData('json')).includes('w2')).toBe(true);
  });

  it('reopens guest data and restored sessions without automatic adoption', async () => {
    const databaseName = nextDb();
    const guest = service({ databaseName });
    await guest.save('water', 'g', water('g'));
    await guest.close();
    state.user = { id: 'account-one', email: 'one@example.test' };
    const restored = service({ ...config, databaseName });
    expect(await restored.getUser()).toEqual(state.user);
    expect(await restored.list('water')).toEqual([]);
    expect((await restored.getGuestMergeStatus()).records).toBe(1);
    await restored.mergeGuestData();
    expect(await restored.list('water')).toEqual([water('g')]);
    await expect(restored.mergeGuestData()).rejects.toThrow();
    await restored.signOut();
    expect(await restored.list('water')).toEqual([water('g')]);
  });

  it('requires an explicit offline-account selection and never supplies a token offline', async () => {
    const databaseName = nextDb();
    const first = service({ ...config, databaseName });
    await login('account-one');
    await first.save('water', 'w1', water('w1'));
    await first.sync(); await first.close();
    state.userError = { message: 'network unavailable' };
    const reopened = service({ ...config, databaseName });
    expect(await reopened.getUser()).toBeNull();
    expect(await reopened.list('water')).toEqual([]);
    await reopened.useOfflineAccount();
    expect((await reopened.getUser())?.id).toBe('account-one');
    expect(await reopened.list('water')).toEqual([water('w1')]);
    expect(await reopened.getAccessToken()).toBeNull();
    await reopened.save('water', 'w2', water('w2'));
    expect(reopened.getStatus().state).toBe('offline');
    state.userError = null;
    await reopened.sync();
    await vi.waitFor(() => expect(reopened.getStatus().pending).toBe(0));
  });

  it('rejects an unverified account transition without exposing the old account', async () => {
    const data = service(config);
    await login('account-one');
    await data.save('water', 'private', water('private'));
    state.userError = { message: 'verification failed' };
    await login('account-two');
    expect(await data.getUser()).toBeNull();
    expect(await data.list('water')).toEqual([]);
    expect(await data.getAccessToken()).toBeNull();
    expect(data.getStatus().state).toBe('error');
  });

  it('preserves immutable photo bytes when an existing job ID is edited', async () => {
    const data = service();
    await data.savePhoto(photo());
    await data.savePhoto(photo('replacement-photo', 'analyzed'));
    expect(await (await data.listPhotos())[0].blob.text()).toBe('replacement-photo');
    const exported = JSON.parse(await data.exportData('json'));
    expect(exported.photoVersions.map((item: { job: { blob: { base64: string } } }) => atob(item.job.blob.base64)).sort())
      .toEqual(['original-photo', 'replacement-photo']);
    expect(exported.records).toHaveLength(2);
    expect((await data.exportData('csv'))).toContain(btoa('original-photo'));
  });

  it('merges guest photos and products once, remapping their immutable Storage ownership', async () => {
    const data = service(config);
    await data.savePhoto(photo()); await data.saveProduct(product());
    await login('account-one');
    await data.mergeGuestData(); await data.sync();
    expect(await (await data.listPhotos())[0].blob.text()).toBe('original-photo');
    expect(await data.listProducts()).toEqual([product()]);
    expect([...state.storage.keys()][0]).toMatch(/^account-one\/[a-f0-9]{64}$/);
    await data.signOut();
    expect(await (await data.listPhotos())[0].blob.text()).toBe('original-photo');
    await login('account-two');
    expect(await data.listPhotos()).toEqual([]); expect(await data.listProducts()).toEqual([]);
  });

  it('downloads photo history and products on a second device, reusing bytes for status updates', async () => {
    const first = service(config);
    await login('account-one');
    await first.savePhoto(photo()); await first.saveProduct(product()); await first.sync();
    expect(state.uploadCalls).toBe(1);
    await first.savePhoto(photo('original-photo', 'analyzed')); await first.sync();
    expect(state.uploadCalls).toBe(1);
    await first.saveProduct(product('Edited food')); await first.sync();
    const second = service(config);
    await second.sync();
    expect((await second.listPhotos())[0].status).toBe('analyzed');
    expect(await (await second.listPhotos())[0].blob.text()).toBe('original-photo');
    expect(await second.listProducts()).toEqual([product('Edited food')]);
    const exported = JSON.parse(await second.exportData('json'));
    expect(exported.photoVersions).toHaveLength(2);
    expect(state.downloadCalls).toBe(1);
    expect(exported.records.filter((record: LeanRecord) => record.kind === 'product')).toHaveLength(2);
    expect(JSON.stringify(exported)).not.toContain('synthetic-token');
  });

  it('continues unrelated revision sync when photo Storage is unavailable', async () => {
    const data = service(config);
    await login('account-one');
    state.storageError = true;
    await data.savePhoto(photo());
    await data.save('water', 'water-ok', water('water-ok'));
    expect((await data.sync()).state).toBe('error');
    expect(state.rows.map(row => row.entity_id)).toContain('water-ok');
    expect(data.getStatus().pending).toBe(1);
    state.storageError = false;
    await data.sync();
    expect(data.getStatus().pending).toBe(0);
  });

  it('rejects corrupted cloud photo bytes and exports complete metadata with an explicit warning', async () => {
    const first = service(config);
    await login('account-one'); await first.savePhoto(photo()); await first.sync();
    const path = [...state.storage.keys()][0];
    state.storage.set(path, new Blob(['corrupt-photo!']));
    const second = service(config);
    expect((await second.sync()).state).toBe('error');
    expect(await second.listPhotos()).toEqual([]);
    expect(second.getStatus().message).toContain('has not downloaded');
    const exported = JSON.parse(await second.exportData('json'));
    expect(exported.records).toHaveLength(1);
    expect(exported.photoWarning).toContain('has not downloaded');
    expect(await (await first.listPhotos())[0].blob.text()).toBe('original-photo');
  });

  it('recovers an insert acknowledgement lost after the server stored a normalized row', async () => {
    const data = service(config);
    await login('account-one');
    state.insertError = { code: 'timeout', message: 'ack lost' };
    await data.save('water', 'w1', water('w1'));
    await data.sync();
    const original = JSON.parse(await data.exportData('json')).records[0];
    state.rows.push({ ...remote(original.id, 'w1'), device_id: original.deviceId,
      created_at: original.createdAt.replace('Z', '+00:00'), payload: { ml: 250, occurredAt: water('w1').occurredAt, id: 'w1' } });
    state.insertError = null;
    expect((await data.sync()).state).toBe('synced');
    expect(state.rows).toHaveLength(1); expect(data.getStatus().pending).toBe(0);
  });

  it('rescans from the beginning when a late commit sorts before the pagination cursor', async () => {
    const data = service(config);
    await login('account-one');
    const uuid = (number: number) => `00000000-0000-4000-8000-${number.toString(16).padStart(12, '0')}`;
    state.rows = Array.from({ length: 505 }, (_, index) => remote(uuid(index + 2)));
    let queries = 0;
    state.onQuery = () => { if (++queries === 2) state.rows.push(remote(uuid(1), 'late')); };
    expect((await data.sync()).state).toBe('synced');
    expect(await data.list('water')).toHaveLength(506);
    expect(JSON.parse(await data.exportData('json')).records).toHaveLength(506);
  });

  it('receives realtime inserts and rescans on reconnect', async () => {
    const data = service(config);
    await login('account-one'); await data.sync();
    state.rows.push(remote(crypto.randomUUID(), 'from-phone'));
    state.realtime?.();
    await vi.waitFor(async () => expect(await data.list('water')).toEqual([water('from-phone')]));
    state.rows.push(remote(crypto.randomUUID(), 'while-disconnected'));
    state.subscribed?.('SUBSCRIBED');
    await vi.waitFor(async () => expect(await data.list('water')).toHaveLength(2));
  });

  it('quarantines malformed revisions while continuing to union valid revisions', async () => {
    const data = service(config);
    await login('account-one');
    state.rows = [remote(crypto.randomUUID(), 'bad', -20), remote(crypto.randomUUID(), 'good')];
    expect((await data.sync()).state).toBe('error');
    expect(await data.list('water')).toEqual([water('good')]);
    expect(JSON.parse(await data.exportData('json')).quarantined).toHaveLength(1);
  });

  it('keeps entity kinds separate and treats deletion versus edit as a visible conflict', async () => {
    const data = service(config);
    await login('account-one');
    await data.save('water', 'same', water('same'));
    await data.save('weight', 'same', { id: 'same', weightKg: 75, occurredAt: water('same').occurredAt });
    await data.sync();
    const base = state.rows.find(row => row.kind === 'water')!;
    state.rows.push({ ...base, id: crypto.randomUUID(), base_id: base.id, deleted: true, payload: null,
      created_at: '2026-10-12T11:00:00+00:00' });
    state.rows.push({ ...base, id: crypto.randomUUID(), base_id: base.id, payload: water('same', 400),
      created_at: '2026-10-12T12:00:00+00:00' });
    await data.sync();
    expect(await data.list('weight')).toHaveLength(1);
    expect(await data.getConflicts()).toHaveLength(1);
    expect(JSON.parse(await data.exportData('json')).records).toHaveLength(4);
  });

  it('requests login for an existing owner and detaches listeners when closed', async () => {
    const data = service(config);
    await expect(data.signIn('bad-email')).rejects.toThrow();
    await data.signIn('owner@example.test');
    expect(state.otp).toEqual({ email: 'owner@example.test', options: { shouldCreateUser: false } });
    await data.close();
    expect(state.unsubscribed).toBe(1);
    await expect(data.list('water')).rejects.toThrow('closed');
  });

  it('exchanges a native PKCE callback from the configured endpoint and rejects replay without leaking its code', async () => {
    const redirect = 'app.lean.personal://auth/callback';
    const data = service({ ...config, authRedirectTo: redirect });
    await data.signIn('owner@example.test');
    expect(state.otp).toEqual({ email: 'owner@example.test', options: { shouldCreateUser: false, emailRedirectTo: redirect } });
    await data.handleAuthCallback(`${redirect}?code=synthetic-private-code`);
    expect((await data.getUser())?.id).toBe('account-one');
    await expect(data.handleAuthCallback(`${redirect}?code=synthetic-private-code`)).rejects.toThrow('invalid or expired');
    expect(data.getStatus().message).not.toContain('synthetic-private-code');
    expect(await data.exportData('json')).not.toContain('synthetic-private-code');
    expect(state.exchangeCalls).toBe(2);
  });

  it.each([
    'https://evil.example/auth/callback?code=secret',
    'app.lean.personal://auth/other?code=secret',
    'app.lean.personal://other/callback?code=secret',
    'app.lean.personal://user:password@auth/callback?code=secret',
    'app.lean.personal://auth/callback?code=one&code=two',
    'app.lean.personal://auth/callback#access_token=secret&refresh_token=other',
    'app.lean.personal://auth/callback?code=secret&access_token=other',
    'app.lean.personal://auth/callback?code=secret&refresh_token=other',
    'app.lean.personal://auth/callback?error=denied&error_description=secret',
    'app.lean.personal://auth/callback',
  ])('rejects an unsafe callback before contacting auth: %s', async url => {
    const data = service({ ...config, authRedirectTo: 'app.lean.personal://auth/callback' });
    await expect(data.handleAuthCallback(url)).rejects.toThrow('invalid or expired');
    expect(state.exchangeCalls).toBe(0);
    expect(data.getStatus().state).toBe('error');
    expect(data.getStatus().message).not.toContain('secret');
  });

  it('accepts the configured web callback and rejects an auth result that cannot be verified', async () => {
    const data = service({ ...config, authRedirectTo: 'https://lean.example/?app' });
    state.userError = { message: 'secret server detail' };
    await expect(data.handleAuthCallback('https://lean.example/?app&code=private-code')).rejects.toThrow('invalid or expired');
    expect(await data.getUser()).toBeNull();
    expect(data.getStatus().state).toBe('error');
    expect(data.getStatus().message).not.toContain('secret');
  });

  it('reopens offline photo bytes and product revision history after the service is closed', async () => {
    const databaseName = nextDb();
    const first = service({ databaseName });
    await first.savePhoto(photo()); await first.saveProduct(product());
    await first.close();
    const reopened = service({ databaseName });
    expect(await (await reopened.listPhotos())[0].blob.text()).toBe('original-photo');
    expect(await reopened.listProducts()).toEqual([product()]);
    expect(reopened.getStatus().state).toBe('local');
    expect(reopened.getStatus().pending).toBe(2);
    expect(JSON.parse(await reopened.exportData('json')).pendingRecordIds).toHaveLength(2);
  });
});

it('starts Google with PKCE and exact callback without redirecting, rejects hostile authorize URLs',async()=>{
 const data=service({...config,authRedirectTo:'app.lean.personal://auth/callback'});
 expect(await data.signInWithGoogle()).toEqual({url:state.oauthUrl});
 expect(state.oauth).toEqual({provider:'google',options:{redirectTo:'app.lean.personal://auth/callback',skipBrowserRedirect:true}});
 expect(state.clientOptions).toMatchObject({auth:{flowType:'pkce'}});
 for(const url of ['https://evil.example/auth/v1/authorize?provider=google','javascript:alert(1)','https://example.supabase.co/auth/v1/authorize?provider=google#access_token=secret']){
  state.oauthUrl=url;await expect(data.signInWithGoogle()).rejects.toThrow('Google sign-in is unavailable');
 }
});
it('checks own server membership and rejects failed or malformed access instead of cached authorization',async()=>{
 const data=service(config);expect(await data.getBetaAccess()).toEqual({active:false,maxActiveMembers:10});
 await login('member-a');await settle();expect(await data.getBetaAccess()).toEqual({active:true,maxActiveMembers:10});
 state.beta={active:false,maxActiveMembers:10};expect((await data.getBetaAccess()).active).toBe(false);
 state.betaError=true;await expect(data.getBetaAccess()).rejects.toThrow('could not be verified');
 state.betaError=false;state.beta={active:true,maxActiveMembers:11};await expect(data.getBetaAccess()).rejects.toThrow('could not be verified');
});

it('rejects captured A save/remove when initialization awaits a transition to B',async()=>{
 const data=service(config);await login('member-a');await settle();
 await data.save('water','kept-a',water('kept-a'), 'member-a');
 const pendingSave=data.save('water','must-not-reassign',water('must-not-reassign'),'member-a');
 const pendingRemove=data.remove('water','kept-a','member-a');
 await login('member-b');
 await expect(pendingSave).rejects.toThrow('Account changed');await expect(pendingRemove).rejects.toThrow('Account changed');
 expect(await data.getAccountScope()).toBe('member-b');expect(await data.list('water')).toEqual([]);
 await login('member-a');await settle();expect(await data.list('water')).toEqual([water('kept-a')]);
 expect(JSON.parse(await data.exportData('json')).records.every((r:LeanRecord)=>r.entityId==='kept-a'&&!r.deleted)).toBe(true);
});

it('does not restore a signed-out account when an earlier sync verification resolves late',async()=>{
 state.user={id:'account-one',email:'one@example.test'};
 const data=service(config);await data.getUser();
 let finish!:(value:{data:{user:{id:string;email:string}};error:null})=>void;
 state.nextVerification=new Promise(resolve=>{finish=resolve});
 const syncing=data.sync();await vi.waitFor(()=>expect(state.nextVerification).toBeNull());
 await data.signOut();expect(await data.getAccountScope()).toBe('guest');
 finish({data:{user:{id:'account-one',email:'one@example.test'}},error:null});
 await syncing;
 expect(await data.getAccountScope()).toBe('guest');expect(await data.getUser()).toBeNull();
});

it('rejects an account export if sign-out happens while photo bytes are being serialized',async()=>{
 state.user={id:'account-one',email:'one@example.test'};
 const data=service(config);await data.getUser();await data.savePhoto(photo());
 let release!:()=>void;let started!:()=>void;
 const pendingBytes=new Promise<void>(resolve=>{release=resolve});
 const byteReadStarted=new Promise<void>(resolve=>{started=resolve});
 const original=Blob.prototype.arrayBuffer;
 const spy=vi.spyOn(Blob.prototype,'arrayBuffer').mockImplementationOnce(async function(this:Blob){started();await pendingBytes;return original.call(this)});
 try {
  const exporting=data.exportData('json');await byteReadStarted;
  await data.signOut();release();
  await expect(exporting).rejects.toThrow('Account changed during export');
 } finally {release();spy.mockRestore();}
});

it('allows explicit offline recovery when expired persisted session refresh fails during startup',async()=>{
 const databaseName=nextDb();state.user={id:'account-one',email:'one@example.test'};
 const first=service({...config,databaseName});await first.save('water','offline-kept',water('offline-kept'));await first.close();
 state.sessionError={message:'Session refresh network unavailable'};
 const reopened=service({...config,databaseName});
 expect(await reopened.getUser()).toBeNull();await reopened.useOfflineAccount();
 expect(await reopened.list('water')).toEqual([water('offline-kept')]);
 await reopened.save('water','offline-new',water('offline-new'));
 expect(await reopened.getAccessToken()).toBeNull();expect(await reopened.list('water')).toHaveLength(2);
 state.sessionError=null;state.listener?.('TOKEN_REFRESHED',{user:state.user!});
 expect((await reopened.getUser())?.id).toBe('account-one');
 await reopened.sync();expect(reopened.getStatus().pending).toBe(0);
});

it.each(['signed-out','account-two','account-one'])('does not restore stale callback auth or disturb subsequent %s selection',async(next)=>{
 const data=service({...config,authRedirectTo:'app.lean.personal://auth/callback'});await data.getUser();
 let finish!:(value:{data:{user:{id:string;email:string}};error:null})=>void;
 let verificationCalls=0;let started!:()=>void;const pending=new Promise<void>(resolve=>{started=resolve});
 state.onVerify=()=>{if(++verificationCalls===2){state.nextVerification=new Promise(resolve=>{finish=resolve});started()}};
 const callback=data.handleAuthCallback('app.lean.personal://auth/callback?code=synthetic-late');
 await pending;await data.signOut();
 if(next!=='signed-out'){await login(next);expect(await data.getAccountScope()).toBe(next);}
 finish({data:{user:{id:'account-one',email:'one@example.test'}},error:null});
 await expect(callback).rejects.toThrow('invalid or expired');
 expect(await data.getAccountScope()).toBe(next==='signed-out'?'guest':next);
 expect((await data.getUser())?.id??null).toBe(next==='signed-out'?null:next);
 expect(data.getStatus().state).not.toBe('error');
});


it.each(['signed-out','account-two','account-one'])('preserves subsequent %s status when obsolete callback verification rejects',async(next)=>{
 const data=service({...config,authRedirectTo:'app.lean.personal://auth/callback'});await data.getUser();
 let rejectVerification!:(reason:Error)=>void;
 let verificationCalls=0;let started!:()=>void;const pending=new Promise<void>(resolve=>{started=resolve});
 state.onVerify=()=>{if(++verificationCalls===2){state.nextVerification=new Promise((_resolve,reject)=>{rejectVerification=reject});started()}};
 const callback=data.handleAuthCallback('app.lean.personal://auth/callback?code=synthetic-rejected');
 await pending;await data.signOut();
 if(next!=='signed-out'){await login(next);expect(await data.getAccountScope()).toBe(next);}
 rejectVerification(new Error('synthetic unavailable verification'));
 await expect(callback).rejects.toThrow('invalid or expired');
 expect(await data.getAccountScope()).toBe(next==='signed-out'?'guest':next);
 expect((await data.getUser())?.id??null).toBe(next==='signed-out'?null:next);
 expect(data.getStatus().state).not.toBe('error');
});


it.each(['signed-out','account-two','account-one'].flatMap(next=>['resolve','reject'].map(outcome=>({next,outcome}))))('preserves $next selection when obsolete code exchange later $outcome',async({next,outcome})=>{
 const data=service({...config,authRedirectTo:'app.lean.personal://auth/callback'});await login('account-one');await settle();
 let release!:()=>void;let rejectExchange!:(reason:Error)=>void;let started!:()=>void;
 const pending=new Promise<void>(resolve=>{started=resolve});
 state.onExchange=()=>{started();return new Promise<void>((resolve,reject)=>{release=resolve;rejectExchange=reject})};
 const callback=data.handleAuthCallback('app.lean.personal://auth/callback?code=synthetic-pending-exchange');
 await pending;await data.getUser();await data.signOut();
 if(next!=='signed-out'){await login(next);expect(await data.getAccountScope()).toBe(next);}
 if(outcome==='resolve')release();else rejectExchange(new Error('synthetic exchange unavailable'));
 await expect(callback).rejects.toThrow('invalid or expired');
 expect(await data.getAccountScope()).toBe(next==='signed-out'?'guest':next);
 expect((await data.getUser())?.id??null).toBe(next==='signed-out'?null:next);
 expect(data.getStatus().state).not.toBe('error');
});

it.each(['account-two','account-one','closed'])('ignores retired realtime callbacks after %s transition',async(next)=>{
 state.user={id:'account-one',email:'one@example.test'};
 const data=service(config);await data.getUser();await data.sync();
 const retired=state.subscribed!;
 if(next==='closed')await data.close();
 else {await login('account-two');await data.getUser();if(next==='account-one'){await login('account-one');await data.getUser();}await data.sync();}
 const before={...data.getStatus()};const listener=vi.fn();data.subscribe(listener);
 retired('CHANNEL_ERROR');retired('TIMED_OUT');retired('SUBSCRIBED');
 expect(data.getStatus()).toEqual(before);expect(listener).not.toHaveBeenCalled();
});

it.each(['account-two','account-one','signed-out','closed'])('rejects stale photo bytes after %s during attachment lookup',async(next)=>{
 state.user={id:'account-one',email:'one@example.test'};
 const data=service(config);await data.getUser();await data.savePhoto(photo());await data.sync();
 let release!:()=>void;let started!:()=>void;
 const blocked=new Promise<void>(resolve=>{release=resolve});const reading=new Promise<void>(resolve=>{started=resolve});
 const versions=state.db!.photoVersions;const original=versions.get.bind(versions);
 const spy=vi.spyOn(versions,'get').mockImplementationOnce(async key=>{const value=await original(key as [string,string]);started();await blocked;return value;});
 try {
  const photos=data.listPhotos('account-one');await reading;
  if(next==='closed')await data.close();
  else if(next==='signed-out')await data.signOut();
  else {await login('account-two');await data.getUser();if(next==='account-one'){await login('account-one');await data.getUser();}}
  const before={...data.getStatus()};release();
  await expect(photos).rejects.toThrow('Account changed');
  expect(data.getStatus()).toEqual(before);
  if(next==='account-two')expect(await data.listPhotos('account-two')).toEqual([]);
 } finally {release();spy.mockRestore();}
});
