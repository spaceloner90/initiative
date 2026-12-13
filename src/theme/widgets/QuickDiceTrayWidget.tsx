import { useTrackerStore } from '../../state/useTrackerStore';
import { useTheme } from '../useTheme';

const POLYHEDRAL_DICE = [
  { label: 'd4', expr: '1d4' },
  { label: 'd6', expr: '1d6' },
  { label: 'd8', expr: '1d8' },
  { label: 'd10', expr: '1d10' },
  { label: 'd12', expr: '1d12' },
  { label: 'd20', expr: '1d20' },
  { label: 'd100', expr: '1d100' },
] as const;

/**
 * Optional, swappable quick polyhedral dice strip for the Combat Log.
 * Pure consumer of executeRollExpression — zero store coupling.
 */
export function QuickDiceTrayWidget() {
  const { widgetsEnabled } = useTheme();
  const executeRollExpression = useTrackerStore((s) => s.executeRollExpression);

  if (!widgetsEnabled) return null;

  return (
    <div
      aria-label="Quick polyhedral dice"
      className="flex items-center gap-1 overflow-x-auto"
    >
      {POLYHEDRAL_DICE.map((die) => (
        <button
          key={die.label}
          type="button"
          onClick={() => executeRollExpression(die.expr, true, `Quick ${die.label}`)}
          title={`Roll ${die.expr}`}
          className="px-2 py-0.5 rounded bg-gray-700/80 hover:bg-indigo-600 text-gray-200 hover:text-white font-mono text-[11px] font-bold transition-colors cursor-pointer flex-shrink-0"
        >
          {die.label}
        </button>
      ))}
    </div>
  );
}
