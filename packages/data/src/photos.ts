import { z } from 'zod';
import { VisionResultSchema, type PhotoJob } from '@lean/shared';

const BasePhoto = z.object({ id: z.string().min(1), imageHash: z.string().min(1),
  status: z.enum(['pending', 'analyzed', 'needs_review', 'blocked']) });
export const AttachmentSchema = z.object({ type: z.string(), size: z.number().int().nonnegative(),
  chunks: z.array(z.string().uuid()).max(2048).optional(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/).optional(), objectPath: z.string().min(1).optional(),
}).refine(value => !!value.chunks || (!!value.sha256 && !!value.objectPath), 'Attachment bytes need chunks or an immutable Storage reference');
export const PhotoPayloadSchema = BasePhoto.extend({
  hint: z.string().max(1000), createdAt: z.string().datetime(), result: VisionResultSchema.optional(),
  model: z.string().optional(), retryAfter: z.number().nonnegative().optional(), attachment: AttachmentSchema.optional(),
});
export const ChunkPayloadSchema = BasePhoto.extend({ attachmentChunk: z.literal(true),
  base64: z.string().max(160000).regex(/^[A-Za-z0-9+/]*={0,2}$/) });
export const StoredPhotoPayloadSchema = z.union([ChunkPayloadSchema, PhotoPayloadSchema]);
export type PhotoPayload = z.infer<typeof PhotoPayloadSchema>;

export async function blobBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return btoa(binary);
}

export async function blobHash(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function photoJob(payload: PhotoPayload, blob: Blob): PhotoJob {
  const { attachment: _attachment, ...job } = payload;
  // MIME is metadata, not identity; the same bytes may have another declared type.
  return { ...job, blob: blob.slice(0, blob.size, payload.attachment?.type ?? blob.type) };
}

export function decodePhoto(payload: PhotoPayload, chunks: string[]): PhotoJob {
  const binary = atob(chunks.join(''));
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  if (payload.attachment && bytes.length !== payload.attachment.size) throw new Error(`Photo ${payload.id} has incomplete attachment bytes.`);
  const { attachment, ...job } = payload;
  return { ...job, blob: new Blob([bytes], { type: attachment?.type ?? '' }) };
}
