import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

import { CompendiumDrawer } from '../src/components/compendium/CompendiumDrawer';
import { DetailsInspector } from '../src/components/inspector/DetailsInspector';
import { CompendiumDataModal } from '../src/components/modals/CompendiumDataModal';
import { SelectionActionBar } from '../src/components/shelf/SelectionActionBar';
import { useTrackerStore } from '../src/state/useTrackerStore';
import { putCharacter, putCharactersBulk } from '../src/storage/db';
import { exportCompendiumToJson } from '../src/storage/importExport';

const MOCK_DND_PACK = {
  format: 'initiative-tracker-pack',
  schemaVersion: 1,
  packId: 'dnd_5e',
  name: 'D&D 5e SRD',
  system: 'dnd5e',
  count: 2,
  entries: [
    {
      id: 'dnd5e:aboleth',
      system: 'dnd5e',
      name: 'Aboleth',
      hp: 135,
      ac: 17,
      initiativeBonus: -1,
      challenge: { label: '10', numeric: 10 },
    },
    {
      id: 'dnd5e:acolyte',
      system: 'dnd5e',
      name: 'Acolyte',
      hp: 9,
      ac: 10,
      initiativeBonus: 0,
      challenge: { label: '1/4', numeric: 0.25 },
    },
  ],
};

const MOCK_PF2E_PACK = {
  format: 'initiative-tracker-pack',
  schemaVersion: 1,
  packId: 'pf2e_core',
  name: 'PF2e Monster Core',
  system: 'pf2e',
  count: 1,
  entries: [
    {
      id: 'pf2e:adamantine-dragon',
      system: 'pf2e',
      name: 'Adamantine Dragon',
      hp: 220,
      ac: 33,
      initiativeBonus: 23,
      challenge: { label: '14', numeric: 14 },
      notes: 'Ancient earth dragon.',
    },
  ],
};

describe('Tabbed CompendiumDrawer, Reference Packs & Contextual SelectionActionBar', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await useTrackerStore.getState().resetAllData();
    vi.clearAllMocks();

    useTrackerStore.setState({
      isCompendiumOpen: true,
      referencePacks: {},
      loadingPackIds: {},
      availablePacks: [
        {
          id: 'dnd_5e',
          name: 'D&D 5e SRD',
          shortLabel: 'D&D 5e',
          system: 'dnd5e',
          file: 'dnd_5e.json',
          count: 2,
        },
        {
          id: 'pf2e_core',
          name: 'PF2e Monster Core',
          shortLabel: 'PF2e Core',
          system: 'pf2e',
          file: 'pf2e_core.json',
          count: 1,
        },
      ],
    });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url: string) => {
        if (url.endsWith('dnd_5e.json')) {
          return { ok: true, json: async () => MOCK_DND_PACK };
        }
        if (url.endsWith('pf2e_core.json')) {
          return { ok: true, json: async () => MOCK_PF2E_PACK };
        }
        return { ok: false, status: 404 };
      }),
    );
  });

  it('browses a reference pack read-only without mutating My Library or writing to IndexedDB', async () => {
    render(<CompendiumDrawer />);

    expect(useTrackerStore.getState().compendiumOrder).toHaveLength(1);

    // Click the D&D 5e tab
    fireEvent.click(screen.getByRole('tab', { name: /D&D 5e \(2\)/ }));

    await waitFor(() => {
      expect(useTrackerStore.getState().referencePacks.dnd_5e).toHaveLength(2);
    });

    // My Library and IndexedDB remain untouched!
    expect(useTrackerStore.getState().compendiumOrder).toHaveLength(1);
    expect(putCharactersBulk).not.toHaveBeenCalled();
    expect(screen.getByText('Read-only pack')).toBeInTheDocument();
    expect(screen.getByText('D&D 5e SRD (2)')).toBeInTheDocument();

    // Filter by min CR = 5 -> only Aboleth (CR 10) matches
    fireEvent.change(screen.getByLabelText('Min CR or Level'), {
      target: { value: '5' },
    });
    expect(screen.getByText('D&D 5e SRD (1 / 2)')).toBeInTheDocument();
  });

  it('searches across All Sources (My Library + all Reference Packs) on demand', async () => {
    render(<CompendiumDrawer />);

    fireEvent.click(screen.getByRole('button', { name: 'All Sources' }));

    await waitFor(() => {
      // 1 Goblin in My Library + 2 in D&D 5e + 1 in PF2e = 4 total
      expect(screen.getByText('All Sources (4)')).toBeInTheDocument();
    });

    // Search "Dragon" across all sources -> finds PF2e Adamantine Dragon
    fireEvent.change(screen.getByLabelText('Search compendium'), {
      target: { value: 'Dragon' },
    });
    expect(screen.getByText('All Sources (1 / 4)')).toBeInTheDocument();

    // Search "Goblin" -> finds Goblin in My Library
    fireEvent.change(screen.getByLabelText('Search compendium'), {
      target: { value: 'Goblin' },
    });
    expect(screen.getByText('All Sources (1 / 4)')).toBeInTheDocument();
  });

  it('supports saving one reference entry or importing an entire pack to My Library', async () => {
    render(<CompendiumDrawer />);

    fireEvent.click(screen.getByRole('tab', { name: /D&D 5e \(2\)/ }));
    await waitFor(() => {
      expect(useTrackerStore.getState().referencePacks.dnd_5e).toHaveLength(2);
    });

    // Save single entry directly via store/action
    const aboleth = useTrackerStore.getState().referencePacks.dnd_5e[0];
    act(() => {
      useTrackerStore.getState().copyEntryToLibrary(aboleth);
    });
    expect(useTrackerStore.getState().compendiumOrder).toHaveLength(2);
    expect(putCharacter).toHaveBeenCalledTimes(1);

    // Import All to My Library button
    fireEvent.click(screen.getByRole('button', { name: /Import All to My Library/ }));
    await waitFor(() => {
      expect(useTrackerStore.getState().compendiumOrder).toHaveLength(4);
    });
  });

  it('opens read-only reference preview in DetailsInspector with Add to Shelf & Save to Library', async () => {
    render(
      <>
        <CompendiumDrawer />
        <DetailsInspector />
      </>,
    );

    await act(async () => {
      await useTrackerStore.getState().ensureReferencePackLoaded('pf2e_core');
      const dragon = useTrackerStore.getState().referencePacks.pf2e_core[0];
      useTrackerStore.getState().openReferencePreview(dragon, 'PF2e Core');
    });

    expect(useTrackerStore.getState().isInspectorOpen).toBe(true);
    const inspector = screen.getByTestId('details-inspector');
    expect(within(inspector).getByText('Adamantine Dragon')).toBeInTheDocument();
    expect(within(inspector).getByText('PF2e Core')).toBeInTheDocument();
    expect(
      within(inspector).queryByRole('button', { name: 'Edit Notes' }),
    ).not.toBeInTheDocument();
    expect(
      within(inspector).queryByRole('button', { name: 'Edit Stat Block' }),
    ).not.toBeInTheDocument();
    expect(
      within(inspector).queryByRole('button', { name: 'Edit #s' }),
    ).not.toBeInTheDocument();
    expect(
      within(inspector).getByRole('button', { name: /Add to Shelf/ }),
    ).toBeInTheDocument();
    expect(
      within(inspector).getByRole('button', { name: /Save to Library/ }),
    ).toBeInTheDocument();

    // Clicking Add to Shelf spawns it on the shelf while keeping non-blocking Inspector open
    fireEvent.click(within(inspector).getByRole('button', { name: /Add to Shelf/ }));
    expect(useTrackerStore.getState().isInspectorOpen).toBe(true);
    expect(useTrackerStore.getState().shelfOrder).toHaveLength(6);
  });

  it('exports My Library with versioned envelope and validates JSON import', async () => {
    const libraryChars = useTrackerStore
      .getState()
      .compendiumOrder.map((id) => useTrackerStore.getState().characters[id]);
    const exported = JSON.parse(await exportCompendiumToJson(libraryChars));
    expect(exported.format).toBe('initiative-tracker-library');
    expect(exported.schemaVersion).toBe(1);
    expect(exported.count).toBe(1);
    expect(Array.isArray(exported.entries)).toBe(true);

    useTrackerStore.getState().setActiveModal('compendiumData');
    render(<CompendiumDataModal />);

    const textarea = await screen.findByLabelText('Compendium JSON');
    fireEvent.change(textarea, { target: { value: '{not valid json' } });
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    await waitFor(() => {
      expect(
        screen.getByText(/Expected property name|Unexpected token|JSON/i),
      ).toBeInTheDocument();
    });

    // Valid versioned envelope import
    fireEvent.change(textarea, {
      target: {
        value: JSON.stringify({
          format: 'initiative-tracker-library',
          schemaVersion: 1,
          entries: [{ name: 'Custom Ogre', hp: 59, totalHp: 59, challenge: '2' }],
        }),
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    await waitFor(() => {
      expect(useTrackerStore.getState().activeModal).toBe('none');
    });
    const compIds = useTrackerStore.getState().compendiumOrder;
    expect(compIds).toHaveLength(1);
    expect(useTrackerStore.getState().characters[compIds[0]].name).toBe('Custom Ogre');
  });

  it('renders floating SelectionActionBar only on selection with exact zone-specific actions', async () => {
    render(
      <>
        <SelectionActionBar />
        <DetailsInspector />
      </>,
    );

    // 0. Nothing selected -> SelectionActionBar is hidden
    expect(
      screen.queryByRole('toolbar', { name: 'Selected character actions' }),
    ).not.toBeInTheDocument();

    // 1. Shelf card selected -> Details, Style, Status, Copy, Save to Library, Remove (no Add to Shelf)
    const shelfId = useTrackerStore.getState().shelfOrder[1];
    act(() => {
      useTrackerStore.getState().selectCard(shelfId, 'shelf', false);
    });
    const shelfBar = screen.getByRole('toolbar', { name: 'Selected character actions' });
    expect(within(shelfBar).getByText('1 Shelf')).toBeInTheDocument();
    expect(within(shelfBar).getByRole('button', { name: 'Details' })).toBeInTheDocument();
    expect(within(shelfBar).getByRole('button', { name: 'Style' })).toBeInTheDocument();
    expect(within(shelfBar).getByRole('button', { name: 'Status' })).toBeInTheDocument();
    expect(within(shelfBar).getByRole('button', { name: 'Copy' })).toBeInTheDocument();
    expect(
      within(shelfBar).getByRole('button', { name: 'Save to Library' }),
    ).toBeInTheDocument();
    expect(within(shelfBar).getByRole('button', { name: 'Remove' })).toBeInTheDocument();
    expect(
      within(shelfBar).queryByRole('button', { name: 'Add to Shelf' }),
    ).not.toBeInTheDocument();

    // 2. Selecting a My Library card clears shelf focus; Status & Save to Library hidden; Add to Shelf shown
    const libId = useTrackerStore.getState().compendiumOrder[0];
    act(() => {
      useTrackerStore.getState().selectCard(libId, 'compendium', false);
    });
    expect(useTrackerStore.getState().selectedZone).toBe('compendium');
    expect(useTrackerStore.getState().selectedIds).toEqual([libId]);
    const libBar = screen.getByRole('toolbar', { name: 'Selected character actions' });
    expect(within(libBar).getByText('1 Library')).toBeInTheDocument();
    expect(
      within(libBar).getByRole('button', { name: 'Add to Shelf' }),
    ).toBeInTheDocument();
    expect(within(libBar).getByRole('button', { name: 'Details' })).toBeInTheDocument();
    expect(within(libBar).getByRole('button', { name: 'Copy' })).toBeInTheDocument();
    expect(within(libBar).getByRole('button', { name: 'Remove' })).toBeInTheDocument();
    expect(
      within(libBar).queryByRole('button', { name: 'Status' }),
    ).not.toBeInTheDocument();
    expect(
      within(libBar).queryByRole('button', { name: 'Save to Library' }),
    ).not.toBeInTheDocument();

    // 3. Selecting a Reference Pack card clears library focus; ONLY Add to Shelf, Details, Save to Library shown
    await act(async () => {
      await useTrackerStore.getState().ensureReferencePackLoaded('pf2e_core');
      const dragon = useTrackerStore.getState().referencePacks.pf2e_core[0];
      useTrackerStore.getState().selectReferenceCard(dragon, 'PF2e Core', false);
    });
    expect(useTrackerStore.getState().selectedZone).toBe('reference');
    const refBar = screen.getByRole('toolbar', { name: 'Selected character actions' });
    expect(within(refBar).getByText('1 Reference')).toBeInTheDocument();
    expect(
      within(refBar).getByRole('button', { name: 'Add to Shelf' }),
    ).toBeInTheDocument();
    expect(within(refBar).getByRole('button', { name: 'Details' })).toBeInTheDocument();
    expect(
      within(refBar).getByRole('button', { name: 'Save to Library' }),
    ).toBeInTheDocument();
    expect(
      within(refBar).queryByRole('button', { name: 'Style' }),
    ).not.toBeInTheDocument();
    expect(
      within(refBar).queryByRole('button', { name: 'Status' }),
    ).not.toBeInTheDocument();
    expect(
      within(refBar).queryByRole('button', { name: 'Copy' }),
    ).not.toBeInTheDocument();
    expect(
      within(refBar).queryByRole('button', { name: 'Remove' }),
    ).not.toBeInTheDocument();

    // Clicking Details opens DetailsInspector in read-only mode
    fireEvent.click(within(refBar).getByRole('button', { name: 'Details' }));
    expect(useTrackerStore.getState().isInspectorOpen).toBe(true);
    expect(
      within(screen.getByTestId('details-inspector')).getByText('Adamantine Dragon'),
    ).toBeInTheDocument();

    // Clicking Add to Shelf spawns the selected reference entry onto the shelf and shows toast
    fireEvent.click(within(refBar).getByRole('button', { name: 'Add to Shelf' }));
    expect(useTrackerStore.getState().shelfOrder).toHaveLength(6);
    expect(useTrackerStore.getState().toast?.kind).toBe('tracker');

    // Clicking Save to Library copies the selected reference entry to My Library and shows toast
    fireEvent.click(within(refBar).getByRole('button', { name: 'Save to Library' }));
    expect(useTrackerStore.getState().compendiumOrder).toHaveLength(2);
    expect(useTrackerStore.getState().toast?.kind).toBe('library');
  });

  it('offsets SelectionActionBar above open Combat Log, scopes visibility to active mobile tab, and supports mouse & touch dragging', () => {
    render(<SelectionActionBar />);

    const shelfId = useTrackerStore.getState().shelfOrder[1];
    act(() => {
      useTrackerStore.getState().selectCard(shelfId, 'shelf', false);
      useTrackerStore.setState({ isLogOpen: false, mobileActiveTab: 'tracker' });
    });

    const bar = screen.getByRole('toolbar', { name: 'Selected character actions' });
    expect(bar).toHaveAttribute('data-log-offset', 'false');
    expect(bar).toHaveAttribute('data-mobile-visible', 'true');
    expect(bar.className).toContain('lg:bottom-6');

    // Switching mobile tab to Details or Log hides the Shelf action bar on mobile
    act(() => {
      useTrackerStore.getState().setMobileActiveTab('details');
    });
    expect(bar).toHaveAttribute('data-mobile-visible', 'false');
    expect(bar.className).toContain('hidden lg:flex');

    act(() => {
      useTrackerStore.getState().setMobileActiveTab('tracker');
      useTrackerStore.setState({ isLogOpen: true });
    });
    expect(bar).toHaveAttribute('data-mobile-visible', 'true');
    expect(bar).toHaveAttribute('data-log-offset', 'true');
    expect(bar.className).toContain('lg:bottom-[226px]');

    // Dragging the handle via mouse repositions the bar; double-clicking resets it
    const dragHandle = within(bar).getByRole('button', { name: 'Drag action bar' });
    fireEvent.mouseDown(dragHandle, { button: 0, clientX: 400, clientY: 500 });
    fireEvent.mouseMove(window, { clientX: 520, clientY: 320 });
    fireEvent.mouseUp(window);
    expect(bar).toHaveAttribute('data-dragged', 'true');

    fireEvent.doubleClick(dragHandle);
    expect(bar).toHaveAttribute('data-dragged', 'false');

    // Touch dragging also repositions the bar for mobile users
    fireEvent.touchStart(dragHandle, { touches: [{ clientX: 200, clientY: 600 }] });
    fireEvent.touchMove(window, { touches: [{ clientX: 160, clientY: 300 }] });
    fireEvent.touchEnd(window);
    expect(bar).toHaveAttribute('data-dragged', 'true');
  });
});
