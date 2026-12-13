import {
  BookmarkPlus,
  ChevronDown,
  ChevronRight,
  FileCode2,
  ImageOff,
  Lock,
  Palette,
  Pencil,
  Plus,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { parseChallengeOrDefault } from '../../domain/challenge';
import {
  COLOR_PALETTE,
  type CharacterData,
  type GameSystemId,
  type StatBlockData,
} from '../../domain/types';
import { useTrackerStore } from '../../state/useTrackerStore';
import { saveImageBlob } from '../../storage/imageStore';
import { ClickableRollText } from '../../systems/ClickableRollText';
import { getGameSystem } from '../../systems/registry';
import { SmartPortrait } from '../common/SmartPortrait';
import { StatBlockEditor } from './StatBlockEditor';

type InspectorEditTab = 'notes' | 'statBlock' | 'json';

export function DetailsInspector() {
  const isInspectorOpen = useTrackerStore((s) => s.isInspectorOpen);
  const inspectedTarget = useTrackerStore((s) => s.inspectedTarget);
  const inspectorOpenAppearanceSignal = useTrackerStore(
    (s) => s.inspectorOpenAppearanceSignal,
  );
  const mobileActiveTab = useTrackerStore((s) => s.mobileActiveTab);
  const selectedIds = useTrackerStore((s) => s.selectedIds);
  const characters = useTrackerStore((s) => s.characters);

  const closeInspector = useTrackerStore((s) => s.closeInspector);
  const updateCharacterFields = useTrackerStore((s) => s.updateCharacterFields);
  const updateSelectedNotesAndChallenge = useTrackerStore(
    (s) => s.updateSelectedNotesAndChallenge,
  );
  const spawnEntryToShelf = useTrackerStore((s) => s.spawnEntryToShelf);
  const copyEntryToLibrary = useTrackerStore((s) => s.copyEntryToLibrary);
  const executeRollExpression = useTrackerStore((s) => s.executeRollExpression);
  const applyColorToSelected = useTrackerStore((s) => s.applyColorToSelected);
  const applyImageUrlToSelected = useTrackerStore((s) => s.applyImageUrlToSelected);
  const applyImageFileToSelected = useTrackerStore((s) => s.applyImageFileToSelected);
  const clearImageOnSelected = useTrackerStore((s) => s.clearImageOnSelected);

  const [isEditing, setIsEditing] = useState(false);
  const [editTab, setEditTab] = useState<InspectorEditTab>('notes');
  const [notesDraft, setNotesDraft] = useState('');
  const [challengeDraft, setChallengeDraft] = useState('');
  const [statBlockDraft, setStatBlockDraft] = useState<StatBlockData | undefined>(
    undefined,
  );
  const [systemDraft, setSystemDraft] = useState<GameSystemId>('custom');
  const [jsonDraft, setJsonDraft] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [imageUrlDraft, setImageUrlDraft] = useState('');

  // Determine inspected character from decoupled inspectedTarget (persists even if selection is cleared!)
  let primary: CharacterData | undefined;
  let isReadOnlyRef = false;
  let refPackName = '';

  if (inspectedTarget?.kind === 'reference') {
    primary = inspectedTarget.entry;
    isReadOnlyRef = true;
    refPackName = inspectedTarget.packName;
  } else if (inspectedTarget?.kind === 'character') {
    primary = characters[inspectedTarget.id];
  }

  const primaryId = primary?.id;

  useEffect(() => {
    setIsEditing(false);
    setAppearanceOpen(false);
    setImageUrlDraft('');
    setJsonError(null);
    if (primary) {
      setNotesDraft(primary.notes);
      setChallengeDraft(primary.challenge.label);
      setStatBlockDraft(primary.statBlock);
      setSystemDraft(primary.system);
      setJsonDraft(primary.statBlock ? JSON.stringify(primary.statBlock, null, 2) : '');
    }
  }, [primaryId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (inspectorOpenAppearanceSignal > 0 && !isReadOnlyRef) {
      setAppearanceOpen(true);
    }
  }, [inspectorOpenAppearanceSignal, isReadOnlyRef]);

  const enterEditMode = (tab: InspectorEditTab) => {
    if (!primary || isReadOnlyRef) return;
    setNotesDraft(primary.notes);
    setChallengeDraft(primary.challenge.label);
    const clonedSb = primary.statBlock
      ? (JSON.parse(JSON.stringify(primary.statBlock)) as StatBlockData)
      : undefined;
    setStatBlockDraft(clonedSb);
    setSystemDraft(primary.system);
    setJsonDraft(clonedSb ? JSON.stringify(clonedSb, null, 2) : '');
    setJsonError(null);
    setEditTab(tab);
    setIsEditing(true);
  };

  const handleSwitchEditTab = (nextTab: InspectorEditTab) => {
    if (editTab === 'json' && nextTab !== 'json') {
      const trimmed = jsonDraft.trim();
      if (!trimmed) {
        setStatBlockDraft(undefined);
        setSystemDraft('custom');
        setJsonError(null);
      } else {
        try {
          const parsed = JSON.parse(trimmed) as Partial<StatBlockData>;
          if (!parsed || (parsed.system !== 'dnd5e' && parsed.system !== 'pf2e')) {
            setJsonError('Stat block JSON must be an object with "system": "dnd5e" or "pf2e".');
            return;
          }
          setStatBlockDraft(parsed as StatBlockData);
          setSystemDraft(parsed.system);
          setJsonError(null);
        } catch (err) {
          setJsonError(err instanceof Error ? err.message : 'Invalid JSON');
          return;
        }
      }
    } else if (nextTab === 'json') {
      setJsonDraft(statBlockDraft ? JSON.stringify(statBlockDraft, null, 2) : '');
      setJsonError(null);
    }
    setEditTab(nextTab);
  };

  const desktopVisible = isInspectorOpen;
  const mobileVisible = mobileActiveTab === 'details';

  const containerVisibilityClass = `${mobileVisible ? 'flex' : 'hidden'} ${
    desktopVisible ? 'lg:flex' : 'lg:hidden'
  }`;

  const handleSaveEdit = () => {
    if (!primary || isReadOnlyRef) return;

    let finalStatBlock = statBlockDraft;
    let finalSystem = systemDraft;

    if (editTab === 'json') {
      const trimmed = jsonDraft.trim();
      if (!trimmed) {
        finalStatBlock = undefined;
        finalSystem = 'custom';
      } else {
        try {
          const parsed = JSON.parse(trimmed) as Partial<StatBlockData>;
          if (!parsed || (parsed.system !== 'dnd5e' && parsed.system !== 'pf2e')) {
            setJsonError('Stat block JSON must be an object with "system": "dnd5e" or "pf2e".');
            return;
          }
          finalStatBlock = parsed as StatBlockData;
          finalSystem = parsed.system;
        } catch (err) {
          setJsonError(err instanceof Error ? err.message : 'Invalid JSON');
          return;
        }
      }
    }

    const statBlockChanged =
      JSON.stringify(finalStatBlock ?? null) !==
      JSON.stringify(primary.statBlock ?? null);

    // Multi-select notes/CR bulk edit when stat block was not touched
    if (
      !statBlockChanged &&
      selectedIds.length > 1 &&
      selectedIds.includes(primary.id)
    ) {
      updateSelectedNotesAndChallenge(notesDraft, challengeDraft);
      setIsEditing(false);
      return;
    }

    const patch: Partial<CharacterData> = {
      notes: notesDraft,
      system: finalStatBlock ? finalStatBlock.system : finalSystem,
      statBlock: finalStatBlock,
      challenge: parseChallengeOrDefault(challengeDraft, {
        label: challengeDraft.trim(),
        numeric: Number.NaN,
      }),
    };

    if (finalStatBlock) {
      patch.ac = finalStatBlock.ac;
      const safeHp = Math.max(1, finalStatBlock.hp);
      if (safeHp !== primary.totalHp) {
        patch.totalHp = safeHp;
        if (primary.hp === primary.totalHp) {
          patch.hp = safeHp;
        }
      }
      if (
        finalStatBlock.system === 'pf2e' &&
        challengeDraft.trim() === primary.challenge.label &&
        finalStatBlock.level !== primary.challenge.numeric
      ) {
        patch.challenge = {
          label: String(finalStatBlock.level),
          numeric: finalStatBlock.level,
        };
      }
    }

    updateCharacterFields(primary.id, patch);
    setJsonError(null);
    setIsEditing(false);
  };

  const handleApplyColor = async (color: string) => {
    if (!primary || isReadOnlyRef) return;
    if (selectedIds.length > 0 && selectedIds.includes(primary.id)) {
      await applyColorToSelected(color);
    } else {
      updateCharacterFields(primary.id, { bgColor: color });
    }
  };

  const handleClearImage = async () => {
    if (!primary || isReadOnlyRef || !primary.bgImageKey) return;
    if (selectedIds.length > 0 && selectedIds.includes(primary.id)) {
      await clearImageOnSelected();
    } else {
      updateCharacterFields(primary.id, { bgImageKey: '' });
    }
  };

  const handleApplyImageUrl = () => {
    if (!primary || isReadOnlyRef || !imageUrlDraft.trim()) return;
    if (selectedIds.length > 0 && selectedIds.includes(primary.id)) {
      applyImageUrlToSelected(imageUrlDraft);
    } else {
      updateCharacterFields(primary.id, { bgImageKey: imageUrlDraft.trim() });
    }
    setImageUrlDraft('');
  };

  const handleUploadImage = async (file: File) => {
    if (!primary || isReadOnlyRef) return;
    if (selectedIds.length > 0 && selectedIds.includes(primary.id)) {
      await applyImageFileToSelected(file);
    } else {
      const imageKey = await saveImageBlob(file);
      updateCharacterFields(primary.id, { bgImageKey: imageKey });
    }
  };

  const extraCount =
    !isReadOnlyRef &&
    primary &&
    selectedIds.includes(primary.id) &&
    selectedIds.length > 1
      ? selectedIds.length - 1
      : 0;

  return (
    <aside
      aria-label="Character Details Inspector"
      data-testid="details-inspector"
      className={`${containerVisibilityClass} t-panel flex-col w-full lg:w-[400px] xl:w-[440px] flex-shrink-0 h-full lg:border-r shadow-lg z-20 overflow-hidden transition-colors`}
    >
      {/* Top Bar */}
      <div className="t-panel-muted px-4 py-3 border-b flex items-center justify-between gap-2 flex-shrink-0">
        <h2 className="t-font-display text-sm font-bold uppercase tracking-wider">
          Details
        </h2>

        <button
          type="button"
          aria-label="Close Details Inspector"
          onClick={closeInspector}
          className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg opacity-70 hover:opacity-100 hover:bg-black/10 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {!primary ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-8 opacity-75 space-y-2">
          <p className="text-sm font-semibold">No character selected</p>
          <p className="text-xs max-w-xs leading-relaxed">
            Tap or long-press any card on the Initiative Shelf, My Library, or a
            Reference Pack to view and edit its stat block, spells, and notes here.
          </p>
        </div>
      ) : (
        <>
          {/* Subject Header */}
          <div className="t-panel px-4 py-3 border-b space-y-2.5 flex-shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              {primary.bgImageKey && (
                <SmartPortrait
                  imageKey={primary.bgImageKey}
                  alt={primary.name || 'Monster portrait'}
                  optimizeWidth={128}
                  className={`w-12 h-12 rounded-lg flex-shrink-0 shadow border border-gray-200 ${primary.bgColor}`}
                />
              )}
              <div className="min-w-0 flex-1">
                <h3 className="t-font-display t-text-primary text-lg font-bold text-gray-900 truncate">
                  {primary.name || 'Unnamed Character'}
                  {extraCount > 0 ? ` (+${extraCount} others)` : ''}
                </h3>
                <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${getGameSystem(primary.system).badgeClass}`}
                  >
                    {getGameSystem(primary.system).label}
                  </span>
                  {isReadOnlyRef && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 border border-gray-200">
                      <Lock className="w-3 h-3" />
                      {refPackName}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Subject Actions */}
            <div className="flex items-center gap-2 flex-wrap">
              {isReadOnlyRef ? (
                <>
                  <button
                    type="button"
                    onClick={() => spawnEntryToShelf(primary!)}
                    className="inline-flex items-center gap-1 bg-green-600 hover:bg-green-500 active:scale-95 text-white text-xs font-bold py-1.5 px-3 rounded-lg border border-green-800/20 shadow-sm cursor-pointer transition-all"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add to Shelf
                  </button>
                  <button
                    type="button"
                    onClick={() => copyEntryToLibrary(primary!)}
                    className="inline-flex items-center gap-1 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white text-xs font-bold py-1.5 px-3 rounded-lg border border-indigo-800/20 shadow-sm cursor-pointer transition-all"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    Save to Library
                  </button>
                </>
              ) : (
                <>
                  {isEditing ? (
                    <>
                      <button
                        type="button"
                        onClick={handleSaveEdit}
                        className="inline-flex items-center gap-1 bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs font-bold py-1.5 px-3 rounded-lg border border-blue-800/20 shadow-sm cursor-pointer transition-all"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsEditing(false);
                          setJsonError(null);
                        }}
                        className="t-btn-soft border text-xs font-semibold py-1.5 px-3 rounded-lg active:scale-95 cursor-pointer transition-all"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => enterEditMode('statBlock')}
                        className="inline-flex items-center gap-1 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white text-xs font-bold py-1.5 px-2.5 rounded-lg border border-indigo-800/20 shadow-sm cursor-pointer transition-all"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        Edit Stat Block
                      </button>
                      <button
                        type="button"
                        onClick={() => enterEditMode('notes')}
                        className="inline-flex items-center gap-1 bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs font-bold py-1.5 px-2.5 rounded-lg border border-blue-800/20 shadow-sm cursor-pointer transition-all"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit Notes
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    aria-expanded={appearanceOpen}
                    onClick={() => setAppearanceOpen((o) => !o)}
                    className="t-btn-soft border inline-flex items-center gap-1 text-xs font-semibold py-1.5 px-2.5 rounded-lg active:scale-95 cursor-pointer transition-all ml-auto"
                  >
                    <Palette className="w-3.5 h-3.5" />
                    Appearance
                    {appearanceOpen ? (
                      <ChevronDown className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                  </button>
                </>
              )}
            </div>

            {/* Collapsible Touch-Friendly Appearance Controls (no right-click needed!) */}
            {!isReadOnlyRef && appearanceOpen && (
              <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 space-y-2.5">
                <div>
                  <label
                    htmlFor="inspector-image-url"
                    className="block text-[11px] font-semibold text-gray-700 mb-1"
                  >
                    Image URL
                  </label>
                  <div className="flex">
                    <input
                      id="inspector-image-url"
                      type="text"
                      value={imageUrlDraft}
                      onChange={(e) => setImageUrlDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleApplyImageUrl();
                        }
                      }}
                      placeholder="https://..."
                      className="flex-1 min-w-0 text-xs px-2 py-1.5 bg-white border border-gray-300 rounded-l-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={handleApplyImageUrl}
                      className="px-3 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-r-md cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="inspector-image-upload"
                    className="block text-[11px] font-semibold text-gray-700 mb-1"
                  >
                    Upload Portrait Image
                  </label>
                  <input
                    id="inspector-image-upload"
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        void handleUploadImage(file);
                      }
                    }}
                    className="block w-full text-xs text-gray-600 file:mr-2 file:py-1 file:px-2.5 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-violet-50 file:text-violet-700 hover:file:bg-violet-100 cursor-pointer"
                  />
                </div>

                {primary.bgImageKey && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => void handleClearImage()}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-md active:scale-95 transition-all cursor-pointer"
                    >
                      <ImageOff className="w-3.5 h-3.5" />
                      Clear Image
                    </button>
                  </div>
                )}

                <div>
                  <span className="block text-[11px] font-semibold text-gray-700 mb-1.5">
                    Card Color (frame &amp; backdrop)
                  </span>
                  <div className="grid grid-cols-9 gap-1.5">
                    {COLOR_PALETTE.map((color) => {
                      const isCurrent = primary.bgColor === color;
                      return (
                        <button
                          key={color}
                          type="button"
                          aria-label={`Set card color ${color}`}
                          aria-pressed={isCurrent}
                          onClick={() => void handleApplyColor(color)}
                          className={`w-6 h-6 rounded-full ${color} border-2 border-white shadow hover:scale-110 transition-transform cursor-pointer ${
                            isCurrent ? 'ring-2 ring-indigo-600 scale-110' : ''
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Scrollable Stat Block & Notes Body */}
          <div className="flex-1 overflow-y-auto p-4 pb-24 lg:pb-6 space-y-4">
            {isEditing && !isReadOnlyRef ? (
              <div className="space-y-3">
                {/* Edit Mode Tabs: Stat Block | GM Notes | JSON */}
                <div
                  role="tablist"
                  aria-label="Edit sections"
                  className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-gray-100 border border-gray-200"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editTab === 'statBlock'}
                    onClick={() => handleSwitchEditTab('statBlock')}
                    className={`py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                      editTab === 'statBlock'
                        ? 'bg-white text-indigo-700 shadow-xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    Stat Block
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editTab === 'notes'}
                    onClick={() => handleSwitchEditTab('notes')}
                    className={`py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                      editTab === 'notes'
                        ? 'bg-white text-blue-700 shadow-xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    GM Notes
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={editTab === 'json'}
                    onClick={() => handleSwitchEditTab('json')}
                    className={`inline-flex items-center justify-center gap-1 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                      editTab === 'json'
                        ? 'bg-white text-gray-900 shadow-xs'
                        : 'text-gray-600 hover:text-gray-900'
                    }`}
                  >
                    <FileCode2 className="w-3.5 h-3.5" />
                    JSON
                  </button>
                </div>

                {editTab === 'notes' ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor="notes-challenge-input"
                        className="text-xs font-semibold text-gray-700 whitespace-nowrap"
                      >
                        CR / Level:
                      </label>
                      <input
                        id="notes-challenge-input"
                        type="text"
                        value={challengeDraft}
                        onChange={(e) => setChallengeDraft(e.target.value)}
                        placeholder="e.g. 1/4, 5, -1"
                        className="flex-1 px-2.5 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor="notes-textarea"
                        className="text-xs font-medium text-gray-500"
                      >
                        GM Notes (dice formulas like 2d6+4 or +5 become clickable in view mode)
                      </label>
                      <textarea
                        id="notes-textarea"
                        autoFocus
                        rows={10}
                        value={notesDraft}
                        onChange={(e) => setNotesDraft(e.target.value)}
                        className="w-full p-3 border border-gray-300 rounded-md font-sans text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Write tactics, loot, spell slots, or custom attacks..."
                      />
                    </div>
                  </div>
                ) : (
                  <StatBlockEditor
                    character={primary}
                    statBlock={statBlockDraft}
                    mode={editTab === 'json' ? 'json' : 'form'}
                    jsonDraft={jsonDraft}
                    jsonError={jsonError}
                    onChangeStatBlock={(next, sys) => {
                      setStatBlockDraft(next);
                      if (sys) setSystemDraft(sys);
                    }}
                    onChangeJsonDraft={(raw) => {
                      setJsonDraft(raw);
                      setJsonError(null);
                    }}
                  />
                )}
              </div>
            ) : (
              <>
                {primary.statBlock ? (
                  <>
                    {(() => {
                      const StatBlockComponent = getGameSystem(primary.system).StatBlockView;
                      return (
                        <StatBlockComponent
                          character={primary}
                          onRoll={(expr, label) =>
                            executeRollExpression(expr, true, label)
                          }
                          onPatchCharacter={
                            !isReadOnlyRef
                              ? (patch) => updateCharacterFields(primary!.id, patch)
                              : undefined
                          }
                        />
                      );
                    })()}
                    {primary.notes.trim() && (
                      <div className="p-3.5 rounded-lg border border-blue-200 bg-blue-50/50 space-y-1">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-blue-800">
                          GM Notes
                        </h4>
                        <div className="text-sm text-gray-800 whitespace-pre-wrap">
                          <ClickableRollText
                            text={primary.notes}
                            onRoll={(expr) =>
                              executeRollExpression(
                                expr,
                                true,
                                `${primary!.name || 'Character'} — Notes`,
                              )
                            }
                          />
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="p-4 rounded-lg border border-gray-200 bg-gray-50">
                    {(() => {
                      const StatBlockComponent = getGameSystem(primary.system).StatBlockView;
                      return (
                        <StatBlockComponent
                          character={primary}
                          onRoll={(expr, label) =>
                            executeRollExpression(
                              expr,
                              true,
                              label ?? `${primary!.name || 'Character'} — Notes`,
                            )
                          }
                        />
                      );
                    })()}
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}
    </aside>
  );
}
