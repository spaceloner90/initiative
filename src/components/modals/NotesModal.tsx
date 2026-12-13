import { BookmarkPlus, Lock, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTrackerStore } from '../../state/useTrackerStore';
import { ClickableRollText } from '../../systems/ClickableRollText';
import { getGameSystem } from '../../systems/registry';
import { SmartPortrait } from '../common/SmartPortrait';

export function NotesModal() {
  const activeModal = useTrackerStore((s) => s.activeModal);
  const setActiveModal = useTrackerStore((s) => s.setActiveModal);
  const selectedIds = useTrackerStore((s) => s.selectedIds);
  const characters = useTrackerStore((s) => s.characters);
  const previewReference = useTrackerStore((s) => s.previewReference);
  const updateSelectedNotesAndChallenge = useTrackerStore(
    (s) => s.updateSelectedNotesAndChallenge,
  );
  const spawnEntryToShelf = useTrackerStore((s) => s.spawnEntryToShelf);
  const copyEntryToLibrary = useTrackerStore((s) => s.copyEntryToLibrary);
  const executeRollExpression = useTrackerStore((s) => s.executeRollExpression);

  const [isEditing, setIsEditing] = useState(false);
  const [notesDraft, setNotesDraft] = useState('');
  const [challengeDraft, setChallengeDraft] = useState('');

  const isReadOnlyRef = Boolean(previewReference);
  const primary = previewReference
    ? previewReference.entry
    : selectedIds.length > 0
      ? characters[selectedIds[0]]
      : undefined;

  useEffect(() => {
    if (activeModal === 'notes' && primary) {
      setIsEditing(false);
      setNotesDraft(primary.notes);
      setChallengeDraft(primary.challenge.label);
    }
  }, [activeModal, primary]);

  if (activeModal !== 'notes' || !primary) return null;

  const systemPlugin = getGameSystem(primary.system);
  const StatBlockComponent = systemPlugin.StatBlockView;
  const extraCount = isReadOnlyRef ? 0 : selectedIds.length - 1;

  const handleToggleEdit = () => {
    if (isReadOnlyRef) return;
    if (isEditing) {
      updateSelectedNotesAndChallenge(notesDraft, challengeDraft);
      setIsEditing(false);
    } else {
      setIsEditing(true);
    }
  };

  return (
    <div
      role="dialog"
      aria-label={`Notes for ${primary.name || 'Unnamed Character'}`}
      onClick={() => setActiveModal('none')}
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-2xl h-full max-h-[85vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex justify-between items-center mb-4 flex-shrink-0 gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            {primary.bgImageKey && (
              <SmartPortrait
                imageKey={primary.bgImageKey}
                alt={primary.name || 'Monster portrait'}
                optimizeWidth={128}
                className={`w-12 h-12 rounded-lg flex-shrink-0 shadow border border-gray-200 ${primary.bgColor}`}
              />
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-bold text-gray-800 truncate">
                  {primary.name || 'Unnamed Character'}
                  {extraCount > 0 ? ` (+${extraCount} others)` : ''}
                </h2>
                <span
                  className={`text-xs font-bold px-2 py-0.5 rounded uppercase ${systemPlugin.badgeClass}`}
                >
                  {systemPlugin.label}
                </span>
                {isReadOnlyRef && previewReference && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded bg-gray-100 text-gray-600 border border-gray-200">
                    <Lock className="w-3 h-3" />
                    {previewReference.packName}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {isReadOnlyRef ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    spawnEntryToShelf(primary);
                    setActiveModal('none');
                  }}
                  className="inline-flex items-center gap-1 bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-3 rounded-lg shadow text-sm transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add to Shelf
                </button>
                <button
                  type="button"
                  onClick={() => {
                    copyEntryToLibrary(primary);
                    setActiveModal('none');
                  }}
                  className="inline-flex items-center gap-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-3 rounded-lg shadow text-sm transition-colors cursor-pointer"
                >
                  <BookmarkPlus className="w-4 h-4" />
                  Save to Library
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleToggleEdit}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg shadow transition-colors cursor-pointer"
              >
                {isEditing ? 'Save' : 'Edit Notes'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveModal('none')}
              className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg shadow transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>

        {/* CR / Level Input (only when editing or editable) */}
        {!isReadOnlyRef && (
          <div className="mb-3 flex items-center gap-2 flex-shrink-0">
            <label
              htmlFor="notes-challenge-input"
              className="text-sm font-semibold text-gray-700"
            >
              CR / Level:
            </label>
            <input
              id="notes-challenge-input"
              type="text"
              disabled={!isEditing}
              value={challengeDraft}
              onChange={(e) => setChallengeDraft(e.target.value)}
              placeholder="e.g. 1/4, 5, -1"
              className="flex-1 px-2.5 py-1.5 text-sm border border-gray-300 rounded-md bg-gray-50 disabled:text-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        )}

        {/* Body */}
        {isEditing && !isReadOnlyRef ? (
          <div className="flex-1 flex flex-col gap-1.5 min-h-0">
            <label htmlFor="notes-textarea" className="text-xs font-medium text-gray-500">
              GM Notes (dice formulas like 2d6+4 or modifiers like +5 become clickable in view mode)
            </label>
            <textarea
              id="notes-textarea"
              autoFocus
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              className="flex-1 w-full p-3 border border-gray-300 rounded-md font-sans text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              placeholder="Write tactics, loot, spell slots, or custom attacks..."
            />
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto space-y-4 pr-1">
            {primary.statBlock ? (
              <>
                <StatBlockComponent
                  character={primary}
                  onRoll={(expr) => executeRollExpression(expr, true)}
                />
                {primary.notes.trim() && (
                  <div className="p-4 rounded-lg border border-blue-200 bg-blue-50/50 space-y-1">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-blue-800">
                      GM Notes
                    </h4>
                    <div className="text-sm text-gray-800 whitespace-pre-wrap">
                      <ClickableRollText
                        text={primary.notes}
                        onRoll={(expr) => executeRollExpression(expr, true)}
                      />
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="p-4 rounded-lg border border-gray-200 bg-gray-50">
                <StatBlockComponent
                  character={primary}
                  onRoll={(expr) => executeRollExpression(expr, true)}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
