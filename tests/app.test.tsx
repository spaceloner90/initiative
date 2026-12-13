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
import { setThemeId, setWidgetsEnabled } from '../src/theme/useTheme';

describe('Initiative Tracker UI feature tests', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    setThemeId('parchment');
    setWidgetsEnabled(true);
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

    const shelf = screen.getByTestId('initiative-shelf');
    expect(within(shelf).getAllByText('Goblin 1').length).toBeGreaterThan(0);
    expect(within(shelf).getAllByText('Goblin 3').length).toBeGreaterThan(0);
    expect(
      within(shelf).getAllByText('Hector the Well-Endowed').length,
    ).toBeGreaterThan(0);

    // Edit Goblin 1 HP using arithmetic expression "7 - 2" -> 5
    const hpSpan = screen.getByLabelText('Current HP for Goblin 1');
    fireEvent.click(hpSpan);
    const hpInput = screen.getByLabelText('Current HP for Goblin 1');
    fireEvent.change(hpInput, { target: { value: '7 - 2' } });
    fireEvent.keyDown(hpInput, { key: 'Enter' });
    expect(screen.getByLabelText('Current HP for Goblin 1')).toHaveTextContent('5');

    // Toggle Hide HP -> Goblin 1 shows "2 damage", Goblin 3 shows "3 damage"
    fireEvent.click(screen.getByRole('button', { name: 'Hide HP' }));
    expect(within(shelf).getByText('2 damage')).toBeInTheDocument();
    expect(within(shelf).getByText('3 damage')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show HP' })).toBeInTheDocument();
  });

  it('supports keyboard shortcuts for turns, statuses, and shortcuts help modal', () => {
    render(<App />);

    // Space advances turn (Turn Marker starts at index 0 -> moves to end -> Turn becomes 2)
    fireEvent.keyDown(window, { code: 'Space', key: ' ' });
    expect(screen.getByLabelText('Edit turn number')).toHaveTextContent('2');

    // Backspace rewinds turn back to 1
    fireEvent.keyDown(window, { code: 'Backspace', key: 'Backspace' });
    expect(screen.getByLabelText('Edit turn number')).toHaveTextContent('1');

    // Select Goblin 1 and open Status Modal with 'S', press Digit2 ('🔥')
    const shelf = screen.getByTestId('initiative-shelf');
    const goblinCard = within(shelf)
      .getAllByText('Goblin 1')[0]
      .closest('[data-card-id]') as HTMLElement;
    fireEvent.click(goblinCard.firstElementChild!);
    fireEvent.keyDown(window, { code: 'KeyS', key: 's' });
    expect(
      screen.getByRole('dialog', { name: 'Select a Status Effect' }),
    ).toBeInTheDocument();

    fireEvent.keyDown(window, { code: 'Digit2', key: '2' });
    fireEvent.keyDown(window, { key: 'Escape' });

    expect(within(goblinCard).getAllByText('🔥').length).toBeGreaterThan(0);

    // '?' opens Keyboard Shortcuts modal
    fireEvent.keyDown(window, { key: '?' });
    expect(
      screen.getByRole('dialog', { name: 'Keyboard Shortcuts' }),
    ).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(
      screen.queryByRole('dialog', { name: 'Keyboard Shortcuts' }),
    ).not.toBeInTheDocument();

    // Desktop hotkey hint strip below shelf opens Keyboard Shortcuts modal on click
    const hintStrip = screen.getByLabelText('Desktop keyboard shortcuts hint');
    fireEvent.click(within(hintStrip).getByRole('button', { name: /All shortcuts/i }));
    expect(
      screen.getByRole('dialog', { name: 'Keyboard Shortcuts' }),
    ).toBeInTheDocument();
  });

  it('opens non-blocking DetailsInspector on double-click, logs named rolls, edits notes, and updates Appearance', () => {
    render(<App />);

    const shelf = screen.getByTestId('initiative-shelf');
    const goblinWrapper = within(shelf)
      .getAllByText('Goblin 1')[0]
      .closest('[data-card-id]') as HTMLElement;
    const goblinDesktopCard = goblinWrapper.firstElementChild as HTMLElement;

    // Double-click opens non-blocking DetailsInspector (no modal dialog blocking shelf)
    fireEvent.doubleClick(goblinDesktopCard);
    expect(useTrackerStore.getState().isInspectorOpen).toBe(true);

    const inspector = screen.getByTestId('details-inspector');
    expect(within(inspector).getAllByText('Goblin 1').length).toBeGreaterThan(0);
    expect(within(inspector).getByText('Nimble Escape.')).toBeInTheDocument();
    expect(within(inspector).getByText('Scimitar.')).toBeInTheDocument();

    // Click structured Stealth +6 skill roll chip -> logs named roll + shows toast & Log unread alert
    fireEvent.click(within(inspector).getByRole('button', { name: 'Stealth +6' }));
    const logDisplay = screen.getByTestId('log-display');
    expect(within(logDisplay).getByText('Goblin 1 — Stealth')).toBeInTheDocument();
    expect(within(logDisplay).getByText('(1d20+6)')).toBeInTheDocument();
    expect(screen.getByTestId('toast-notification')).toHaveTextContent(
      /Goblin 1 — Stealth/,
    );
    const mobileNav = screen.getByRole('navigation', { name: 'Mobile navigation' });
    expect(
      within(mobileNav).getByRole('button', { name: /Log/i }),
    ).toHaveAttribute('data-unread', '1');
    // Visiting Log tab clears the unread alert
    fireEvent.click(within(mobileNav).getByRole('button', { name: /Log/i }));
    expect(
      within(mobileNav).getByRole('button', { name: /Log/i }),
    ).not.toHaveAttribute('data-unread');

    // Switch to Edit Notes, add custom note & save
    fireEvent.click(within(inspector).getByRole('button', { name: 'Edit Notes' }));
    const textarea = within(inspector).getByLabelText(/GM Notes/i);
    fireEvent.change(textarea, {
      target: { value: 'Carries a rusty key. Trap deals 2d4 damage.' },
    });
    fireEvent.click(within(inspector).getByRole('button', { name: 'Save' }));

    expect(within(inspector).getByText(/Carries a rusty key/)).toBeInTheDocument();
    expect(within(inspector).getByRole('button', { name: '2d4' })).toBeInTheDocument();

    // Open touch-friendly Appearance controls: picking a color preserves portrait image!
    fireEvent.click(within(inspector).getByRole('button', { name: 'Appearance' }));
    const goblinId = goblinWrapper.dataset.cardId!;
    const originalImg = useTrackerStore.getState().characters[goblinId].bgImageKey;
    expect(originalImg).toBeTruthy();

    fireEvent.click(
      within(inspector).getByRole('button', { name: 'Set card color bg-rose-500' }),
    );
    expect(useTrackerStore.getState().characters[goblinId].bgColor).toBe('bg-rose-500');
    expect(useTrackerStore.getState().characters[goblinId].bgImageKey).toBe(originalImg);

    // Explicit Clear Image button removes portrait while preserving the chosen color
    fireEvent.click(within(inspector).getByRole('button', { name: 'Clear Image' }));
    expect(useTrackerStore.getState().characters[goblinId].bgImageKey).toBe('');
    expect(useTrackerStore.getState().characters[goblinId].bgColor).toBe('bg-rose-500');
  });

  it('supports inline stat tweaking and full structured/JSON Stat Block editing for shelf monsters', () => {
    render(<App />);

    const shelf = screen.getByTestId('initiative-shelf');
    const goblinWrapper = within(shelf)
      .getAllByText('Goblin 1')[0]
      .closest('[data-card-id]') as HTMLElement;
    const goblinId = goblinWrapper.dataset.cardId!;
    fireEvent.doubleClick(goblinWrapper.firstElementChild!);

    const inspector = screen.getByTestId('details-inspector');

    // 1. Inline edit AC 15 -> 18 directly in the stat block
    fireEvent.click(within(inspector).getByRole('button', { name: 'Stat block AC' }));
    const acInput = within(inspector).getByRole('textbox', { name: 'Stat block AC' });
    fireEvent.change(acInput, { target: { value: '18' } });
    fireEvent.keyDown(acInput, { key: 'Enter' });
    expect(useTrackerStore.getState().characters[goblinId].ac).toBe(18);
    expect(
      (useTrackerStore.getState().characters[goblinId].statBlock as { ac: number }).ac,
    ).toBe(18);

    // 2. Inline edit DEX score 14 -> 18 -> roll chip recalculates to (+4)
    fireEvent.click(
      within(inspector).getByRole('button', { name: 'Stat block DEX score' }),
    );
    const dexInput = within(inspector).getByRole('textbox', {
      name: 'Stat block DEX score',
    });
    fireEvent.change(dexInput, { target: { value: '18' } });
    fireEvent.keyDown(dexInput, { key: 'Enter' });
    expect(within(inspector).getByRole('button', { name: '(+4)' })).toBeInTheDocument();

    // 3. Toggle inline "Edit #s" -> edit Stealth skill +6 -> +9 -> click Done
    fireEvent.click(within(inspector).getByRole('button', { name: 'Edit #s' }));
    fireEvent.click(
      within(inspector).getByRole('button', { name: 'Stealth skill bonus' }),
    );
    const stealthInput = within(inspector).getByRole('textbox', {
      name: 'Stealth skill bonus',
    });
    fireEvent.change(stealthInput, { target: { value: '9' } });
    fireEvent.keyDown(stealthInput, { key: 'Enter' });
    fireEvent.click(within(inspector).getByRole('button', { name: 'Done' }));
    expect(
      within(inspector).getByRole('button', { name: 'Stealth +9' }),
    ).toBeInTheDocument();

    // 4. Open full structured Stat Block Editor -> change Speed & add Action -> Save
    fireEvent.click(within(inspector).getByRole('button', { name: 'Edit Stat Block' }));
    const speedInput = within(inspector).getByLabelText('Edit Speed');
    fireEvent.change(speedInput, { target: { value: '40 ft., climb 20 ft.' } });
    fireEvent.click(within(inspector).getByRole('button', { name: 'Save' }));
    expect(within(inspector).getByText('40 ft., climb 20 ft.')).toBeInTheDocument();

    // 5. JSON tab validates invalid syntax before saving
    fireEvent.click(within(inspector).getByRole('button', { name: 'Edit Stat Block' }));
    fireEvent.click(within(inspector).getByRole('tab', { name: 'JSON' }));
    const jsonBox = within(inspector).getByLabelText('Raw Stat Block JSON');
    fireEvent.change(jsonBox, { target: { value: '{broken json' } });
    fireEvent.click(within(inspector).getByRole('button', { name: 'Save' }));
    expect(within(inspector).getByRole('alert')).toBeInTheDocument();
    fireEvent.click(within(inspector).getByRole('button', { name: 'Cancel' }));
  });

  it('updates Active Turn banner on Next/Last Turn, shows clean empty DetailsInspector without Follow Turn, and live-updates on single-click', () => {
    render(<App />);

    // Open Inspector with nothing selected -> shows clean empty state (Follow Turn removed)
    fireEvent.click(
      within(screen.getByRole('banner')).getByRole('button', { name: 'Details' }),
    );
    const inspector = screen.getByTestId('details-inspector');
    const banner = screen.getByTestId('active-turn-widget');
    const nextBtn = screen.getByRole('button', { name: 'Next Turn' });
    const prevBtn = screen.getByRole('button', { name: 'Last Turn' });

    expect(within(inspector).getByText('No character selected')).toBeInTheDocument();

    // Initial state: [TURN_MARKER, Goblin 1, Goblin 2, Goblin 3, Hector]
    expect(within(banner).getByText('Round 1 · Up First')).toBeInTheDocument();
    expect(within(banner).getByText('Goblin 1')).toBeInTheDocument();
    expect(within(banner).getByText('Goblin 2')).toBeInTheDocument();

    // 1st Next Turn steps off Round Marker -> Goblin 1 is now Active Turn (Next: Goblin 2)
    fireEvent.click(nextBtn);
    expect(within(banner).getByText('Active Turn')).toBeInTheDocument();
    expect(within(banner).getByText('Goblin 1')).toBeInTheDocument();
    expect(within(banner).getByText('Goblin 2')).toBeInTheDocument();

    // 2nd Next Turn advances to Goblin 2 (Next: Goblin 3)
    fireEvent.click(nextBtn);
    expect(within(banner).getByText('Goblin 2')).toBeInTheDocument();
    expect(within(banner).getByText('Goblin 3')).toBeInTheDocument();

    // 3rd Next Turn advances to Goblin 3 (Next: Hector the Well-Endowed)
    fireEvent.click(nextBtn);
    expect(within(banner).getByText('Goblin 3')).toBeInTheDocument();
    expect(within(banner).getByText('Hector the Well-Endowed')).toBeInTheDocument();

    // Last Turn rewinds back to Goblin 2 (Next: Goblin 3)
    fireEvent.click(prevBtn);
    expect(within(banner).getByText('Goblin 2')).toBeInTheDocument();
    expect(within(banner).getByText('Goblin 3')).toBeInTheDocument();

    // Single-click Goblin 1 on shelf -> Inspector live-updates immediately
    const shelf = screen.getByTestId('initiative-shelf');
    const goblin1Wrapper = within(shelf)
      .getAllByText('Goblin 1')[0]
      .closest('[data-card-id]') as HTMLElement;
    fireEvent.click(goblin1Wrapper.firstElementChild!);
    expect(within(inspector).getAllByText('Goblin 1').length).toBeGreaterThan(0);

    // Clicking Style in SelectionActionBar opens Appearance controls immediately
    const actionBar = screen.getByRole('toolbar', { name: 'Selected character actions' });
    fireEvent.click(within(actionBar).getByRole('button', { name: 'Style' }));
    expect(within(inspector).getByLabelText('Image URL')).toBeInTheDocument();

    // Clearing selection keeps Goblin 1 open in DetailsInspector (decoupled from transient selection!)
    fireEvent.click(within(actionBar).getByRole('button', { name: 'Clear selection' }));
    expect(within(inspector).getAllByText('Goblin 1').length).toBeGreaterThan(0);
    expect(
      screen.queryByRole('toolbar', { name: 'Selected character actions' }),
    ).not.toBeInTheDocument();
  });

  it('prompts for confirmation before rolling initiatives when combat has already progressed', () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<App />);

    // Advance turn so turnNumber becomes 2
    fireEvent.click(screen.getByRole('button', { name: 'Next Turn' }));
    expect(useTrackerStore.getState().turnNumber).toBe(2);

    // Clicking Roll Initiatives asks for confirmation; cancelling keeps Round 2 intact
    fireEvent.click(screen.getByRole('button', { name: 'Roll Initiatives' }));
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(useTrackerStore.getState().turnNumber).toBe(2);

    // Confirming rolls initiatives and resets to Round 1
    confirmSpy.mockReturnValue(true);
    fireEvent.click(screen.getByRole('button', { name: 'Roll Initiatives' }));
    expect(useTrackerStore.getState().turnNumber).toBe(1);
    confirmSpy.mockRestore();
  });

  it('switches swappable color themes and toggles aesthetic widgets without mutating tracker state', () => {
    render(<App />);

    expect(document.documentElement.dataset.theme).toBe('parchment');
    expect(screen.getByTestId('active-turn-widget')).toBeInTheDocument();

    // Open overflow menu -> switch theme to Obsidian
    fireEvent.click(screen.getByRole('button', { name: 'More options' }));
    fireEvent.click(screen.getByRole('radio', { name: /Obsidian/i }));
    expect(document.documentElement.dataset.theme).toBe('obsidian');

    // Toggle Encounter Widgets off -> banner hides, shelf cards remain untouched
    fireEvent.click(screen.getByRole('switch', { name: /Encounter Widgets/i }));
    expect(screen.queryByTestId('active-turn-widget')).not.toBeInTheDocument();
    expect(useTrackerStore.getState().shelfOrder).toHaveLength(5);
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

  it('renders structured PF2e stat blocks with clickable named strikes and saves', () => {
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

    expect(screen.getByText(/Creature/)).toHaveTextContent('Creature -1');
    expect(screen.getByText('Dogslicer')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '+8' }));
    expect(onRoll).toHaveBeenCalledWith('1d20+8', 'Goblin Warrior — Dogslicer Strike');
    fireEvent.click(screen.getByRole('button', { name: '1d6' }));
    expect(onRoll).toHaveBeenCalledWith('1d6', 'Goblin Warrior — Dogslicer Damage');
  });

  it('supports inline AC, Level, and Strike bonus editing on PF2e stat blocks', () => {
    const onRoll = vi.fn();
    const onPatch = vi.fn();
    render(
      <Pf2eStatBlock
        onRoll={onRoll}
        onPatchCharacter={onPatch}
        character={{
          id: 'pf2e-edit-test',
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
            traits: ['Goblin'],
            ac: 16,
            acDetails: '',
            hp: 6,
            hpDetails: '',
            perception: 2,
            senses: [],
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
                traits: ['agile'],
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

    // Inline AC tweak
    fireEvent.click(screen.getByRole('button', { name: 'Stat block AC' }));
    const acInput = screen.getByRole('textbox', { name: 'Stat block AC' });
    fireEvent.change(acInput, { target: { value: '19' } });
    fireEvent.keyDown(acInput, { key: 'Enter' });
    expect(onPatch).toHaveBeenCalledWith(
      expect.objectContaining({
        ac: 19,
        statBlock: expect.objectContaining({ ac: 19 }),
      }),
    );

    // Toggle Edit #s -> tweak Strike attack bonus +8 -> +11
    fireEvent.click(screen.getByRole('button', { name: 'Edit #s' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dogslicer attack bonus' }));
    const strikeInput = screen.getByRole('textbox', {
      name: 'Dogslicer attack bonus',
    });
    fireEvent.change(strikeInput, { target: { value: '11' } });
    fireEvent.keyDown(strikeInput, { key: 'Enter' });
    expect(onPatch).toHaveBeenCalledWith(
      expect.objectContaining({
        statBlock: expect.objectContaining({
          strikes: [expect.objectContaining({ name: 'Dogslicer', bonus: 11 })],
        }),
      }),
    );
  });

  it('lazy-loads 5e SRD spellbook and renders expandable inline spell descriptions with named clickable dice', async () => {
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
    expect(onRoll).toHaveBeenCalledWith('8d6', 'Archmage — Fireball');
  });
});
