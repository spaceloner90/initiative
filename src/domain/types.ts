export type GameSystemId = 'dnd5e' | 'pf2e' | 'custom';

export interface ChallengeRating {
  label: string;
  numeric: number;
}

export interface NamedFeature {
  name: string;
  description: string;
}

export interface Dnd5eAbilities {
  str: number;
  dex: number;
  con: number;
  int: number;
  wis: number;
  cha: number;
}

export interface Dnd5eSpellRef {
  name: string;
  slug: string;
}

export interface Dnd5eSpellGroup {
  label: string;
  spells: Dnd5eSpellRef[];
}

export interface Dnd5eSpellcastingBlock {
  name: string;
  header: string;
  footer?: string;
  groups: Dnd5eSpellGroup[];
}

export interface Dnd5eSpellDetails {
  name: string;
  level: number;
  school: string;
  castingTime: string;
  range: string;
  components: string;
  duration: string;
  concentration: boolean;
  ritual: boolean;
  description: string;
  higherLevel?: string;
}

export interface Dnd5eStatBlockData {
  system: 'dnd5e';
  size: string;
  type: string;
  subtype: string;
  alignment: string;
  ac: number;
  hp: number;
  hitDice: string;
  speed: string;
  abilities: Dnd5eAbilities;
  saves: Partial<Record<keyof Dnd5eAbilities, number>>;
  skills: Record<string, number>;
  damageVulnerabilities: string;
  damageResistances: string;
  damageImmunities: string;
  conditionImmunities: string;
  senses: string;
  languages: string;
  xp: number;
  proficiencyBonus: number;
  traits: NamedFeature[];
  spellcasting?: Dnd5eSpellcastingBlock[];
  actions: NamedFeature[];
  reactions: NamedFeature[];
  legendaryActions: NamedFeature[];
}

export interface Pf2eStrike {
  name: string;
  attackType: 'melee' | 'ranged';
  bonus: number;
  damage: string[];
  traits: string[];
  description: string;
}

export interface Pf2eAction {
  name: string;
  actionCost: string;
  description: string;
}

export interface Pf2eSpell {
  name: string;
  level: number;
  time: string;
  range: string;
  target: string;
  description: string;
}

export interface Pf2eSpellcastingEntry {
  name: string;
  dc?: number | null;
  attack?: number | null;
  spells: Pf2eSpell[];
}

export interface Pf2eStatBlockData {
  system: 'pf2e';
  level: number;
  size: string;
  rarity: string;
  traits: string[];
  ac: number;
  acDetails: string;
  hp: number;
  hpDetails: string;
  perception: number;
  senses: string[];
  speed: string;
  abilities: Dnd5eAbilities;
  saves: {
    fortitude: number;
    reflex: number;
    will: number;
  };
  skills: Record<string, number>;
  languages: string[];
  immunities: string[];
  weaknesses: string[];
  resistances: string[];
  passives: NamedFeature[];
  strikes: Pf2eStrike[];
  actions: Pf2eAction[];
  spellcasting: Pf2eSpellcastingEntry[];
  equipment: NamedFeature[];
  publicNotes: string;
}

export type StatBlockData = Dnd5eStatBlockData | Pf2eStatBlockData;

export interface CharacterData {
  id: string;
  system: GameSystemId;
  name: string;
  hp: number;
  totalHp: number;
  ac?: number;
  initiative: number;
  initiativeBonus: number;
  statuses: string[];
  bgColor: string;
  bgImageKey: string;
  challenge: ChallengeRating;
  statBlock?: StatBlockData;
  notes: string;
}

export interface TurnMarkerData {
  id: string;
  turn: number;
}

export interface CompendiumPackMeta {
  id: string;
  name: string;
  shortLabel: string;
  system: GameSystemId;
  file: string;
  count: number;
}

export interface CompendiumManifest {
  format?: string;
  schemaVersion?: number;
  version?: number;
  generatedAt?: string;
  packs: CompendiumPackMeta[];
}

export interface ReferencePackData {
  meta: CompendiumPackMeta;
  entries: CharacterData[];
}

export interface LogRollEntry {
  expression: string;
  total: number;
  label?: string;
  breakdown?: string;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  kind: 'text' | 'roll' | 'initiative' | 'system' | 'error';
  message: string;
  roll?: LogRollEntry;
  initiativeLines?: Array<{
    name: string;
    total: number;
    roll: number;
    bonus: number;
  }>;
  tieNote?: boolean;
}

export type ContainerZone = 'shelf' | 'compendium' | 'reference';
export type MobileTab = 'tracker' | 'details' | 'compendium' | 'log';

export const COLOR_PALETTE = [
  'bg-red-500',
  'bg-orange-500',
  'bg-amber-500',
  'bg-yellow-500',
  'bg-lime-500',
  'bg-green-500',
  'bg-emerald-500',
  'bg-teal-500',
  'bg-cyan-500',
  'bg-sky-500',
  'bg-blue-500',
  'bg-indigo-500',
  'bg-violet-500',
  'bg-purple-500',
  'bg-fuchsia-500',
  'bg-pink-500',
  'bg-rose-500',
  'bg-slate-500',
] as const;

export const STATUS_SYMBOLS = [
  '☠️',
  '🔥',
  '❄️',
  '⚡️',
  '🛡️',
  '⚔️',
  '❤️‍🩹',
  '😵',
  '🤢',
  '❓',
  '💪',
  '🎯',
] as const;

export const TURN_MARKER_ID = 'turn-marker-main';
