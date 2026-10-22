import Dexie, { type Table } from 'dexie';
import type { FoodProduct, LeanRecord, PhotoJob } from '@lean/shared';
import type { ServerRow } from './revisions';

export type StoredPhoto = { ownerId: string; id: string; job: PhotoJob };
export type StoredProduct = { ownerId: string; id: string; product: FoodProduct };
export type PhotoVersion = { ownerId: string; revisionId: string; job: PhotoJob };
export type QuarantinedRow = { ownerId: string; id: string; row: ServerRow; reason: string };
type Meta = { key: string; value: string };

export class LeanDB extends Dexie {
  records!: Table<LeanRecord, string>;
  photos!: Table<StoredPhoto, [string, string]>;
  products!: Table<StoredProduct, [string, string]>;
  quarantine!: Table<QuarantinedRow, [string, string]>;
  meta!: Table<Meta, string>;
  photoVersions!: Table<PhotoVersion, [string, string]>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({ records: 'id,[ownerId+kind+entityId],ownerId',
      photos: '[ownerId+id],ownerId', products: '[ownerId+id],ownerId', meta: 'key' });
    this.version(2).stores({ quarantine: '[ownerId+id],ownerId' });
    this.version(3).stores({ photoVersions: '[ownerId+revisionId],ownerId' }).upgrade(async transaction => {
      for (const photo of await transaction.table<StoredPhoto>('photos').toArray()) {
        await transaction.table('photoVersions').put({ ownerId: photo.ownerId, revisionId: `legacy:${photo.id}`, job: photo.job });
      }
      for (const cached of await transaction.table<StoredProduct>('products').toArray()) {
        await transaction.table('records').add({ id: crypto.randomUUID(), ownerId: cached.ownerId,
          kind: 'product', entityId: cached.id, deviceId: 'legacy-cache', createdAt: cached.product.updatedAt,
          baseId: null, payload: cached.product, deleted: false, synced: false });
      }
    });
  }
}
