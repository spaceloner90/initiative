import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type {
  CharacterData,
  Dnd5eAbilities,
  Dnd5eSpellcastingBlock,
  Dnd5eStatBlockData,
  GameSystemId,
  NamedFeature,
  Pf2eAction,
  Pf2eSpellcastingEntry,
  Pf2eStatBlockData,
  Pf2eStrike,
  StatBlockData,
} from '../../domain/types';

const ABILITY_KEYS: Array<keyof Dnd5eAbilities> = [
  'str',
  'dex',
  'con',
  'int',
  'wis',
  'cha',
];

function slugifySpellName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function splitCsv(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseIntSafe(raw: string, fallback = 0): number {
  const parsed = parseInt(raw, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

export function createEmptyDnd5eStatBlock(character: CharacterData): Dnd5eStatBlockData {
  return {
    system: 'dnd5e',
    size: 'Medium',
    type: 'humanoid',
    subtype: '',
    alignment: 'neutral',
    ac: character.ac ?? 12,
    hp: Math.max(1, character.totalHp || 10),
    hitDice: '',
    speed: '30 ft.',
    abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
    saves: {},
    skills: {},
    damageVulnerabilities: '',
    damageResistances: '',
    damageImmunities: '',
    conditionImmunities: '',
    senses: 'passive Perception 10',
    languages: 'Common',
    xp: 0,
    proficiencyBonus: 2,
    traits: [],
    spellcasting: [],
    actions: [],
    reactions: [],
    legendaryActions: [],
  };
}

export function createEmptyPf2eStatBlock(character: CharacterData): Pf2eStatBlockData {
  const numericLevel = Number.isFinite(character.challenge.numeric)
    ? Math.round(character.challenge.numeric)
    : 1;
  return {
    system: 'pf2e',
    level: numericLevel,
    size: 'Medium',
    rarity: 'common',
    traits: ['Humanoid'],
    ac: character.ac ?? 16,
    acDetails: '',
    hp: Math.max(1, character.totalHp || 15),
    hpDetails: '',
    perception: character.initiativeBonus || 4,
    senses: [],
    speed: '25 ft.',
    abilities: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 },
    saves: { fortitude: 5, reflex: 5, will: 5 },
    skills: {},
    languages: ['Common'],
    immunities: [],
    weaknesses: [],
    resistances: [],
    passives: [],
    strikes: [],
    actions: [],
    spellcasting: [],
    equipment: [],
    publicNotes: '',
  };
}

function SkillsRecordEditor({
  skills,
  onChange,
}: {
  skills: Record<string, number>;
  onChange: (next: Record<string, number>) => void;
}) {
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillBonus, setNewSkillBonus] = useState('0');
  const entries = Object.entries(skills);

  const handleAdd = () => {
    const trimmed = newSkillName.trim();
    if (!trimmed) return;
    onChange({ ...skills, [trimmed]: parseIntSafe(newSkillBonus, 0) });
    setNewSkillName('');
    setNewSkillBonus('0');
  };

  return (
    <div className="space-y-2">
      <div className="text-xs font-bold text-gray-700">Skills</div>
      {entries.map(([name, bonus]) => (
        <div key={name} className="flex items-center gap-1.5">
          <span className="flex-1 text-xs font-medium px-2 py-1 rounded bg-gray-100 text-gray-800 truncate">
            {name}
          </span>
          <input
            type="number"
            aria-label={`Skill ${name} bonus`}
            value={bonus}
            onChange={(e) =>
              onChange({ ...skills, [name]: parseIntSafe(e.target.value, 0) })
            }
            className="w-16 px-2 py-1 text-xs font-mono border border-gray-300 rounded"
          />
          <button
            type="button"
            aria-label={`Remove skill ${name}`}
            onClick={() => {
              const next = { ...skills };
              delete next[name];
              onChange(next);
            }}
            className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          aria-label="New skill name"
          placeholder="Add skill (e.g. Stealth)"
          value={newSkillName}
          onChange={(e) => setNewSkillName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleAdd();
            }
          }}
          className="flex-1 min-w-0 px-2 py-1 text-xs border border-gray-300 rounded"
        />
        <input
          type="number"
          aria-label="New skill bonus"
          value={newSkillBonus}
          onChange={(e) => setNewSkillBonus(e.target.value)}
          className="w-16 px-2 py-1 text-xs font-mono border border-gray-300 rounded"
        />
        <button
          type="button"
          onClick={handleAdd}
          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add
        </button>
      </div>
    </div>
  );
}

function FeatureListEditor({
  title,
  items,
  onChange,
}: {
  title: string;
  items: NamedFeature[];
  onChange: (next: NamedFeature[]) => void;
}) {
  return (
    <details className="rounded-lg border border-gray-200 bg-gray-50/70 p-2.5">
      <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-gray-700 select-none">
        {title} ({items.length})
      </summary>
      <div className="mt-2.5 space-y-2.5">
        {items.map((item, idx) => (
          <div
            key={idx}
            className="p-2 bg-white rounded border border-gray-200 space-y-1.5"
          >
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                aria-label={`${title} ${idx + 1} name`}
                placeholder="Name"
                value={item.name}
                onChange={(e) =>
                  onChange(
                    items.map((it, i) =>
                      i === idx ? { ...it, name: e.target.value } : it,
                    ),
                  )
                }
                className="flex-1 min-w-0 px-2 py-1 text-xs font-semibold border border-gray-300 rounded"
              />
              <button
                type="button"
                aria-label={`Delete ${item.name || title}`}
                onClick={() => onChange(items.filter((_, i) => i !== idx))}
                className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <textarea
              rows={3}
              aria-label={`${title} ${idx + 1} description`}
              placeholder="Description (dice like 1d6+2 become clickable rolls)"
              value={item.description}
              onChange={(e) =>
                onChange(
                  items.map((it, i) =>
                    i === idx ? { ...it, description: e.target.value } : it,
                  ),
                )
              }
              className="w-full px-2 py-1 text-xs border border-gray-300 rounded"
            />
          </div>
        ))}
        <button
          type="button"
          onClick={() => onChange([...items, { name: '', description: '' }])}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-white border border-gray-300 hover:bg-gray-100 text-gray-800 rounded cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add {title.replace(/s$/, '')}
        </button>
      </div>
    </details>
  );
}

function Dnd5eSpellcastingEditor({
  blocks,
  onChange,
}: {
  blocks: Dnd5eSpellcastingBlock[];
  onChange: (next: Dnd5eSpellcastingBlock[]) => void;
}) {
  return (
    <details className="rounded-lg border border-gray-200 bg-gray-50/70 p-2.5">
      <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-gray-700 select-none">
        Spellcasting ({blocks.length})
      </summary>
      <div className="mt-2.5 space-y-3">
        {blocks.map((block, bIdx) => (
          <div
            key={bIdx}
            className="p-2.5 bg-white rounded border border-gray-200 space-y-2"
          >
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                aria-label={`Spellcasting ${bIdx + 1} title`}
                placeholder="Spellcasting"
                value={block.name}
                onChange={(e) =>
                  onChange(
                    blocks.map((b, i) =>
                      i === bIdx ? { ...b, name: e.target.value } : b,
                    ),
                  )
                }
                className="flex-1 min-w-0 px-2 py-1 text-xs font-semibold border border-gray-300 rounded"
              />
              <button
                type="button"
                aria-label={`Delete spellcasting block ${bIdx + 1}`}
                onClick={() => onChange(blocks.filter((_, i) => i !== bIdx))}
                className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <textarea
              rows={2}
              aria-label={`Spellcasting ${bIdx + 1} header`}
              placeholder="Spell save DC 15, +7 to hit with spell attacks..."
              value={block.header}
              onChange={(e) =>
                onChange(
                  blocks.map((b, i) =>
                    i === bIdx ? { ...b, header: e.target.value } : b,
                  ),
                )
              }
              className="w-full px-2 py-1 text-xs border border-gray-300 rounded"
            />
            {block.groups.map((grp, gIdx) => (
              <div key={gIdx} className="space-y-1 pl-2 border-l-2 border-amber-300">
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    placeholder="e.g. 1st level (4 slots)"
                    value={grp.label}
                    onChange={(e) => {
                      const nextGroups = block.groups.map((g, i) =>
                        i === gIdx ? { ...g, label: e.target.value } : g,
                      );
                      onChange(
                        blocks.map((b, i) =>
                          i === bIdx ? { ...b, groups: nextGroups } : b,
                        ),
                      );
                    }}
                    className="flex-1 min-w-0 px-2 py-1 text-xs border border-gray-300 rounded"
                  />
                  <button
                    type="button"
                    aria-label="Remove spell slot group"
                    onClick={() => {
                      const nextGroups = block.groups.filter((_, i) => i !== gIdx);
                      onChange(
                        blocks.map((b, i) =>
                          i === bIdx ? { ...b, groups: nextGroups } : b,
                        ),
                      );
                    }}
                    className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Spells (comma-separated, e.g. fireball, shield)"
                  value={grp.spells.map((s) => s.name).join(', ')}
                  onChange={(e) => {
                    const nextSpells = splitCsv(e.target.value).map((name) => ({
                      name,
                      slug: slugifySpellName(name),
                    }));
                    const nextGroups = block.groups.map((g, i) =>
                      i === gIdx ? { ...g, spells: nextSpells } : g,
                    );
                    onChange(
                      blocks.map((b, i) =>
                        i === bIdx ? { ...b, groups: nextGroups } : b,
                      ),
                    );
                  }}
                  className="w-full px-2 py-1 text-xs border border-gray-300 rounded"
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() => {
                const nextGroups = [
                  ...block.groups,
                  { label: '1st level (2 slots)', spells: [] },
                ];
                onChange(
                  blocks.map((b, i) =>
                    i === bIdx ? { ...b, groups: nextGroups } : b,
                  ),
                );
              }}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-amber-50 border border-amber-200 hover:bg-amber-100 text-amber-900 rounded cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              Add Spell Level Group
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            onChange([
              ...blocks,
              {
                name: 'Spellcasting',
                header: 'Spell save DC 13, +5 to hit with spell attacks.',
                groups: [{ label: 'Cantrips (at will)', spells: [] }],
              },
            ])
          }
          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-white border border-gray-300 hover:bg-gray-100 text-gray-800 rounded cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Spellcasting Block
        </button>
      </div>
    </details>
  );
}

function Dnd5eForm({
  sb,
  onChange,
}: {
  sb: Dnd5eStatBlockData;
  onChange: (next: Dnd5eStatBlockData) => void;
}) {
  const patch = (p: Partial<Dnd5eStatBlockData>) => onChange({ ...sb, ...p });

  return (
    <div className="space-y-3">
      {/* Core Stats */}
      <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-3 space-y-2.5">
        <div className="text-xs font-bold uppercase tracking-wider text-[#822000]">
          Core Stats (D&amp;D 5e)
        </div>
        <div className="grid grid-cols-3 gap-2">
          <label className="text-[11px] font-semibold text-gray-700">
            AC
            <input
              type="number"
              aria-label="Edit AC"
              value={sb.ac}
              onChange={(e) => patch({ ac: parseIntSafe(e.target.value, 10) })}
              className="mt-0.5 w-full px-2 py-1 text-sm font-mono bg-white border border-gray-300 rounded"
            />
          </label>
          <label className="text-[11px] font-semibold text-gray-700">
            Max HP
            <input
              type="number"
              aria-label="Edit Max HP"
              value={sb.hp}
              onChange={(e) =>
                patch({ hp: Math.max(1, parseIntSafe(e.target.value, 1)) })
              }
              className="mt-0.5 w-full px-2 py-1 text-sm font-mono bg-white border border-gray-300 rounded"
            />
          </label>
          <label className="text-[11px] font-semibold text-gray-700">
            Hit Dice
            <input
              type="text"
              aria-label="Edit Hit Dice"
              value={sb.hitDice}
              onChange={(e) => patch({ hitDice: e.target.value })}
              placeholder="2d6"
              className="mt-0.5 w-full px-2 py-1 text-sm font-mono bg-white border border-gray-300 rounded"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="text-[11px] font-semibold text-gray-700">
            Speed
            <input
              type="text"
              aria-label="Edit Speed"
              value={sb.speed}
              onChange={(e) => patch({ speed: e.target.value })}
              className="mt-0.5 w-full px-2 py-1 text-xs bg-white border border-gray-300 rounded"
            />
          </label>
          <label className="text-[11px] font-semibold text-gray-700">
            XP
            <input
              type="number"
              aria-label="Edit XP"
              value={sb.xp}
              onChange={(e) => patch({ xp: parseIntSafe(e.target.value, 0) })}
              className="mt-0.5 w-full px-2 py-1 text-xs font-mono bg-white border border-gray-300 rounded"
            />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <label className="text-[11px] font-semibold text-gray-700">
            Size
            <input
              type="text"
              value={sb.size}
              onChange={(e) => patch({ size: e.target.value })}
              className="mt-0.5 w-full px-2 py-1 text-xs bg-white border border-gray-300 rounded"
            />
          </label>
          <label className="text-[11px] font-semibold text-gray-700">
            Type
            <input
              type="text"
              value={sb.type}
              onChange={(e) => patch({ type: e.target.value })}
              className="mt-0.5 w-full px-2 py-1 text-xs bg-white border border-gray-300 rounded"
            />
          </label>
          <label className="text-[11px] font-semibold text-gray-700">
            Alignment
            <input
              type="text"
              value={sb.alignment}
              onChange={(e) => patch({ alignment: e.target.value })}
              className="mt-0.5 w-full px-2 py-1 text-xs bg-white border border-gray-300 rounded"
            />
          </label>
        </div>
      </div>

      {/* Abilities & Saves */}
      <div className="rounded-lg border border-gray-200 bg-white p-3 space-y-2.5">
        <div className="text-xs font-bold uppercase tracking-wider text-gray-700">
          Ability Scores &amp; Saving Throws
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
          {ABILITY_KEYS.map((key) => {
            const score = sb.abilities[key];
            const mod = Math.floor((score - 10) / 2);
            return (
              <label
                key={key}
                className="flex flex-col items-center text-[11px] font-bold uppercase text-gray-700"
              >
                {key}
                <input
                  type="number"
                  aria-label={`Edit ${key.toUpperCase()} score`}
                  value={score}
                  onChange={(e) =>
                    patch({
                      abilities: {
                        ...sb.abilities,
                        [key]: parseIntSafe(e.target.value, 10),
                      },
                    })
                  }
                  className="mt-0.5 w-full px-1 py-1 text-center text-sm font-mono border border-gray-300 rounded"
                />
                <span className="text-[10px] font-normal text-gray-500">
                  {mod >= 0 ? `+${mod}` : mod}
                </span>
              </label>
            );
          })}
        </div>

        <div>
          <div className="text-[11px] font-semibold text-gray-600 mb-1">
            Saving Throw Bonuses (leave blank if unproficient)
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
            {ABILITY_KEYS.map((key) => (
              <label
                key={key}
                className="flex flex-col items-center text-[10px] font-bold uppercase text-gray-600"
              >
                {key}
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label={`Edit ${key.toUpperCase()} save`}
                  placeholder="—"
                  value={sb.saves[key] !== undefined ? String(sb.saves[key]) : ''}
                  onChange={(e) => {
                    const raw = e.target.value.trim();
                    const nextSaves = { ...sb.saves };
                    if (raw === '') {
                      delete nextSaves[key];
                    } else {
                      const num = parseInt(raw, 10);
                      if (!Number.isNaN(num)) nextSaves[key] = num;
                    }
                    patch({ saves: nextSaves });
                  }}
                  className="mt-0.5 w-full px-1 py-1 text-center text-xs font-mono border border-gray-300 rounded"
                />
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Skills & Defenses */}
      <details className="rounded-lg border border-gray-200 bg-gray-50/70 p-2.5">
        <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-gray-700 select-none">
          Skills, Senses &amp; Defenses
        </summary>
        <div className="mt-2.5 space-y-2.5">
          <SkillsRecordEditor
            skills={sb.skills}
            onChange={(skills) => patch({ skills })}
          />
          <label className="block text-[11px] font-semibold text-gray-700">
            Senses
            <input
              type="text"
              value={sb.senses}
              onChange={(e) => patch({ senses: e.target.value })}
              className="mt-0.5 w-full px-2 py-1 text-xs bg-white border border-gray-300 rounded"
            />
          </label>
          <label className="block text-[11px] font-semibold text-gray-700">
            Languages
            <input
              type="text"
              value={sb.languages}
              onChange={(e) => patch({ languages: e.target.value })}
              className="mt-0.5 w-full px-2 py-1 text-xs bg-white border border-gray-300 rounded"
            />
          </label>
          <label className="block text-[11px] font-semibold text-gray-700">
            Damage Resistances
            <input
              type="text"
              value={sb.damageResistances}
              onChange={(e) => patch({ damageResistances: e.target.value })}
              className="mt-0.5 w-full px-2 py-1 text-xs bg-white border border-gray-300 rounded"
            />
          </label>
          <label className="block text-[11px] font-semibold text-gray-700">
            Damage Immunities
            <input
              type="text"
              value={sb.damageImmunities}
              onChange={(e) => patch({ damageImmunities: e.target.value })}
              className="mt-0.5 w-full px-2 py-1 text-xs bg-white border border-gray-300 rounded"
            />
          </label>
          <label className="block text-[11px] font-semibold text-gray-700">
            Damage Vulnerabilities
            <input
              type="text"
              value={sb.damageVulnerabilities}
              onChange={(e) => patch({ damageVulnerabilities: e.target.value })}
              className="mt-0.5 w-full px-2 py-1 text-xs bg-white border border-gray-300 rounded"
            />
          </label>
          <label className="block text-[11px] font-semibold text-gray-700">
            Condition Immunities
            <input
              type="text"
              value={sb.conditionImmunities}
              onChange={(e) => patch({ conditionImmunities: e.target.value })}
              className="mt-0.5 w-full px-2 py-1 text-xs bg-white border border-gray-300 rounded"
            />
          </label>
        </div>
      </details>

      {/* Features & Actions */}
      <FeatureListEditor
        title="Traits"
        items={sb.traits}
        onChange={(traits) => patch({ traits })}
      />
      <Dnd5eSpellcastingEditor
        blocks={sb.spellcasting ?? []}
        onChange={(spellcasting) => patch({ spellcasting })}
      />
      <FeatureListEditor
        title="Actions"
        items={sb.actions}
        onChange={(actions) => patch({ actions })}
      />
      <FeatureListEditor
        title="Reactions"
        items={sb.reactions}
        onChange={(reactions) => patch({ reactions })}
      />
      <FeatureListEditor
        title="Legendary Actions"
        items={sb.legendaryActions}
        onChange={(legendaryActions) => patch({ legendaryActions })}
      />
    </div>
  );
}

function Pf2eForm({
  sb,
  onChange,
}: {
  sb: Pf2eStatBlockData;
  onChange: (next: Pf2eStatBlockData) => void;
}) {
  const patch = (p: Partial<Pf2eStatBlockData>) => onChange({ ...sb, ...p });

  const updateStrike = (idx: number, strikePatch: Partial<Pf2eStrike>) => {
    patch({
      strikes: sb.strikes.map((s, i) => (i === idx ? { ...s, ...strikePatch } : s)),
    });
  };

  const updateAction = (idx: number, actionPatch: Partial<Pf2eAction>) => {
    patch({
      actions: sb.actions.map((a, i) => (i === idx ? { ...a, ...actionPatch } : a)),
    });
  };

  const updateSpellcasting = (
    idx: number,
    entryPatch: Partial<Pf2eSpellcastingEntry>,
  ) => {
    patch({
      spellcasting: sb.spellcasting.map((sc, i) =>
        i === idx ? { ...sc, ...entryPatch } : sc,
      ),
    });
  };

  return (
    <div className="space-y-3">
      {/* Core Stats */}
      <div className="rounded-lg border border-slate-300 bg-slate-50 p-3 space-y-2.5">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-800">
          Core Stats (PF2e)
        </div>
        <div className="grid grid-cols-4 gap-2">
          <label className="text-[11px] font-semibold text-gray-700">
            Level
            <input
              type="number"
              aria-label="Edit Creature Level"
              value={sb.level}
              onChange={(e) => patch({ level: parseIntSafe(e.target.value, 0) })}
              className="mt-0.5 w-full px-2 py-1 text-sm font-mono bg-white border border-gray-300 rounded"
            />
          </label>
          <label className="text-[11px] font-semibold text-gray-700">
            AC
            <input
              type="number"
              aria-label="Edit AC"
              value={sb.ac}
              onChange={(e) => patch({ ac: parseIntSafe(e.target.value, 10) })}
              className="mt-0.5 w-full px-2 py-1 text-sm font-mono bg-white border border-gray-300 rounded"
            />
          </label>
          <label className="text-[11px] font-semibold text-gray-700">
            Max HP
            <input
              type="number"
              aria-label="Edit Max HP"
              value={sb.hp}
              onChange={(e) =>
                patch({ hp: Math.max(1, parseIntSafe(e.target.value, 1)) })
              }
              className="mt-0.5 w-full px-2 py-1 text-sm font-mono bg-white border border-gray-300 rounded"
            />
          </label>
          <label className="text-[11px] font-semibold text-gray-700">
            Percep
            <input
              type="number"
              aria-label="Edit Perception"
              value={sb.perception}
              onChange={(e) => patch({ perception: parseIntSafe(e.target.value, 0) })}
              className="mt-0.5 w-full px-2 py-1 text-sm font-mono bg-white border border-gray-300 rounded"
            />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <label className="text-[11px] font-semibold text-gray-700">
            Speed
            <input
              type="text"
              aria-label="Edit Speed"
              value={sb.speed}
              onChange={(e) => patch({ speed: e.target.value })}
              className="mt-0.5 w-full px-2 py-1 text-xs bg-white border border-gray-300 rounded"
            />
          </label>
          <label className="text-[11px] font-semibold text-gray-700">
            Size
            <input
              type="text"
              value={sb.size}
              onChange={(e) => patch({ size: e.target.value })}
              className="mt-0.5 w-full px-2 py-1 text-xs bg-white border border-gray-300 rounded"
            />
          </label>
          <label className="text-[11px] font-semibold text-gray-700">
            Rarity
            <select
              value={sb.rarity}
              onChange={(e) => patch({ rarity: e.target.value })}
              className="mt-0.5 w-full px-1.5 py-1 text-xs bg-white border border-gray-300 rounded"
            >
              <option value="common">common</option>
              <option value="uncommon">uncommon</option>
              <option value="rare">rare</option>
              <option value="unique">unique</option>
            </select>
          </label>
        </div>

        <label className="block text-[11px] font-semibold text-gray-700">
          Traits (comma-separated)
          <input
            type="text"
            value={sb.traits.join(', ')}
            onChange={(e) => patch({ traits: splitCsv(e.target.value) })}
            className="mt-0.5 w-full px-2 py-1 text-xs bg-white border border-gray-300 rounded"
          />
        </label>
      </div>

      {/* Ability Modifiers & Saves */}
      <div className="rounded-lg border border-gray-200 bg-white p-3 space-y-2.5">
        <div className="text-xs font-bold uppercase tracking-wider text-gray-700">
          Ability Modifiers &amp; Saves
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
          {ABILITY_KEYS.map((key) => (
            <label
              key={key}
              className="flex flex-col items-center text-[11px] font-bold uppercase text-gray-700"
            >
              {key}
              <input
                type="number"
                aria-label={`Edit ${key.toUpperCase()} modifier`}
                value={sb.abilities[key]}
                onChange={(e) =>
                  patch({
                    abilities: {
                      ...sb.abilities,
                      [key]: parseIntSafe(e.target.value, 0),
                    },
                  })
                }
                className="mt-0.5 w-full px-1 py-1 text-center text-sm font-mono border border-gray-300 rounded"
              />
            </label>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2">
          <label className="text-[11px] font-semibold text-gray-700">
            Fortitude
            <input
              type="number"
              aria-label="Edit Fortitude save"
              value={sb.saves.fortitude}
              onChange={(e) =>
                patch({
                  saves: { ...sb.saves, fortitude: parseIntSafe(e.target.value, 0) },
                })
              }
              className="mt-0.5 w-full px-2 py-1 text-sm font-mono border border-gray-300 rounded"
            />
          </label>
          <label className="text-[11px] font-semibold text-gray-700">
            Reflex
            <input
              type="number"
              aria-label="Edit Reflex save"
              value={sb.saves.reflex}
              onChange={(e) =>
                patch({
                  saves: { ...sb.saves, reflex: parseIntSafe(e.target.value, 0) },
                })
              }
              className="mt-0.5 w-full px-2 py-1 text-sm font-mono border border-gray-300 rounded"
            />
          </label>
          <label className="text-[11px] font-semibold text-gray-700">
            Will
            <input
              type="number"
              aria-label="Edit Will save"
              value={sb.saves.will}
              onChange={(e) =>
                patch({
                  saves: { ...sb.saves, will: parseIntSafe(e.target.value, 0) },
                })
              }
              className="mt-0.5 w-full px-2 py-1 text-sm font-mono border border-gray-300 rounded"
            />
          </label>
        </div>
      </div>

      {/* Skills & Defenses */}
      <details className="rounded-lg border border-gray-200 bg-gray-50/70 p-2.5">
        <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-gray-700 select-none">
          Skills, Senses &amp; Defenses
        </summary>
        <div className="mt-2.5 space-y-2.5">
          <SkillsRecordEditor
            skills={sb.skills}
            onChange={(skills) => patch({ skills })}
          />
          <label className="block text-[11px] font-semibold text-gray-700">
            Senses (comma-separated)
            <input
              type="text"
              value={sb.senses.join(', ')}
              onChange={(e) => patch({ senses: splitCsv(e.target.value) })}
              className="mt-0.5 w-full px-2 py-1 text-xs bg-white border border-gray-300 rounded"
            />
          </label>
          <label className="block text-[11px] font-semibold text-gray-700">
            Languages (comma-separated)
            <input
              type="text"
              value={sb.languages.join(', ')}
              onChange={(e) => patch({ languages: splitCsv(e.target.value) })}
              className="mt-0.5 w-full px-2 py-1 text-xs bg-white border border-gray-300 rounded"
            />
          </label>
          <label className="block text-[11px] font-semibold text-gray-700">
            Immunities (comma-separated)
            <input
              type="text"
              value={sb.immunities.join(', ')}
              onChange={(e) => patch({ immunities: splitCsv(e.target.value) })}
              className="mt-0.5 w-full px-2 py-1 text-xs bg-white border border-gray-300 rounded"
            />
          </label>
          <label className="block text-[11px] font-semibold text-gray-700">
            Weaknesses (comma-separated)
            <input
              type="text"
              value={sb.weaknesses.join(', ')}
              onChange={(e) => patch({ weaknesses: splitCsv(e.target.value) })}
              className="mt-0.5 w-full px-2 py-1 text-xs bg-white border border-gray-300 rounded"
            />
          </label>
          <label className="block text-[11px] font-semibold text-gray-700">
            Resistances (comma-separated)
            <input
              type="text"
              value={sb.resistances.join(', ')}
              onChange={(e) => patch({ resistances: splitCsv(e.target.value) })}
              className="mt-0.5 w-full px-2 py-1 text-xs bg-white border border-gray-300 rounded"
            />
          </label>
        </div>
      </details>

      {/* Strikes */}
      <details className="rounded-lg border border-gray-200 bg-gray-50/70 p-2.5">
        <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-gray-700 select-none">
          Strikes ({sb.strikes.length})
        </summary>
        <div className="mt-2.5 space-y-2.5">
          {sb.strikes.map((strike, idx) => (
            <div
              key={idx}
              className="p-2 bg-white rounded border border-gray-200 space-y-1.5"
            >
              <div className="flex items-center gap-1.5">
                <select
                  value={strike.attackType}
                  onChange={(e) =>
                    updateStrike(idx, {
                      attackType: e.target.value as 'melee' | 'ranged',
                    })
                  }
                  className="px-1.5 py-1 text-xs border border-gray-300 rounded"
                >
                  <option value="melee">Melee</option>
                  <option value="ranged">Ranged</option>
                </select>
                <input
                  type="text"
                  placeholder="Strike name"
                  value={strike.name}
                  onChange={(e) => updateStrike(idx, { name: e.target.value })}
                  className="flex-1 min-w-0 px-2 py-1 text-xs font-semibold border border-gray-300 rounded"
                />
                <input
                  type="number"
                  aria-label={`Strike ${idx + 1} bonus`}
                  value={strike.bonus}
                  onChange={(e) =>
                    updateStrike(idx, { bonus: parseIntSafe(e.target.value, 0) })
                  }
                  className="w-14 px-1.5 py-1 text-xs font-mono border border-gray-300 rounded"
                />
                <button
                  type="button"
                  aria-label={`Delete strike ${strike.name}`}
                  onClick={() =>
                    patch({ strikes: sb.strikes.filter((_, i) => i !== idx) })
                  }
                  className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <input
                type="text"
                placeholder="Damage (comma-separated, e.g. 1d6+3 slashing)"
                value={strike.damage.join(', ')}
                onChange={(e) =>
                  updateStrike(idx, { damage: splitCsv(e.target.value) })
                }
                className="w-full px-2 py-1 text-xs border border-gray-300 rounded"
              />
              <input
                type="text"
                placeholder="Traits (comma-separated, e.g. agile, finesse)"
                value={strike.traits.join(', ')}
                onChange={(e) =>
                  updateStrike(idx, { traits: splitCsv(e.target.value) })
                }
                className="w-full px-2 py-1 text-xs border border-gray-300 rounded"
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              patch({
                strikes: [
                  ...sb.strikes,
                  {
                    name: 'Claw',
                    attackType: 'melee',
                    bonus: 6,
                    damage: ['1d6+2 slashing'],
                    traits: ['agile'],
                    description: '',
                  },
                ],
              })
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-white border border-gray-300 hover:bg-gray-100 text-gray-800 rounded cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Strike
          </button>
        </div>
      </details>

      {/* Actions */}
      <details className="rounded-lg border border-gray-200 bg-gray-50/70 p-2.5">
        <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-gray-700 select-none">
          Actions ({sb.actions.length})
        </summary>
        <div className="mt-2.5 space-y-2.5">
          {sb.actions.map((act, idx) => (
            <div
              key={idx}
              className="p-2 bg-white rounded border border-gray-200 space-y-1.5"
            >
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  placeholder="Action name"
                  value={act.name}
                  onChange={(e) => updateAction(idx, { name: e.target.value })}
                  className="flex-1 min-w-0 px-2 py-1 text-xs font-semibold border border-gray-300 rounded"
                />
                <input
                  type="text"
                  placeholder="Cost"
                  value={act.actionCost}
                  onChange={(e) => updateAction(idx, { actionCost: e.target.value })}
                  className="w-12 px-1.5 py-1 text-xs font-mono text-center border border-gray-300 rounded"
                />
                <button
                  type="button"
                  aria-label={`Delete action ${act.name}`}
                  onClick={() =>
                    patch({ actions: sb.actions.filter((_, i) => i !== idx) })
                  }
                  className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <textarea
                rows={2}
                placeholder="Description"
                value={act.description}
                onChange={(e) => updateAction(idx, { description: e.target.value })}
                className="w-full px-2 py-1 text-xs border border-gray-300 rounded"
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              patch({
                actions: [
                  ...sb.actions,
                  { name: '', actionCost: '2', description: '' },
                ],
              })
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-white border border-gray-300 hover:bg-gray-100 text-gray-800 rounded cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Action
          </button>
        </div>
      </details>

      {/* Passive Abilities */}
      <FeatureListEditor
        title="Abilities"
        items={sb.passives}
        onChange={(passives) => patch({ passives })}
      />

      {/* Spellcasting */}
      <details className="rounded-lg border border-gray-200 bg-gray-50/70 p-2.5">
        <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-gray-700 select-none">
          Spellcasting ({sb.spellcasting.length})
        </summary>
        <div className="mt-2.5 space-y-2.5">
          {sb.spellcasting.map((sc, idx) => (
            <div
              key={idx}
              className="p-2 bg-white rounded border border-gray-200 space-y-1.5"
            >
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  placeholder="Tradition name"
                  value={sc.name}
                  onChange={(e) => updateSpellcasting(idx, { name: e.target.value })}
                  className="flex-1 min-w-0 px-2 py-1 text-xs font-semibold border border-gray-300 rounded"
                />
                <input
                  type="number"
                  placeholder="DC"
                  value={sc.dc ?? ''}
                  onChange={(e) =>
                    updateSpellcasting(idx, {
                      dc: e.target.value === '' ? null : parseIntSafe(e.target.value, 15),
                    })
                  }
                  className="w-14 px-1.5 py-1 text-xs font-mono border border-gray-300 rounded"
                />
                <input
                  type="number"
                  placeholder="Atk"
                  value={sc.attack ?? ''}
                  onChange={(e) =>
                    updateSpellcasting(idx, {
                      attack:
                        e.target.value === '' ? null : parseIntSafe(e.target.value, 7),
                    })
                  }
                  className="w-14 px-1.5 py-1 text-xs font-mono border border-gray-300 rounded"
                />
                <button
                  type="button"
                  aria-label={`Delete spellcasting ${sc.name}`}
                  onClick={() =>
                    patch({ spellcasting: sb.spellcasting.filter((_, i) => i !== idx) })
                  }
                  className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="text-[11px] text-gray-500">
                {sc.spells.length} spell{sc.spells.length === 1 ? '' : 's'} (use JSON tab for detailed spell descriptions)
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              patch({
                spellcasting: [
                  ...sb.spellcasting,
                  { name: 'Arcane Innate Spells', dc: 18, attack: 10, spells: [] },
                ],
              })
            }
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-white border border-gray-300 hover:bg-gray-100 text-gray-800 rounded cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Spellcasting Tradition
          </button>
        </div>
      </details>
    </div>
  );
}

export interface StatBlockEditorProps {
  character: CharacterData;
  statBlock: StatBlockData | undefined;
  mode: 'form' | 'json';
  jsonDraft: string;
  jsonError: string | null;
  onChangeStatBlock: (next: StatBlockData | undefined, system?: GameSystemId) => void;
  onChangeJsonDraft: (raw: string) => void;
}

export function StatBlockEditor({
  character,
  statBlock,
  mode,
  jsonDraft,
  jsonError,
  onChangeStatBlock,
  onChangeJsonDraft,
}: StatBlockEditorProps) {
  if (mode === 'json') {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="statblock-json-textarea"
            className="text-xs font-semibold text-gray-700"
          >
            Raw Stat Block JSON
          </label>
          {statBlock && (
            <button
              type="button"
              onClick={() => {
                onChangeStatBlock(undefined, 'custom');
                onChangeJsonDraft('');
              }}
              className="text-[11px] font-semibold text-red-600 hover:underline cursor-pointer"
            >
              Remove Stat Block
            </button>
          )}
        </div>
        <textarea
          id="statblock-json-textarea"
          rows={16}
          value={jsonDraft}
          onChange={(e) => onChangeJsonDraft(e.target.value)}
          placeholder='Paste or edit a {"system": "dnd5e" | "pf2e", ...} JSON object'
          className="w-full p-2.5 font-mono text-xs border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 select-text"
        />
        {jsonError && (
          <p role="alert" className="text-xs text-red-600 font-medium">
            {jsonError}
          </p>
        )}
      </div>
    );
  }

  if (!statBlock) {
    return (
      <div className="p-4 rounded-lg border border-dashed border-gray-300 bg-gray-50 text-center space-y-3">
        <p className="text-xs text-gray-600">
          This character doesn&apos;t have a structured stat block yet. Create one to get
          clickable abilities, saves, skills, and inline editing:
        </p>
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() =>
              onChangeStatBlock(createEmptyDnd5eStatBlock(character), 'dnd5e')
            }
            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-700 hover:bg-red-800 text-white cursor-pointer"
          >
            + Create D&amp;D 5e Stat Block
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeStatBlock(createEmptyPf2eStatBlock(character), 'pf2e')
            }
            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-purple-700 hover:bg-purple-800 text-white cursor-pointer"
          >
            + Create PF2e Stat Block
          </button>
        </div>
      </div>
    );
  }

  return statBlock.system === 'dnd5e' ? (
    <Dnd5eForm sb={statBlock} onChange={(next) => onChangeStatBlock(next, 'dnd5e')} />
  ) : (
    <Pf2eForm sb={statBlock} onChange={(next) => onChangeStatBlock(next, 'pf2e')} />
  );
}
