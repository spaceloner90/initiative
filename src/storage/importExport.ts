import {
  extractRawCompendiumEntries,
  normalizeEntryToCharacter,
  SCHEMA_VERSION,
} from '../domain/schemas';
import type { CharacterData } from '../domain/types';
import { isIndexedDbImageKey, loadImageBlob, saveImageBlob } from './imageStore';

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read blob'));
    reader.readAsDataURL(blob);
  });
}

export async function exportCompendiumToJson(characters: CharacterData[]): Promise<string> {
  const entries = await Promise.all(
    characters.map(async (char) => {
      let bgImageKey = char.bgImageKey;
      if (isIndexedDbImageKey(bgImageKey)) {
        const blob = await loadImageBlob(bgImageKey);
        bgImageKey = blob ? await blobToDataUrl(blob) : '';
      }
      return {
        system: char.system,
        name: char.name,
        hp: char.hp,
        totalHp: char.totalHp,
        ac: char.ac,
        initiative: char.initiative,
        initiativeBonus: char.initiativeBonus,
        statuses: char.statuses,
        bgColor: char.bgColor,
        bgImageKey,
        challenge: char.challenge,
        statBlock: char.statBlock,
        notes: char.notes,
      };
    }),
  );

  const envelope = {
    format: 'initiative-tracker-library',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    count: entries.length,
    entries,
  };

  return JSON.stringify(envelope, null, 2);
}

export async function importCompendiumFromJson(jsonText: string): Promise<CharacterData[]> {
  const trimmed = jsonText.trim();
  if (!trimmed) return [];

  const parsedUnknown: unknown = JSON.parse(trimmed);
  const validated = extractRawCompendiumEntries(parsedUnknown);

  const characters: CharacterData[] = [];
  for (const raw of validated) {
    let imageKey = raw.bgImageKey ?? raw.imageUrl ?? '';
    if (imageKey.startsWith('data:image/')) {
      try {
        const response = await fetch(imageKey);
        const blob = await response.blob();
        imageKey = await saveImageBlob(blob);
      } catch {
        imageKey = '';
      }
    }
    characters.push(
      normalizeEntryToCharacter({
        ...raw,
        bgImageKey: imageKey,
      }),
    );
  }
  return characters;
}
