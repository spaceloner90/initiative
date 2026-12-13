import type { Dnd5eAbilities, Dnd5eStatBlockData } from '../../domain/types';
import { ClickableRollText, RollChip } from '../ClickableRollText';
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

export function Dnd5eStatBlock({ character, onRoll }: StatBlockViewProps) {
  const sb = character.statBlock as Dnd5eStatBlockData | undefined;
  if (!sb || sb.system !== 'dnd5e') return null;

  const subtype = sb.subtype ? ` (${sb.subtype})` : '';
  const metaLine = `${sb.size} ${sb.type}${subtype}, ${sb.alignment}`;

  const saveEntries = ABILITY_ORDER.filter((key) => sb.saves[key] !== undefined).map(
    (key) => ({ key, bonus: sb.saves[key]! }),
  );
  const skillEntries = Object.entries(sb.skills);

  return (
    <div className="bg-[#fdf8ee] border border-amber-200 rounded-lg p-5 text-gray-900 space-y-3 shadow-inner">
      {/* Header */}
      <div>
        <h3 className="text-2xl font-bold text-[#822000] tracking-tight leading-tight">
          {character.name || 'Unnamed Monster'}
        </h3>
        <p className="text-sm italic text-gray-700 capitalize">{metaLine}</p>
      </div>

      <div className="stat-divider-5e" />

      {/* Core Attributes */}
      <div className="text-sm space-y-1 text-[#822000]">
        <div>
          <span className="font-bold">Armor Class</span>{' '}
          <span className="text-gray-900">{sb.ac}</span>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-bold">Hit Points</span>
          <span className="text-gray-900">{sb.hp}</span>
          {sb.hitDice && (
            <RollChip
              label={`(${sb.hitDice})`}
              expression={sb.hitDice.replace(/\s+/g, '')}
              onRoll={onRoll}
              className="text-xs"
            />
          )}
        </div>
        <div>
          <span className="font-bold">Speed</span>{' '}
          <span className="text-gray-900">{sb.speed}</span>
        </div>
      </div>

      <div className="stat-divider-5e" />

      {/* Ability Scores */}
      <div className="grid grid-cols-6 gap-2 text-center py-1">
        {ABILITY_ORDER.map((abbr) => {
          const score = sb.abilities[abbr];
          const mod = abilityMod(score);
          const modStr = formatMod(mod);
          return (
            <div key={abbr} className="flex flex-col items-center">
              <span className="text-xs font-bold uppercase text-[#822000]">{abbr}</span>
              <span className="text-sm font-medium text-gray-900">{score}</span>
              <RollChip
                label={`(${modStr})`}
                expression={`1d20${modStr}`}
                onRoll={onRoll}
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
              return (
                <RollChip
                  key={key}
                  label={`${key.toUpperCase()} ${modStr}`}
                  expression={`1d20${modStr}`}
                  onRoll={onRoll}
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
              return (
                <RollChip
                  key={skill}
                  label={`${skill} ${modStr}`}
                  expression={`1d20${modStr}`}
                  onRoll={onRoll}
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

      {/* Traits, Actions, Reactions, Legendary Actions */}
      <FeatureSection title="Traits" items={sb.traits} italicNames onRoll={onRoll} />
      <FeatureSection title="Actions" items={sb.actions} onRoll={onRoll} />
      <FeatureSection title="Reactions" items={sb.reactions} onRoll={onRoll} />
      <FeatureSection
        title="Legendary Actions"
        items={sb.legendaryActions}
        onRoll={onRoll}
      />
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
  onRoll: (expr: string) => void;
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
          <ClickableRollText text={item.description} onRoll={onRoll} />
        </p>
      ))}
    </div>
  );
}
