import type { GameSystemId } from '../domain/types';
import { CustomNotesView } from './custom/CustomNotesView';
import { Dnd5eStatBlock } from './dnd5e/Dnd5eStatBlock';
import { Pf2eStatBlock } from './pf2e/Pf2eStatBlock';
import type { GameSystemPlugin } from './types';

export const GAME_SYSTEMS: Record<GameSystemId, GameSystemPlugin> = {
  dnd5e: {
    id: 'dnd5e',
    label: 'D&D 5e',
    badgeClass: 'bg-red-700 text-white',
    challengePrefix: 'CR',
    StatBlockView: Dnd5eStatBlock,
  },
  pf2e: {
    id: 'pf2e',
    label: 'PF2e',
    badgeClass: 'bg-purple-700 text-white',
    challengePrefix: 'Lvl',
    StatBlockView: Pf2eStatBlock,
  },
  custom: {
    id: 'custom',
    label: 'Custom',
    badgeClass: 'bg-slate-600 text-white',
    challengePrefix: 'CR/Lvl',
    StatBlockView: CustomNotesView,
  },
};

export function getGameSystem(id: GameSystemId): GameSystemPlugin {
  return GAME_SYSTEMS[id] ?? GAME_SYSTEMS.custom;
}
