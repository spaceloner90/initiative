import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/storage/db', () => ({
  loadPersistedState: vi.fn().mockResolvedValue({ meta: null, characters: {} }),
  savePersistedMeta: vi.fn().mockResolvedValue(undefined),
  putCharacter: vi.fn().mockResolvedValue(undefined),
  putCharactersBulk: vi.fn().mockResolvedValue(undefined),
  deleteCharactersBulk: vi.fn().mockResolvedValue(undefined),
  clearAllStorage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../src/storage/imageStore', () => ({
  isIndexedDbImageKey: (k: string) => k.startsWith('indexeddb://'),
  saveImageBlob: vi.fn().mockResolvedValue('indexeddb://mock-img'),
  deleteImageBlob: vi.fn().mockResolvedValue(undefined),
  revokeAllCachedImageUrls: vi.fn(),
  resolveImageUrl: vi.fn().mockResolvedValue(''),
  loadImageBlob: vi.fn().mockResolvedValue(null),
}));

import App from '../src/App';
import { useTrackerStore } from '../src/state/useTrackerStore';
import { resetDnd5eSpellCache } from '../src/storage/dnd5eSpellBook';
import { Dnd5eStatBlock } from '../src/systems/dnd5e/Dnd5eStatBlock';
import { Pf2eStatBlock } from '../src/systems/pf2e/Pf2eStatBlock';

describe('Initiative Tracker UI feature tests', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          version: 1,
          packs: [
            {
              id: 'dnd_5e',
              name: 'D&D 5e SRD',
              shortLabel: 'D&D 5e',
              system: 'dnd5e',
              file: 'dnd_5e.json',
              count: 325,
            },
          ],
        }),
      }),
    );
    await useTrackerStore.getState().resetAllData();
  });

  it('renders default scene, supports inline HP math, and toggles Hide HP damage mode', () => {
    render(<App />);

    expect(screen.getByText('Goblin 1')).toBeInTheDocument();
    expect(screen.getByText('Goblin 3')).toBeInTheDocument();
    expect(screen.getByText('Hector the Well-Endowed')).toBeInTheDocument();

    // Edit Goblin 1 HP using arithmetic expression "7 - 2" -> 5
    const hpSpan = screen.getByLabelText('Current HP for Goblin 1');
    fireEvent.click(hpSpan);
    const hpInput = screen.getByLabelText('Current HP for Goblin 1');
    fireEvent.change(hpInput, { target: { value: '7 - 2' } });
    fireEvent.keyDown(hpInput, { key: 'Enter' });
    expect(screen.getByLabelText('Current HP for Goblin 1')).toHaveTextContent('5');

    // Toggle Hide HP -> Goblin 1 shows "2 damage", Goblin 3 shows "3 damage"
    fireEvent.click(screen.getByRole('button', { name: 'Hide HP' }));
    expect(screen.getByText('2 damage')).toBeInTheDocument();
    expect(screen.getByText('3 damage')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show HP' })).toBeInTheDocument();
  });

  it('supports keyboard shortcuts for turning turns and toggling statuses', () => {
    render(<App />);

    // Space advances turn (Turn Marker starts at index 0 -> moves to end -> Turn becomes 2)
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(screen.getByLabelText('Edit turn number')).toHaveTextContent('2');

    // Backspace rewinds turn back to 1
    fireEvent.keyDown(window, { code: 'Backspace', key: 'Backspace' });
    expect(screen.getByLabelText('Edit turn number')).toHaveTextContent('1');

    // Select Goblin 1 and open Status Modal with 'S', press Digit2 ('🔥')
    const goblinCard = screen.getByText('Goblin 1').closest('[data-card-id]')!;
    fireEvent.click(goblinCard);
    fireEvent.keyDown(window, { code: 'KeyS', key: 's' });
    expect(screen.getByRole('dialog', { name: 'Select a Status Effect' })).toBeInTheDocument();

    fireEvent.keyDown(window, { code: 'Digit2', key: '2' });
    fireEvent.keyDown(window, { key: 'Escape' });

    expect(within(goblinCard as HTMLElement).getByText('🔥')).toBeInTheDocument();
  });

  it('renders structured D&D 5e stat block in Notes Modal and logs clickable rolls', () => {
    render(<App />);

    const notesBtn = screen.getByLabelText('Open notes for Goblin 1');
    fireEvent.click(notesBtn);

    const dialog = screen.getByRole('dialog', { name: 'Notes for Goblin 1' });
    expect(within(dialog).getByText('Nimble Escape.')).toBeInTheDocument();
    expect(within(dialog).getByText('Scimitar.')).toBeInTheDocument();

    // Click structured Stealth +6 skill roll chip
    fireEvent.click(within(dialog).getByRole('button', { name: 'Stealth +6' }));
    const logDisplay = screen.getByTestId('log-display');
    expect(within(logDisplay).getByText('1d20+6')).toBeInTheDocument();

    // Switch to Edit Notes, add custom note & save
    fireEvent.click(within(dialog).getByRole('button', { name: 'Edit Notes' }));
    const textarea = within(dialog).getByLabelText(/GM Notes/i);
    fireEvent.change(textarea, { target: { value: 'Carries a rusty key. Trap deals 2d4 damage.' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(within(dialog).getByText(/Carries a rusty key/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: '2d4' })).toBeInTheDocument();
  });

  it('handles combat log /roll commands and bidirectional ArrowUp/ArrowDown history', () => {
    render(<App />);

    const logInput = screen.getByLabelText('Combat log input') as HTMLInputElement;

    fireEvent.change(logInput, { target: { value: 'First note' } });
    fireEvent.keyDown(logInput, { key: 'Enter' });

    fireEvent.change(logInput, { target: { value: '/roll 2d20kh1 + 3' } });
    fireEvent.keyDown(logInput, { key: 'Enter' });

    expect(screen.getByText('First note')).toBeInTheDocument();
    expect(screen.getByText('2d20kh1 + 3')).toBeInTheDocument();

    // Start typing a draft, then navigate up -> up -> down -> down back to draft
    fireEvent.change(logInput, { target: { value: 'my draft' } });
    fireEvent.keyDown(logInput, { key: 'ArrowUp' });
    expect(logInput.value).toBe('/roll 2d20kh1 + 3');

    fireEvent.keyDown(logInput, { key: 'ArrowUp' });
    expect(logInput.value).toBe('First note');

    fireEvent.keyDown(logInput, { key: 'ArrowDown' });
    expect(logInput.value).toBe('/roll 2d20kh1 + 3');

    fireEvent.keyDown(logInput, { key: 'ArrowDown' });
    expect(logInput.value).toBe('my draft');
  });

  it('renders structured PF2e stat blocks with clickable strikes and saves', () => {
    const onRoll = vi.fn();
    render(
      <Pf2eStatBlock
        onRoll={onRoll}
        character={{
          id: 'pf2e-test',
          system: 'pf2e',
          name: 'Goblin Warrior',
          hp: 6,
          totalHp: 6,
          ac: 16,
          initiative: 0,
          initiativeBonus: 2,
          statuses: [],
          bgColor: 'bg-green-500',
          bgImageKey: '',
          challenge: { label: '-1', numeric: -1 },
          notes: '',
          statBlock: {
            system: 'pf2e',
            level: -1,
            size: 'Small',
            rarity: 'common',
            traits: ['Goblin', 'Humanoid'],
            ac: 16,
            acDetails: '',
            hp: 6,
            hpDetails: '',
            perception: 2,
            senses: ['Darkvision'],
            speed: '25 ft.',
            abilities: { str: 0, dex: 3, con: 1, int: 0, wis: -1, cha: 1 },
            saves: { fortitude: 5, reflex: 7, will: 3 },
            skills: { Stealth: 6 },
            languages: ['Goblin'],
            immunities: [],
            weaknesses: [],
            resistances: [],
            passives: [],
            strikes: [
              {
                name: 'Dogslicer',
                attackType: 'melee',
                bonus: 8,
                damage: ['1d6 slashing'],
                traits: ['agile', 'finesse'],
                description: '',
              },
            ],
            actions: [],
            spellcasting: [],
            equipment: [],
            publicNotes: '',
          },
        }}
      />,
    );

    expect(screen.getByText('Creature -1')).toBeInTheDocument();
    expect(screen.getByText('Dogslicer')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+8' }));
    expect(onRoll).toHaveBeenCalledWith('1d20+8');
    fireEvent.click(screen.getByRole('button', { name: '1d6' }));
    expect(onRoll).toHaveBeenCalledWith('1d6');
  });

  it('lazy-loads 5e SRD spellbook and renders expandable inline spell descriptions with clickable dice', async () => {
    resetDnd5eSpellCache();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          format: 'initiative-tracker-spells',
          schemaVersion: 1,
          spells: {
            fireball: {
              name: 'Fireball',
              level: 3,
              school: 'Evocation',
              castingTime: '1 action',
              range: '150 feet',
              components: 'V, S, M',
              duration: 'Instantaneous',
              concentration: false,
              ritual: false,
              description: 'Each creature takes 8d6 fire damage on a failed save.',
              higherLevel: 'Damage increases by 1d6 per slot level above 3rd.',
            },
          },
        }),
      }),
    );

    const onRoll = vi.fn();
    render(
      <Dnd5eStatBlock
        onRoll={onRoll}
        character={{
          id: 'mage-test',
          system: 'dnd5e',
          name: 'Archmage',
          hp: 99,
          totalHp: 99,
          ac: 15,
          initiative: 0,
          initiativeBonus: 2,
          statuses: [],
          bgColor: 'bg-indigo-500',
          bgImageKey: '',
          challenge: { label: '12', numeric: 12 },
          notes: '',
          statBlock: {
            system: 'dnd5e',
            size: 'Medium',
            type: 'humanoid',
            subtype: 'any race',
            alignment: 'any alignment',
            ac: 15,
            hp: 99,
            hitDice: '18d8 + 18',
            speed: '30 ft.',
            abilities: { str: 10, dex: 14, con: 12, int: 20, wis: 15, cha: 16 },
            saves: { int: 9, wis: 6 },
            skills: { Arcana: 13 },
            damageVulnerabilities: '',
            damageResistances: '',
            damageImmunities: '',
            conditionImmunities: '',
            senses: 'passive Perception 12',
            languages: 'any six languages',
            xp: 8400,
            proficiencyBonus: 4,
            traits: [],
            spellcasting: [
              {
                name: 'Spellcasting',
                header: 'Spell save DC 17, +9 to hit with spell attacks.',
                groups: [
                  {
                    label: '3rd level (3 slots)',
                    spells: [{ name: 'fireball', slug: 'fireball' }],
                  },
                ],
              },
            ],
            actions: [],
            reactions: [],
            legendaryActions: [],
          },
        }}
      />,
    );

    // Wait for lazy spellbook fetch to populate Fireball's description
    const dmgRollBtn = await screen.findByRole('button', { name: '8d6' });
    expect(screen.getByText(/3rd-lvl Evocation/i)).toBeInTheDocument();
    fireEvent.click(dmgRollBtn);
    expect(onRoll).toHaveBeenCalledWith('8d6');
  });
});
