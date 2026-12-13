import { getTrackerDB } from './db';

const INDEXEDDB_PREFIX = 'indexeddb://';

/**
 * In-memory ObjectURL cache to avoid creating duplicate blob URLs on re-renders
 * and to guarantee proper URL.revokeObjectURL() cleanup on deletion or clear.
 */
const objectUrlCache = new Map<string, string>();

export function isIndexedDbImageKey(key: string): boolean {
  return key.startsWith(INDEXEDDB_PREFIX);
}

export async function saveImageBlob(blob: Blob): Promise<string> {
  const id = `${INDEXEDDB_PREFIX}${crypto.randomUUID()}`;
  const db = await getTrackerDB();
  await db.put('images', { id, blob });
  const url = URL.createObjectURL(blob);
  objectUrlCache.set(id, url);
  return id;
}

export async function loadImageBlob(key: string): Promise<Blob | null> {
  if (!isIndexedDbImageKey(key)) return null;
  const db = await getTrackerDB();
  const record = await db.get('images', key);
  return record?.blob ?? null;
}

export async function resolveImageUrl(key: string): Promise<string> {
  if (!key) return '';
  if (!isIndexedDbImageKey(key)) return key;

  const cached = objectUrlCache.get(key);
  if (cached) return cached;

  const blob = await loadImageBlob(key);
  if (!blob) return '';
  const url = URL.createObjectURL(blob);
  objectUrlCache.set(key, url);
  return url;
}

export async function deleteImageBlob(key: string): Promise<void> {
  if (!isIndexedDbImageKey(key)) return;
  const cached = objectUrlCache.get(key);
  if (cached) {
    URL.revokeObjectURL(cached);
    objectUrlCache.delete(key);
  }
  const db = await getTrackerDB();
  await db.delete('images', key);
}

export function revokeAllCachedImageUrls(): void {
  for (const url of objectUrlCache.values()) {
    URL.revokeObjectURL(url);
  }
  objectUrlCache.clear();
}
