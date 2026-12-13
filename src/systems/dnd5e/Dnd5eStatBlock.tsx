import { SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  Dnd5eAbilities,
  Dnd5eSpellcastingBlock,
  Dnd5eSpellDetails,
  Dnd5eStatBlockData,
} from '../../domain/types';
import { getCachedDnd5eSpells, loadDnd5eSpells } from '../../storage/dnd5eSpellBook';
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

function abilityMod(score: number): number {
  return Math.floor((score - 10) / 2);
}

function formatSpellLevel(level: number): string {
  if (level === 0) return 'Cantrip';
  if (level === 1) return '1st-lvl';
  if (level === 2) return '2nd-lvl';
  if (level === 3) return '3rd-lvl';
  return `${level}th-lvl`;
}

export function Dnd5eStatBlock({
  character,
  onRoll,
  onPatchCharacter,
}: StatBlockViewProps) {
  const sb = character.statBlock as Dnd5eStatBlockData | undefined;
  const canEdit = Boolean(onPatchCharacter);
  const [editNumbersMode, setEditNumbersMode] = useState(false);
  const hasSpellcasting = Boolean(sb?.spellcasting && sb.spellcasting.length > 0);
  const [spellBook, setSpellBook] = useState<Record<string, Dnd5eSpellDetails> | null>(
    () => getCachedDnd5eSpells(),
  );

  useEffect(() => {
    setEditNumbersMode(false);
  }, [character.id]);

  useEffect(() => {
    if (!hasSpellcasting || spellBook) return;
    let cancelled = false;
    void loadDnd5eSpells().then((loaded) => {
      if (!cancelled) setSpellBook(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [hasSpellcasting, spellBook]);

  if (!sb || sb.system !== 'dnd5e') return null;

  const subtype = sb.subtype ? ` (${sb.subtype})` : '';
  const metaLine = `${sb.size} ${sb.type}${subtype}, ${sb.alignment}`;

  const saveEntries = ABILITY_ORDER.filter((key) => sb.saves[key] !== undefined).map(
    (key) => ({ key, bonus: sb.saves[key]! }),
  );
  const skillEntries = Object.entries(sb.skills);

  const rollWith = (expr: string, detail?: string) => {
    const prefix = character.name || 'Monster';
    onRoll(expr, detail ? `${prefix} — ${detail}` : prefix);
  };

  const patchSb = (
    sbPatch: Partial<Dnd5eStatBlockData>,
    charPatch?: Partial<typeof character>,
  ) => {
    if (!onPatchCharacter) return;
    onPatchCharacter({
      ...charPatch,
      statBlock: { ...sb, ...sbPatch },
    });
  };

  return (
    <div className="bg-[#fdf8ee] border border-amber-200 rounded-lg p-4 sm:p-5 text-gray-900 space-y-3 shadow-inner">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-xl sm:text-2xl font-bold text-[#822000] tracking-tight leading-tight">
            {character.name || 'Unnamed Monster'}
          </h3>
          <p className="text-sm italic text-gray-700 capitalize">{metaLine}</p>
        </div>
        {canEdit && (
          <button
            type="button"
            aria-pressed={editNumbersMode}
            onClick={() => setEditNumbersMode((v) => !v)}
            title="Toggle inline editing for roll bonuses (saves & skills)"
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold border transition-colors cursor-pointer flex-shrink-0 ${
              editNumbersMode
                ? 'bg-[#822000] text-white border-[#822000]'
                : 'bg-amber-100/70 text-[#822000] border-amber-300 hover:bg-amber-200/70'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" />
            {editNumbersMode ? 'Done' : 'Edit #s'}
          </button>
        )}
      </div>

      <div className="stat-divider-5e" />

      {/* Core Attributes */}
      <div className="text-sm space-y-1 text-[#822000]">
        <div>
          <span className="font-bold">Armor Class</span>{' '}
          <InlineStatNumber
            value={sb.ac}
            ariaLabel="Stat block AC"
            editable={canEdit}
            className="text-gray-900 font-medium"
            onCommit={(ac) => patchSb({ ac }, { ac })}
          />
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-bold">Hit Points</span>
          <InlineStatNumber
            value={sb.hp}
            ariaLabel="Stat block Max HP"
            editable={canEdit}
            className="text-gray-900 font-medium"
            onCommit={(hp) => {
              const safeHp = Math.max(1, hp);
              const keepFull = character.hp === character.totalHp;
              patchSb(
                { hp: safeHp },
                { totalHp: safeHp, ...(keepFull ? { hp: safeHp } : {}) },
              );
            }}
          />
          {sb.hitDice && (
            <RollChip
              label={`(${sb.hitDice})`}
              expression={sb.hitDice.replace(/\s+/g, '')}
              onRoll={(expr) => rollWith(expr, 'Hit Dice')}
              className="text-xs"
            />
          )}
        </div>
        <div>
          <span className="font-bold">Speed</span>{' '}
          <InlineStatText
            value={sb.speed}
            ariaLabel="Stat block Speed"
            editable={canEdit}
            className="text-gray-900"
            onCommit={(speed) => patchSb({ speed })}
          />
        </div>
      </div>

      <div className="stat-divider-5e" />

      {/* Ability Scores */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center py-1">
        {ABILITY_ORDER.map((abbr) => {
          const score = sb.abilities[abbr];
          const mod = abilityMod(score);
          const modStr = formatMod(mod);
          return (
            <div key={abbr} className="flex flex-col items-center">
              <span className="text-xs font-bold uppercase text-[#822000]">{abbr}</span>
              <InlineStatNumber
                value={score}
                ariaLabel={`Stat block ${abbr.toUpperCase()} score`}
                editable={canEdit}
                className="text-sm font-medium text-gray-900"
                inputClassName="w-12"
                onCommit={(nextScore) =>
                  patchSb({
                    abilities: { ...sb.abilities, [abbr]: nextScore },
                  })
                }
              />
              <RollChip
                label={`(${modStr})`}
                expression={`1d20${modStr}`}
                onRoll={(expr) => rollWith(expr, `${abbr.toUpperCase()} check`)}
                className="text-xs mt-0.5"
              />
            </div>
          );
        })}
      </div>

      <div className="stat-divider-5e" />

      {/* Tidbits */}
      <div className="text-sm space-y-1 text-[#822000]">
        {saveEntries.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="font-bold">Saving Throws</span>
            {saveEntries.map(({ key, bonus }) => {
              const modStr = formatMod(bonus);
              if (canEdit && editNumbersMode) {
                return (
                  <span
                    key={key}
                    className="inline-flex items-center gap-0.5 bg-white border border-amber-300 rounded px-1.5 py-0.5 text-xs text-gray-900"
                  >
                    <span className="font-semibold uppercase text-[#822000]">{key}</span>
                    <InlineStatNumber
                      value={bonus}
                      ariaLabel={`${key.toUpperCase()} save bonus`}
                      editable
                      formatDisplay={formatMod}
                      inputClassName="w-11"
                      onCommit={(next) =>
                        patchSb({ saves: { ...sb.saves, [key]: next } })
                      }
                    />
                  </span>
                );
              }
              return (
                <RollChip
                  key={key}
                  label={`${key.toUpperCase()} ${modStr}`}
                  expression={`1d20${modStr}`}
                  onRoll={(expr) => rollWith(expr, `${key.toUpperCase()} save`)}
                  className="text-xs"
                />
              );
            })}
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
                    className="inline-flex items-center gap-0.5 bg-white border border-amber-300 rounded px-1.5 py-0.5 text-xs text-gray-900"
                  >
                    <span className="font-semibold text-[#822000]">{skill}</span>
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

        {sb.damageVulnerabilities && (
          <div>
            <span className="font-bold">Damage Vulnerabilities</span>{' '}
            <span className="text-gray-900">{sb.damageVulnerabilities}</span>
          </div>
        )}
        {sb.damageResistances && (
          <div>
            <span className="font-bold">Damage Resistances</span>{' '}
            <span className="text-gray-900">{sb.damageResistances}</span>
          </div>
        )}
        {sb.damageImmunities && (
          <div>
            <span className="font-bold">Damage Immunities</span>{' '}
            <span className="text-gray-900">{sb.damageImmunities}</span>
          </div>
        )}
        {sb.conditionImmunities && (
          <div>
            <span className="font-bold">Condition Immunities</span>{' '}
            <span className="text-gray-900">{sb.conditionImmunities}</span>
          </div>
        )}
        {sb.senses && (
          <div>
            <span className="font-bold">Senses</span>{' '}
            <span className="text-gray-900">{sb.senses}</span>
          </div>
        )}
        {sb.languages && (
          <div>
            <span className="font-bold">Languages</span>{' '}
            <span className="text-gray-900">{sb.languages}</span>
          </div>
        )}

        <div className="flex flex-wrap gap-6 pt-0.5">
          <div>
            <span className="font-bold">Challenge</span>{' '}
            <span className="text-gray-900">
              {character.challenge.label || '0'} ({sb.xp.toLocaleString()} XP)
            </span>
          </div>
          <div>
            <span className="font-bold">Proficiency Bonus</span>{' '}
            <span className="text-gray-900">+{sb.proficiencyBonus}</span>
          </div>
        </div>
      </div>

      <div className="stat-divider-5e" />

      {/* Traits, Spellcasting, Actions, Reactions, Legendary Actions */}
      <FeatureSection title="Traits" items={sb.traits} italicNames onRoll={rollWith} />
      {sb.spellcasting && sb.spellcasting.length > 0 && (
        <SpellcastingSection
          blocks={sb.spellcasting}
          spellBook={spellBook}
          onRoll={rollWith}
        />
      )}
      <FeatureSection title="Actions" items={sb.actions} onRoll={rollWith} />
      <FeatureSection title="Reactions" items={sb.reactions} onRoll={rollWith} />
      <FeatureSection
        title="Legendary Actions"
        items={sb.legendaryActions}
        onRoll={rollWith}
      />
    </div>
  );
}

function SpellcastingSection({
  blocks,
  spellBook,
  onRoll,
}: {
  blocks: Dnd5eSpellcastingBlock[];
  spellBook: Record<string, Dnd5eSpellDetails> | null;
  onRoll: (expr: string, label?: string) => void;
}) {
  return (
    <div className="space-y-3 pt-1">
      {blocks.map((block, bIdx) => (
        <div key={`${block.name}-${bIdx}`} className="space-y-2">
          <h4 className="text-lg font-bold text-[#822000] border-b border-[#822000]/50 pb-0.5">
            {block.name}
          </h4>
          {block.header && (
            <p className="text-sm leading-relaxed text-gray-800">
              <ClickableRollText text={block.header} onRoll={onRoll} />
            </p>
          )}

          <div className="space-y-2">
            {block.groups.map((group, gIdx) => (
              <div key={`${group.label}-${gIdx}`} className="space-y-1">
                <div className="text-xs font-bold uppercase tracking-wide text-[#822000]">
                  {group.label}
                </div>
                <div className="space-y-1">
                  {group.spells.map((spellRef, sIdx) => {
                    const details = spellBook?.[spellRef.slug];
                    if (!details) {
                      return (
                        <div
                          key={`${spellRef.slug}-${sIdx}`}
                          className="text-sm bg-white/70 rounded border border-amber-200 px-2.5 py-1 text-gray-800 capitalize"
                        >
                          {spellRef.name}
                        </div>
                      );
                    }
                    return (
                      <details
                        key={`${spellRef.slug}-${sIdx}`}
                        className="text-sm bg-white rounded border border-amber-200 px-2.5 py-1.5"
                      >
                        <summary className="cursor-pointer font-semibold text-gray-900">
                          <span className="capitalize">{spellRef.name}</span>{' '}
                          <span className="text-xs font-normal text-gray-500">
                            ({formatSpellLevel(details.level)} {details.school}
                            {details.castingTime ? ` • ${details.castingTime}` : ''}
                            {details.range ? ` • ${details.range}` : ''}
                            {details.concentration ? ' • Conc.' : ''})
                          </span>
                        </summary>
                        <div className="mt-1.5 space-y-1.5 text-xs text-gray-700 leading-relaxed border-t border-amber-100 pt-1.5">
                          <div className="text-[11px] text-gray-500 flex flex-wrap gap-x-3 gap-y-0.5">
                            {details.components && (
                              <span>
                                <strong>Components:</strong> {details.components}
                              </span>
                            )}
                            {details.duration && (
                              <span>
                                <strong>Duration:</strong> {details.duration}
                              </span>
                            )}
                            {details.ritual && (
                              <span className="font-semibold text-amber-800">Ritual</span>
                            )}
                          </div>
                          <div className="text-sm text-gray-800">
                            <ClickableRollText
                              text={details.description}
                              onRoll={(expr) => onRoll(expr, details.name)}
                            />
                          </div>
                          {details.higherLevel && (
                            <div className="text-xs text-gray-700 italic">
                              <strong className="not-italic">At Higher Levels:</strong>{' '}
                              <ClickableRollText
                                text={details.higherLevel}
                                onRoll={(expr) => onRoll(expr, `${details.name} (Upcast)`)}
                              />
                            </div>
                          )}
                        </div>
                      </details>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {block.footer && (
            <p className="text-xs italic text-gray-600">{block.footer}</p>
          )}
        </div>
      ))}
    </div>
  );
}

function FeatureSection({
  title,
  items,
  italicNames = false,
  onRoll,
}: {
  title: string;
  items: Array<{ name: string; description: string }>;
  italicNames?: boolean;
  onRoll: (expr: string, label?: string) => void;
}) {
  if (!items || items.length === 0) return null;
  return (
    <div className="space-y-2 pt-1">
      <h4 className="text-lg font-bold text-[#822000] border-b border-[#822000]/50 pb-0.5">
        {title}
      </h4>
      {items.map((item, idx) => (
        <p key={`${item.name}-${idx}`} className="text-sm leading-relaxed text-gray-800">
          <span className={`font-bold text-gray-950 ${italicNames ? 'italic' : ''}`}>
            {item.name}.
          </span>{' '}
          <ClickableRollText
            text={item.description}
            onRoll={(expr) => onRoll(expr, item.name)}
          />
        </p>
      ))}
    </div>
  );
}
