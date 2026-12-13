import { ClickableRollText } from '../ClickableRollText';
import type { StatBlockViewProps } from '../types';

export function CustomNotesView({ character, onRoll }: StatBlockViewProps) {
  if (!character.notes.trim()) {
    return (
      <p className="text-sm italic text-gray-500">
        No notes yet. Click &ldquo;Edit Notes&rdquo; to add notes or dice formulas (e.g.
        1d20+4, 2d6+3).
      </p>
    );
  }

  return (
    <div className="text-sm leading-relaxed text-gray-800 whitespace-pre-wrap">
      <ClickableRollText text={character.notes} onRoll={onRoll} />
    </div>
  );
}
