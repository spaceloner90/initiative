import { dnd5eSpellBookSchema } from '../domain/schemas';
import type { Dnd5eSpellDetails } from '../domain/types';

let cachedSpells: Record<string, Dnd5eSpellDetails> | null = null;
let inFlightLoad: Promise<Record<string, Dnd5eSpellDetails>> | null = null;

export function getCachedDnd5eSpells(): Record<string, Dnd5eSpellDetails> | null {
  return cachedSpells;
}

export async function loadDnd5eSpells(): Promise<Record<string, Dnd5eSpellDetails>> {
  if (cachedSpells) return cachedSpells;
  if (inFlightLoad) return inFlightLoad;

  inFlightLoad = (async () => {
    try {
      const base = import.meta.env.BASE_URL ?? '/';
      const res = await fetch(`${base}compendiums/dnd_5e_spells.json`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload: unknown = await res.json();
      const parsed = dnd5eSpellBookSchema.parse(payload);
      cachedSpells = parsed.spells;
      return cachedSpells;
    } catch (err) {
      console.warn('Could not load D&D 5e spellbook:', err);
      return {};
    } finally {
      inFlightLoad = null;
    }
  })();

  return inFlightLoad;
}

export function resetDnd5eSpellCache(): void {
  cachedSpells = null;
  inFlightLoad = null;
}
