import { SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Dnd5eAbilities, Pf2eStatBlockData } from '../../domain/types';
import { ClickableRollText, RollChip } from '../ClickableRollText';
import { InlineStatNumber, InlineStatText } from '../InlineStatField';
import type { StatBlockViewProps } from '../types';

const ABILITY_ORDER: Array<keyof Dnd5eAbilities> = [
  'str',
  'dex',
  'con',
  'int',
  'wis',
  'cha',
];

function formatMod(mod: number): string {
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

export function Pf2eStatBlock({
  character,
  onRoll,
  onPatchCharacter,
}: StatBlockViewProps) {
  const sb = character.statBlock as Pf2eStatBlockData | undefined;
  const canEdit = Boolean(onPatchCharacter);
  const [editNumbersMode, setEditNumbersMode] = useState(false);

  useEffect(() => {
    setEditNumbersMode(false);
  }, [character.id]);

  if (!sb || sb.system !== 'pf2e') return null;

  const skillEntries = Object.entries(sb.skills);
  const perceptionStr = formatMod(sb.perception);
  const rollWith = (expr: string, detail?: string) => {
    const prefix = character.name || 'Creature';
    onRoll(expr, detail ? `${prefix} — ${detail}` : prefix);
  };

  const patchSb = (
    sbPatch: Partial<Pf2eStatBlockData>,
    charPatch?: Partial<typeof character>,
  ) => {
    if (!onPatchCharacter) return;
    onPatchCharacter({
      ...charPatch,
      statBlock: { ...sb, ...sbPatch },
    });
  };

  return (
    <div className="bg-slate-50 border border-slate-300 rounded-lg p-4 sm:p-5 text-gray-900 space-y-3 shadow-inner">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b-2 border-slate-800 pb-1.5">
        <h3 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight uppercase truncate">
          {character.name || 'Unnamed Creature'}
        </h3>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-base sm:text-lg font-bold text-slate-800 whitespace-nowrap">
            Creature{' '}
            <InlineStatNumber
              value={sb.level}
              ariaLabel="Stat block Creature Level"
              editable={canEdit}
              inputClassName="w-12"
              onCommit={(level) =>
                patchSb(
                  { level },
                  { challenge: { label: String(level), numeric: level } },
                )
              }
            />
          </span>
          {canEdit && (
            <button
              type="button"
              aria-pressed={editNumbersMode}
              onClick={() => setEditNumbersMode((v) => !v)}
              title="Toggle inline editing for roll bonuses (Perception, Abilities, Saves, Skills, Strikes)"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold border transition-colors cursor-pointer ${
                editNumbersMode
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-slate-200/80 text-slate-800 border-slate-300 hover:bg-slate-300/70'
              }`}
            >
              <SlidersHorizontal className="w-3 h-3" />
              {editNumbersMode ? 'Done' : 'Edit #s'}
            </button>
          )}
        </div>
      </div>

      {/* Traits & Rarity Badges */}
      <div className="flex flex-wrap gap-1.5">
        {sb.rarity && sb.rarity !== 'common' && (
          <span className="px-2 py-0.5 text-xs font-bold uppercase tracking-wide rounded bg-amber-700 text-white">
            {sb.rarity}
          </span>
        )}
        <span className="px-2 py-0.5 text-xs font-bold uppercase tracking-wide rounded bg-emerald-700 text-white">
          {sb.size}
        </span>
        {sb.traits.map((trait) => (
          <span
            key={trait}
            className="px-2 py-0.5 text-xs font-bold uppercase tracking-wide rounded bg-[#5c1616] text-amber-100"
          >
            {trait}
          </span>
        ))}
      </div>

      {/* Perception, Languages, Skills */}
      <div className="text-sm space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-bold">Perception</span>
          {canEdit && editNumbersMode ? (
            <InlineStatNumber
              value={sb.perception}
              ariaLabel="Perception bonus"
              editable
              formatDisplay={formatMod}
              inputClassName="w-12"
              onCommit={(perception) =>
                patchSb({ perception }, { initiativeBonus: perception })
              }
            />
          ) : (
            <RollChip
              label={perceptionStr}
              expression={`1d20${perceptionStr}`}
              onRoll={(expr) => rollWith(expr, 'Perception')}
              className="text-xs"
            />
          )}
          {sb.senses.length > 0 && (
            <span className="text-gray-700">; {sb.senses.join(', ')}</span>
          )}
        </div>

        {sb.languages.length > 0 && (
          <div>
            <span className="font-bold">Languages</span> {sb.languages.join(', ')}
          </div>
        )}

        {skillEntries.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="font-bold">Skills</span>
            {skillEntries.map(([skill, bonus]) => {
              const modStr = formatMod(bonus);
              if (canEdit && editNumbersMode) {
                return (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-0.5 bg-white border border-slate-300 rounded px-1.5 py-0.5 text-xs"
                  >
                    <span className="font-semibold text-slate-800">{skill}</span>
                    <InlineStatNumber
                      value={bonus}
                      ariaLabel={`${skill} skill bonus`}
                      editable
                      formatDisplay={formatMod}
                      inputClassName="w-11"
                      onCommit={(next) =>
                        patchSb({ skills: { ...sb.skills, [skill]: next } })
                      }
                    />
                  </span>
                );
              }
              return (
                <RollChip
                  key={skill}
                  label={`${skill} ${modStr}`}
                  expression={`1d20${modStr}`}
                  onRoll={(expr) => rollWith(expr, skill)}
                  className="text-xs"
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Ability Modifiers */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center py-2 border-y border-slate-300">
        {ABILITY_ORDER.map((abbr) => {
          const modStr = formatMod(sb.abilities[abbr]);
          return (
            <div key={abbr} className="flex flex-col items-center">
              <span className="text-xs font-bold uppercase text-slate-700">{abbr}</span>
              {canEdit && editNumbersMode ? (
                <InlineStatNumber
                  value={sb.abilities[abbr]}
                  ariaLabel={`${abbr.toUpperCase()} modifier`}
                  editable
                  formatDisplay={formatMod}
                  inputClassName="w-11"
                  className="text-xs font-mono mt-0.5"
                  onCommit={(next) =>
                    patchSb({ abilities: { ...sb.abilities, [abbr]: next } })
                  }
                />
              ) : (
                <RollChip
                  label={modStr}
                  expression={`1d20${modStr}`}
                  onRoll={(expr) => rollWith(expr, abbr.toUpperCase())}
                  className="text-xs mt-0.5"
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Defenses */}
      <div className="text-sm space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span>
            <span className="font-bold">AC</span>{' '}
            <InlineStatNumber
              value={sb.ac}
              ariaLabel="Stat block AC"
              editable={canEdit}
              className="font-medium"
              onCommit={(ac) => patchSb({ ac }, { ac })}
            />
            {sb.acDetails ? ` (${sb.acDetails})` : ''};
          </span>
          <span className="font-bold">Fort</span>
          {canEdit && editNumbersMode ? (
            <InlineStatNumber
              value={sb.saves.fortitude}
              ariaLabel="Fortitude save"
              editable
              formatDisplay={formatMod}
              inputClassName="w-11"
              onCommit={(fortitude) =>
                patchSb({ saves: { ...sb.saves, fortitude } })
              }
            />
          ) : (
            <RollChip
              label={formatMod(sb.saves.fortitude)}
              expression={`1d20${formatMod(sb.saves.fortitude)}`}
              onRoll={(expr) => rollWith(expr, 'Fortitude')}
              className="text-xs"
            />
          )}
          <span className="font-bold">Ref</span>
          {canEdit && editNumbersMode ? (
            <InlineStatNumber
              value={sb.saves.reflex}
              ariaLabel="Reflex save"
              editable
              formatDisplay={formatMod}
              inputClassName="w-11"
              onCommit={(reflex) => patchSb({ saves: { ...sb.saves, reflex } })}
            />
          ) : (
            <RollChip
              label={formatMod(sb.saves.reflex)}
              expression={`1d20${formatMod(sb.saves.reflex)}`}
              onRoll={(expr) => rollWith(expr, 'Reflex')}
              className="text-xs"
            />
          )}
          <span className="font-bold">Will</span>
          {canEdit && editNumbersMode ? (
            <InlineStatNumber
              value={sb.saves.will}
              ariaLabel="Will save"
              editable
              formatDisplay={formatMod}
              inputClassName="w-11"
              onCommit={(will) => patchSb({ saves: { ...sb.saves, will } })}
            />
          ) : (
            <RollChip
              label={formatMod(sb.saves.will)}
              expression={`1d20${formatMod(sb.saves.will)}`}
              onRoll={(expr) => rollWith(expr, 'Will')}
              className="text-xs"
            />
          )}
        </div>

        <div>
          <span className="font-bold">HP</span>{' '}
          <InlineStatNumber
            value={sb.hp}
            ariaLabel="Stat block Max HP"
            editable={canEdit}
            className="font-medium"
            onCommit={(hp) => {
              const safeHp = Math.max(1, hp);
              const keepFull = character.hp === character.totalHp;
              patchSb(
                { hp: safeHp },
                { totalHp: safeHp, ...(keepFull ? { hp: safeHp } : {}) },
              );
            }}
          />
          {sb.hpDetails ? ` (${sb.hpDetails})` : ''}
          {sb.immunities.length > 0 && (
            <>
              ; <span className="font-bold">Immunities</span> {sb.immunities.join(', ')}
            </>
          )}
          {sb.weaknesses.length > 0 && (
            <>
              ; <span className="font-bold">Weaknesses</span> {sb.weaknesses.join(', ')}
            </>
          )}
          {sb.resistances.length > 0 && (
            <>
              ; <span className="font-bold">Resistances</span> {sb.resistances.join(', ')}
            </>
          )}
        </div>

        <div>
          <span className="font-bold">Speed</span>{' '}
          <InlineStatText
            value={sb.speed}
            ariaLabel="Stat block Speed"
            editable={canEdit}
            onCommit={(speed) => patchSb({ speed })}
          />
        </div>
      </div>

      {/* Strikes */}
      {sb.strikes.length > 0 && (
        <div className="space-y-2 border-t border-slate-300 pt-2">
          <h4 className="text-base font-bold text-slate-900 uppercase tracking-wide">
            Strikes
          </h4>
          {sb.strikes.map((strike, idx) => {
            const modStr = formatMod(strike.bonus);
            return (
              <div key={`${strike.name}-${idx}`} className="text-sm leading-relaxed">
                <span className="font-bold capitalize">{strike.attackType}</span>{' '}
                <span className="font-semibold text-slate-900">{strike.name}</span>{' '}
                {canEdit && editNumbersMode ? (
                  <InlineStatNumber
                    value={strike.bonus}
                    ariaLabel={`${strike.name} attack bonus`}
                    editable
                    formatDisplay={formatMod}
                    inputClassName="w-11"
                    onCommit={(bonus) => {
                      const nextStrikes = sb.strikes.map((s, sIdx) =>
                        sIdx === idx ? { ...s, bonus } : s,
                      );
                      patchSb({ strikes: nextStrikes });
                    }}
                  />
                ) : (
                  <RollChip
                    label={modStr}
                    expression={`1d20${modStr}`}
                    onRoll={(expr) => rollWith(expr, `${strike.name} Strike`)}
                    className="text-xs"
                  />
                )}
                {strike.traits.length > 0 && (
                  <span className="text-gray-600"> ({strike.traits.join(', ')})</span>
                )}
                {strike.damage.length > 0 && (
                  <>
                    , <span className="font-semibold">Damage</span>{' '}
                    <ClickableRollText
                      text={strike.damage.join(' plus ')}
                      onRoll={(expr) => rollWith(expr, `${strike.name} Damage`)}
                    />
                  </>
                )}
                {strike.description && (
                  <div className="text-gray-700 mt-0.5 pl-3 border-l-2 border-slate-300">
                    <ClickableRollText
                      text={strike.description}
                      onRoll={(expr) => rollWith(expr, strike.name)}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Actions */}
      {sb.actions.length > 0 && (
        <div className="space-y-2 border-t border-slate-300 pt-2">
          <h4 className="text-base font-bold text-slate-900 uppercase tracking-wide">
            Actions
          </h4>
          {sb.actions.map((action, idx) => (
            <p key={`${action.name}-${idx}`} className="text-sm leading-relaxed">
              <span className="font-bold text-slate-900">{action.name}</span>{' '}
              {action.actionCost && (
                <span className="inline-block text-xs font-mono font-bold px-1.5 py-0.5 rounded bg-slate-800 text-white mr-1">
                  {action.actionCost}
                </span>
              )}
              <ClickableRollText
                text={action.description}
                onRoll={(expr) => rollWith(expr, action.name)}
              />
            </p>
          ))}
        </div>
      )}

      {/* Passive Traits & Abilities */}
      {sb.passives.length > 0 && (
        <div className="space-y-2 border-t border-slate-300 pt-2">
          <h4 className="text-base font-bold text-slate-900 uppercase tracking-wide">
            Abilities
          </h4>
          {sb.passives.map((item, idx) => (
            <p key={`${item.name}-${idx}`} className="text-sm leading-relaxed">
              <span className="font-bold text-slate-900">{item.name}.</span>{' '}
              <ClickableRollText
                text={item.description}
                onRoll={(expr) => rollWith(expr, item.name)}
              />
            </p>
          ))}
        </div>
      )}

      {/* Spellcasting */}
      {sb.spellcasting.map((entry, idx) => (
        <div key={`${entry.name}-${idx}`} className="space-y-1.5 border-t border-slate-300 pt-2">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-base font-bold text-slate-900 uppercase tracking-wide">
              {entry.name}
            </h4>
            {entry.dc != null && (
              <span className="text-xs font-semibold bg-slate-200 px-1.5 py-0.5 rounded">
                DC {entry.dc}
              </span>
            )}
            {entry.attack != null && (
              <RollChip
                label={`Attack ${formatMod(entry.attack)}`}
                expression={`1d20${formatMod(entry.attack)}`}
                onRoll={(expr) => rollWith(expr, `${entry.name} Attack`)}
                className="text-xs"
              />
            )}
          </div>
          {entry.spells.map((spell, sIdx) => (
            <details key={`${spell.name}-${sIdx}`} className="text-sm bg-white rounded border border-slate-200 px-2.5 py-1.5">
              <summary className="cursor-pointer font-semibold text-slate-900">
                {spell.name}{' '}
                <span className="text-xs font-normal text-slate-500">
                  (Rank {spell.level}
                  {spell.time ? ` • Cast ${spell.time}` : ''}
                  {spell.range ? ` • ${spell.range}` : ''})
                </span>
              </summary>
              {spell.description && (
                <div className="mt-1.5 text-gray-700 leading-relaxed">
                  <ClickableRollText
                    text={spell.description}
                    onRoll={(expr) => rollWith(expr, spell.name)}
                  />
                </div>
              )}
            </details>
          ))}
        </div>
      ))}

      {/* Equipment */}
      {sb.equipment.length > 0 && (
        <div className="space-y-1 border-t border-slate-300 pt-2">
          <h4 className="text-base font-bold text-slate-900 uppercase tracking-wide">
            Equipment
          </h4>
          <p className="text-sm text-gray-800">
            {sb.equipment.map((eq) => eq.name).join(', ')}
          </p>
        </div>
      )}

      {/* Public Notes / Lore */}
      {sb.publicNotes && (
        <div className="border-t border-slate-300 pt-2 text-xs text-gray-600 leading-relaxed">
          <ClickableRollText
            text={sb.publicNotes}
            onRoll={(expr) => rollWith(expr, 'Notes')}
          />
        </div>
      )}
    </div>
  );
}
