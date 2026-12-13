import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { CharacterData, LogEntry } from '../domain/types';

export interface PersistedMeta {
  shelfOrder: string[];
  compendiumOrder: string[];
  turnNumber: number;
  isHpHidden: boolean;
  isLogOpen: boolean;
  zoom: number;
  logs: LogEntry[];
}

interface TrackerDBSchema extends DBSchema {
  meta: {
    key: string;
    value: PersistedMeta;
  };
  characters: {
    key: string;
    value: CharacterData;
  };
  images: {
    key: string;
    value: { id: string; blob: Blob };
  };
}

const DB_NAME = 'initiative-tracker-v2';
const DB_VERSION = 1;
const META_KEY = 'app-state';

let dbPromise: Promise<IDBPDatabase<TrackerDBSchema>> | null = null;

export function getTrackerDB(): Promise<IDBPDatabase<TrackerDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<TrackerDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta');
        }
        if (!db.objectStoreNames.contains('characters')) {
          db.createObjectStore('characters', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('images')) {
          db.createObjectStore('images', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function loadPersistedState(): Promise<{
  meta: PersistedMeta | null;
  characters: Record<string, CharacterData>;
}> {
  const db = await getTrackerDB();
  const [meta, allChars] = await Promise.all([
    db.get('meta', META_KEY),
    db.getAll('characters'),
  ]);

  const characters: Record<string, CharacterData> = {};
  for (const char of allChars) {
    characters[char.id] = char;
  }
  return { meta: meta ?? null, characters };
}

export async function savePersistedMeta(meta: PersistedMeta): Promise<void> {
  const db = await getTrackerDB();
  await db.put('meta', meta, META_KEY);
}

export async function putCharacter(char: CharacterData): Promise<void> {
  const db = await getTrackerDB();
  await db.put('characters', char);
}

export async function putCharactersBulk(chars: CharacterData[]): Promise<void> {
  if (chars.length === 0) return;
  const db = await getTrackerDB();
  const tx = db.transaction('characters', 'readwrite');
  for (const char of chars) {
    tx.store.put(char);
  }
  await tx.done;
}

export async function deleteCharactersBulk(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const db = await getTrackerDB();
  const tx = db.transaction('characters', 'readwrite');
  for (const id of ids) {
    tx.store.delete(id);
  }
  await tx.done;
}

export async function clearAllStorage(): Promise<void> {
  const db = await getTrackerDB();
  const tx = db.transaction(['meta', 'characters', 'images'], 'readwrite');
  await Promise.all([
    tx.objectStore('meta').clear(),
    tx.objectStore('characters').clear(),
    tx.objectStore('images').clear(),
    tx.done,
  ]);
}
