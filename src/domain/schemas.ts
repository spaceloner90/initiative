import { z } from 'zod';
import { parseChallengeOrDefault } from './challenge';
import type { CharacterData, CompendiumManifest } from './types';
import { COLOR_PALETTE } from './types';

const namedFeatureSchema = z.object({
  name: z.string(),
  description: z.string(),
});

const abilitiesSchema = z.object({
  str: z.number(),
  dex: z.number(),
  con: z.number(),
  int: z.number(),
  wis: z.number(),
  cha: z.number(),
});

const dnd5eSpellcastingBlockSchema = z.object({
  name: z.string(),
  header: z.string().default(''),
  footer: z.string().optional(),
  groups: z
    .array(
      z.object({
        label: z.string(),
        spells: z.array(z.object({ name: z.string(), slug: z.string() })),
      }),
    )
    .default([]),
});

export const dnd5eSpellDetailsSchema = z.object({
  name: z.string(),
  level: z.number(),
  school: z.string().default(''),
  castingTime: z.string().default(''),
  range: z.string().default(''),
  components: z.string().default(''),
  duration: z.string().default(''),
  concentration: z.boolean().default(false),
  ritual: z.boolean().default(false),
  description: z.string(),
  higherLevel: z.string().optional(),
});

export const dnd5eSpellBookSchema = z.object({
  format: z.string().optional(),
  schemaVersion: z.number().optional(),
  spells: z.record(z.string(), dnd5eSpellDetailsSchema),
});

export const dnd5eStatBlockSchema = z.object({
  system: z.literal('dnd5e'),
  size: z.string(),
  type: z.string(),
  subtype: z.string().default(''),
  alignment: z.string(),
  ac: z.number(),
  hp: z.number(),
  hitDice: z.string().default(''),
  speed: z.string(),
  abilities: abilitiesSchema,
  saves: z.record(z.string(), z.number()).default({}),
  skills: z.record(z.string(), z.number()).default({}),
  damageVulnerabilities: z.string().default(''),
  damageResistances: z.string().default(''),
  damageImmunities: z.string().default(''),
  conditionImmunities: z.string().default(''),
  senses: z.string().default(''),
  languages: z.string().default(''),
  xp: z.number().default(0),
  proficiencyBonus: z.number().default(2),
  traits: z.array(namedFeatureSchema).default([]),
  spellcasting: z.array(dnd5eSpellcastingBlockSchema).default([]),
  actions: z.array(namedFeatureSchema).default([]),
  reactions: z.array(namedFeatureSchema).default([]),
  legendaryActions: z.array(namedFeatureSchema).default([]),
});

export const pf2eStatBlockSchema = z.object({
  system: z.literal('pf2e'),
  level: z.number(),
  size: z.string(),
  rarity: z.string().default('common'),
  traits: z.array(z.string()).default([]),
  ac: z.number(),
  acDetails: z.string().default(''),
  hp: z.number(),
  hpDetails: z.string().default(''),
  perception: z.number(),
  senses: z.array(z.string()).default([]),
  speed: z.string(),
  abilities: abilitiesSchema,
  saves: z.object({
    fortitude: z.number(),
    reflex: z.number(),
    will: z.number(),
  }),
  skills: z.record(z.string(), z.number()).default({}),
  languages: z.array(z.string()).default([]),
  immunities: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  resistances: z.array(z.string()).default([]),
  passives: z.array(namedFeatureSchema).default([]),
  strikes: z
    .array(
      z.object({
        name: z.string(),
        attackType: z.enum(['melee', 'ranged']),
        bonus: z.number(),
        damage: z.array(z.string()).default([]),
        traits: z.array(z.string()).default([]),
        description: z.string().default(''),
      }),
    )
    .default([]),
  actions: z
    .array(
      z.object({
        name: z.string(),
        actionCost: z.string().default(''),
        description: z.string().default(''),
      }),
    )
    .default([]),
  spellcasting: z
    .array(
      z.object({
        name: z.string(),
        dc: z.number().nullable().optional(),
        attack: z.number().nullable().optional(),
        spells: z
          .array(
            z.object({
              name: z.string(),
              level: z.number(),
              time: z.string().default(''),
              range: z.string().default(''),
              target: z.string().default(''),
              description: z.string().default(''),
            }),
          )
          .default([]),
      }),
    )
    .default([]),
  equipment: z.array(namedFeatureSchema).default([]),
  publicNotes: z.string().default(''),
});

export const statBlockSchema = z.discriminatedUnion('system', [
  dnd5eStatBlockSchema,
  pf2eStatBlockSchema,
]);

const challengeFieldSchema = z.union([
  z.object({ label: z.string(), numeric: z.number() }),
  z.string(),
  z.number(),
]);

export const rawCompendiumEntrySchema = z.object({
  id: z.string().optional(),
  system: z.enum(['dnd5e', 'pf2e', 'custom']).optional(),
  name: z.string().default('Unnamed Character'),
  hp: z.coerce.number().default(10),
  totalHp: z.coerce.number().optional(),
  ac: z.coerce.number().optional(),
  initiative: z.coerce.number().default(0),
  initiativeBonus: z.coerce.number().default(0),
  statuses: z.array(z.string()).default([]),
  bgColor: z.string().optional(),
  bgImageKey: z.string().optional(),
  imageUrl: z.string().optional(),
  challenge: challengeFieldSchema.optional(),
  statBlock: statBlockSchema.optional(),
  notes: z.string().default(''),
});

export const SCHEMA_VERSION = 1;

export const rawCompendiumListSchema = z.array(rawCompendiumEntrySchema);

export const versionedPackEnvelopeSchema = z.object({
  format: z.string().optional(),
  schemaVersion: z.number().optional(),
  packId: z.string().optional(),
  name: z.string().optional(),
  system: z.enum(['dnd5e', 'pf2e', 'custom']).optional(),
  generatedAt: z.string().optional(),
  exportedAt: z.string().optional(),
  count: z.number().optional(),
  entries: rawCompendiumListSchema,
});

export const compendiumPayloadSchema = z.union([
  versionedPackEnvelopeSchema,
  rawCompendiumListSchema,
]);

export function extractRawCompendiumEntries(
  payload: unknown,
): Array<z.infer<typeof rawCompendiumEntrySchema>> {
  const parsed = compendiumPayloadSchema.parse(payload);
  return Array.isArray(parsed) ? parsed : parsed.entries;
}

export const compendiumManifestSchema = z.object({
  format: z.string().optional(),
  schemaVersion: z.number().optional(),
  version: z.number().optional(),
  generatedAt: z.string().optional(),
  packs: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      shortLabel: z.string(),
      system: z.enum(['dnd5e', 'pf2e', 'custom']),
      file: z.string(),
      count: z.number(),
    }),
  ),
}) satisfies z.ZodType<CompendiumManifest>;

let paletteCounter = 0;

export function nextPaletteColor(): string {
  const color = COLOR_PALETTE[paletteCounter % COLOR_PALETTE.length];
  paletteCounter += 1;
  return color;
}

export function normalizeEntryToCharacter(
  raw: z.infer<typeof rawCompendiumEntrySchema>,
  overrideId?: string,
): CharacterData {
  const hp = Math.round(raw.hp);
  const totalHp = raw.totalHp !== undefined ? Math.round(raw.totalHp) : hp;
  const challenge =
    raw.challenge && typeof raw.challenge === 'object'
      ? raw.challenge
      : parseChallengeOrDefault(raw.challenge);

  const system = raw.system ?? raw.statBlock?.system ?? 'custom';
  const bgColor =
    raw.bgColor && (COLOR_PALETTE as readonly string[]).includes(raw.bgColor)
      ? raw.bgColor
      : nextPaletteColor();

  return {
    id: overrideId ?? `char-${crypto.randomUUID()}`,
    system,
    name: raw.name,
    hp,
    totalHp,
    ac: raw.ac ?? raw.statBlock?.ac,
    initiative: Math.round(raw.initiative),
    initiativeBonus: Math.round(raw.initiativeBonus),
    statuses: [...raw.statuses],
    bgColor,
    bgImageKey: raw.bgImageKey ?? raw.imageUrl ?? '',
    challenge,
    statBlock: raw.statBlock,
    notes: raw.notes,
  };
}
