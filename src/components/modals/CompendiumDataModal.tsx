import { useEffect, useState } from 'react';
import { useTrackerStore } from '../../state/useTrackerStore';
import { exportCompendiumToJson } from '../../storage/importExport';

export function CompendiumDataModal() {
  const activeModal = useTrackerStore((s) => s.activeModal);
  const setActiveModal = useTrackerStore((s) => s.setActiveModal);
  const compendiumOrder = useTrackerStore((s) => s.compendiumOrder);
  const characters = useTrackerStore((s) => s.characters);
  const replaceCompendiumFromJson = useTrackerStore(
    (s) => s.replaceCompendiumFromJson,
  );
  const clearLibrary = useTrackerStore((s) => s.clearLibrary);
  const addLog = useTrackerStore((s) => s.addLog);

  const [jsonText, setJsonText] = useState('');
  const [originalText, setOriginalText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (activeModal !== 'compendiumData') return;
    setError(null);
    const items = compendiumOrder.map((id) => characters[id]).filter(Boolean);
    void exportCompendiumToJson(items).then((serialized) => {
      setJsonText(serialized);
      setOriginalText(serialized);
    });
  }, [activeModal, compendiumOrder, characters]);

  if (activeModal !== 'compendiumData') return null;

  const handleSave = async () => {
    if (jsonText === originalText) {
      setActiveModal('none');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const count = await replaceCompendiumFromJson(jsonText);
      addLog({
        kind: 'system',
        message: `Imported ${count} compendium entries from JSON.`,
      });
      setActiveModal('none');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Invalid JSON format. Please provide an array of character objects.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Compendium Data Import and Export"
      onClick={() => setActiveModal('none')}
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-2xl h-full max-h-[80vh] flex flex-col"
      >
        <div className="flex justify-between items-center mb-3 flex-shrink-0 gap-2 flex-wrap">
          <h2 className="text-xl font-bold text-gray-800">
            My Library Data (Import / Export)
          </h2>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={saving || compendiumOrder.length === 0}
              onClick={async () => {
                if (
                  window.confirm(
                    `Clear all ${compendiumOrder.length} entries from My Library? (Your active tracker will not be affected.)`,
                  )
                ) {
                  await clearLibrary();
                  setActiveModal('none');
                }
              }}
              className="bg-red-700 hover:bg-red-800 disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed text-white font-bold py-2 px-3.5 rounded-lg text-sm cursor-pointer transition-colors"
            >
              Clear Library
            </button>
            <button
              type="button"
              onClick={() => setActiveModal('none')}
              className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-semibold py-2 px-4 rounded-lg text-sm cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-lg text-sm shadow cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Done'}
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-3 p-2.5 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md">
            {error}
          </div>
        )}

        <textarea
          aria-label="Compendium JSON"
          value={jsonText}
          onChange={(e) => setJsonText(e.target.value)}
          className="flex-1 w-full p-3 border border-gray-300 rounded-md bg-gray-50 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
        />
      </div>
    </div>
  );
}
