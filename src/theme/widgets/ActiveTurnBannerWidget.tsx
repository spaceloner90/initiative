import { ChevronRight, Heart, Shield, Swords, Users } from 'lucide-react';
import { useMemo } from 'react';
import { TURN_MARKER_ID, type CharacterData } from '../../domain/types';
import { useTrackerStore } from '../../state/useTrackerStore';
import { SmartPortrait } from '../../components/common/SmartPortrait';
import { useTheme } from '../useTheme';

function getTurnQueue(
  shelfOrder: string[],
  characters: Record<string, CharacterData>,
): CharacterData[] {
  const markerIdx = shelfOrder.indexOf(TURN_MARKER_ID);
  const rotated =
    markerIdx >= 0
      ? [...shelfOrder.slice(markerIdx + 1), ...shelfOrder.slice(0, markerIdx)]
      : shelfOrder;

  const queue: CharacterData[] = [];
  for (const id of rotated) {
    if (id !== TURN_MARKER_ID && characters[id]) {
      queue.push(characters[id]);
    }
  }
  return queue;
}

/**
 * Optional, swappable Encounter Pulse & Active Turn Banner widget.
 * Pure consumer of tracker store selectors — removing it has zero side effects.
 */
export function ActiveTurnBannerWidget() {
  const { widgetsEnabled } = useTheme();
  const shelfOrder = useTrackerStore((s) => s.shelfOrder);
  const characters = useTrackerStore((s) => s.characters);
  const isHpHidden = useTrackerStore((s) => s.isHpHidden);
  const setSelection = useTrackerStore((s) => s.setSelection);
  const openInspector = useTrackerStore((s) => s.openInspector);

  const queue = useMemo(
    () => getTurnQueue(shelfOrder, characters),
    [shelfOrder, characters],
  );

  if (!widgetsEnabled || queue.length === 0) return null;

  const active = queue[0];
  const onDeck = queue.length > 1 ? queue[1] : null;
  const aliveCount = queue.filter((c) => c.hp > 0).length;
  const bloodiedCount = queue.filter(
    (c) => c.hp > 0 && c.totalHp > 0 && c.hp <= c.totalHp / 2,
  ).length;

  const hpPct =
    active.totalHp > 0
      ? Math.max(0, Math.min(100, Math.round((active.hp / active.totalHp) * 100)))
      : 100;
  const damageTaken = Math.max(0, active.totalHp - active.hp);

  const hpBarColor =
    hpPct <= 25
      ? 'bg-red-500'
      : hpPct <= 50
        ? 'bg-amber-500'
        : 'bg-emerald-500';

  return (
    <div
      data-testid="active-turn-widget"
      className="t-widget rounded-2xl border shadow-xs px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 transition-colors"
    >
      {/* Active Combatant */}
      <button
        type="button"
        onClick={() => {
          setSelection([active.id], 'shelf');
          openInspector();
        }}
        title="Inspect active turn combatant"
        className="flex items-center gap-2.5 min-w-0 text-left group cursor-pointer"
      >
        <div className="relative flex-shrink-0">
          <SmartPortrait
            imageKey={active.bgImageKey}
            alt={active.name || 'Active combatant'}
            optimizeWidth={96}
            className={`w-9 h-9 rounded-lg shadow-xs border border-black/10 ${active.bgColor}`}
            fallback={
              <div className="w-full h-full flex items-center justify-center text-white text-xs font-bold">
                {(active.name || '?').slice(0, 2).toUpperCase()}
              </div>
            }
          />
          <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="t-accent-pill inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded">
              <Swords className="w-2.5 h-2.5" />
              Active Turn
            </span>
            {active.ac !== undefined && (
              <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold opacity-75">
                <Shield className="w-3 h-3" />
                {active.ac}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="t-font-display font-bold text-sm sm:text-base truncate max-w-[160px] sm:max-w-[240px] group-hover:underline">
              {active.name || 'Unnamed'}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold opacity-80 whitespace-nowrap">
              <Heart className="w-3 h-3 text-red-500" />
              {isHpHidden ? `${damageTaken} dmg` : `${active.hp}/${active.totalHp}`}
            </span>
          </div>
          {!isHpHidden && active.totalHp > 0 && (
            <div className="w-28 h-1 bg-black/10 rounded-full overflow-hidden mt-1">
              <div
                className={`h-full ${hpBarColor} transition-all duration-300`}
                style={{ width: `${hpPct}%` }}
              />
            </div>
          )}
        </div>
      </button>

      {/* Right: On Deck + Encounter Pulse */}
      <div className="flex items-center gap-2 sm:gap-3 ml-auto text-xs">
        {onDeck && (
          <button
            type="button"
            onClick={() => {
              setSelection([onDeck.id], 'shelf');
              openInspector();
            }}
            className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg t-btn-soft border transition-colors cursor-pointer max-w-[200px]"
            title={`Up next: ${onDeck.name}`}
          >
            <span className="opacity-65 font-semibold">Next</span>
            <ChevronRight className="w-3 h-3 opacity-50 flex-shrink-0" />
            <span className="font-semibold truncate">{onDeck.name || 'Unnamed'}</span>
          </button>
        )}

        <div className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg t-panel-muted border text-[11px] font-semibold whitespace-nowrap">
          <span className="inline-flex items-center gap-1">
            <Users className="w-3.5 h-3.5 opacity-70" />
            {aliveCount === queue.length
              ? `${queue.length} active`
              : `${aliveCount}/${queue.length} up`}
          </span>
          {bloodiedCount > 0 && (
            <span className="text-amber-600 font-bold">
              &bull; {bloodiedCount} bloodied
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
