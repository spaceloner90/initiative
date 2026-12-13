import type { ComponentType } from 'react';
import type { CharacterData, GameSystemId } from '../domain/types';

export interface StatBlockViewProps {
  character: CharacterData;
  onRoll: (expression: string, label?: string) => void;
  /** Provided for editable Shelf & My Library creatures (omitted for read-only Reference Packs) */
  onPatchCharacter?: (patch: Partial<CharacterData>) => void;
}

export interface GameSystemPlugin {
  id: GameSystemId;
  label: string;
  badgeClass: string;
  challengePrefix: string;
  StatBlockView: ComponentType<StatBlockViewProps>;
}
