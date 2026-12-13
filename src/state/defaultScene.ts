import type { CharacterData, Dnd5eStatBlockData } from '../domain/types';
import { COLOR_PALETTE, TURN_MARKER_ID } from '../domain/types';

const GOBLIN_IMAGE_URL =
  'https://www.dndbeyond.com/avatars/thumbnails/30783/955/1000/1000/638062024584880857.png';
const HECTOR_IMAGE_URL =
  'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQg4hykDiVWaLpgPyX2boVONNK76mugungN3A&s';

const GOBLIN_STAT_BLOCK: Dnd5eStatBlockData = {
  system: 'dnd5e',
  size: 'Small',
  type: 'humanoid',
  subtype: 'goblinoid',
  alignment: 'neutral evil',
  ac: 15,
  hp: 7,
  hitDice: '2d6',
  speed: '30 ft.',
  abilities: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 },
  saves: {},
  skills: { Stealth: 6 },
  damageVulnerabilities: '',
  damageResistances: '',
  damageImmunities: '',
  conditionImmunities: '',
  senses: 'darkvision 60 ft., passive Perception 9',
  languages: 'Common, Goblin',
  xp: 50,
  proficiencyBonus: 2,
  traits: [
    {
      name: 'Nimble Escape',
      description:
        'The goblin can take the Disengage or Hide action as a bonus action on each of its turns.',
    },
  ],
  actions: [
    {
      name: 'Scimitar',
      description:
        'Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 5 (1d6 + 2) slashing damage.',
    },
    {
      name: 'Shortbow',
      description:
        'Ranged Weapon Attack: +4 to hit, range 80/320 ft., one target. Hit: 5 (1d6 + 2) piercing damage.',
    },
  ],
  reactions: [],
  legendaryActions: [],
};

export function createDefaultScene(): {
  characters: Record<string, CharacterData>;
  shelfOrder: string[];
  compendiumOrder: string[];
} {
  const g1: CharacterData = {
    id: `char-${crypto.randomUUID()}`,
    system: 'dnd5e',
    name: 'Goblin 1',
    hp: 7,
    totalHp: 7,
    ac: 15,
    initiative: 16,
    initiativeBonus: 2,
    statuses: [],
    bgColor: COLOR_PALETTE[0],
    bgImageKey: GOBLIN_IMAGE_URL,
    challenge: { label: '1/4', numeric: 0.25 },
    statBlock: GOBLIN_STAT_BLOCK,
    notes: '',
  };

  const g2: CharacterData = {
    ...g1,
    id: `char-${crypto.randomUUID()}`,
    name: 'Goblin 2',
    initiative: 14,
    bgColor: COLOR_PALETTE[1],
  };

  const g3: CharacterData = {
    ...g1,
    id: `char-${crypto.randomUUID()}`,
    name: 'Goblin 3',
    hp: 4,
    initiative: 9,
    statuses: ['❤️‍🩹'],
    bgColor: COLOR_PALETTE[2],
  };

  const hector: CharacterData = {
    id: `char-${crypto.randomUUID()}`,
    system: 'custom',
    name: 'Hector the Well-Endowed',
    hp: 18,
    totalHp: 18,
    initiative: 5,
    initiativeBonus: -1,
    statuses: ['⚡️'],
    bgColor: COLOR_PALETTE[3],
    bgImageKey: HECTOR_IMAGE_URL,
    challenge: { label: '1', numeric: 1 },
    notes: 'Heroic adventurer ready for action.',
  };

  const goblinCompendium: CharacterData = {
    ...g1,
    id: `char-${crypto.randomUUID()}`,
    name: 'Goblin',
    initiative: 0,
    bgColor: COLOR_PALETTE[4],
  };

  return {
    characters: {
      [g1.id]: g1,
      [g2.id]: g2,
      [g3.id]: g3,
      [hector.id]: hector,
      [goblinCompendium.id]: goblinCompendium,
    },
    shelfOrder: [TURN_MARKER_ID, g1.id, g2.id, g3.id, hector.id],
    compendiumOrder: [goblinCompendium.id],
  };
}
