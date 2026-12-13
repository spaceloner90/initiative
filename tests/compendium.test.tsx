import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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
import { CompendiumDataModal } from '../src/components/modals/CompendiumDataModal';
import { useTrackerStore } from '../src/state/useTrackerStore';

describe('CompendiumDrawer & JSON Import/Export', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await useTrackerStore.getState().resetAllData();
    useTrackerStore.setState({
      isCompendiumOpen: true,
      availablePacks: [
        {
          id: 'dnd_5e',
          name: 'D&D 5e SRD',
          shortLabel: 'D&D 5e',
          system: 'dnd5e',
          file: 'dnd_5e.json',
          count: 2,
        },
      ],
    });
  });

  it('loads a compendium pack and filters by search text and fractional CR', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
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
      }),
    );

    render(<CompendiumDrawer />);

    fireEvent.click(screen.getByRole('button', { name: /D&D 5e \(2\)/ }));

    await waitFor(() => {
      expect(useTrackerStore.getState().compendiumOrder).toHaveLength(3);
    });

    // Filter by min CR = 5 -> only Aboleth (CR 10) matches
    const minCr = screen.getByLabelText('Min CR or Level');
    fireEvent.change(minCr, { target: { value: '5' } });
    expect(screen.getByText('Compendium (1 / 3)')).toBeInTheDocument();

    // Filter by max CR = 1/2 -> Goblin (1/4) and Acolyte (1/4) match
    fireEvent.change(minCr, { target: { value: '' } });
    const maxCr = screen.getByLabelText('Max CR or Level');
    fireEvent.change(maxCr, { target: { value: '1/2' } });
    expect(screen.getByText('Compendium (2 / 3)')).toBeInTheDocument();

    // Search "Aco" -> only Acolyte matches
    const search = screen.getByLabelText('Search compendium');
    fireEvent.change(search, { target: { value: 'Aco' } });
    expect(screen.getByText('Compendium (1 / 3)')).toBeInTheDocument();
  });

  it('validates JSON import in CompendiumDataModal and rejects malformed input', async () => {
    useTrackerStore.getState().setActiveModal('compendiumData');
    render(<CompendiumDataModal />);

    const textarea = await screen.findByLabelText('Compendium JSON');
    fireEvent.change(textarea, { target: { value: '{not valid json' } });
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    await waitFor(() => {
      expect(screen.getByText(/Expected property name|Unexpected token|JSON/i)).toBeInTheDocument();
    });

    // Now supply valid JSON array
    fireEvent.change(textarea, {
      target: {
        value: JSON.stringify([
          { name: 'Custom Ogre', hp: 59, totalHp: 59, challenge: '2' },
        ]),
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
});
