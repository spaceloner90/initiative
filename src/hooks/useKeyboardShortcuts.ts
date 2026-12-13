import { useEffect } from 'react';
import { STATUS_SYMBOLS } from '../domain/types';
import { useTrackerStore } from '../state/useTrackerStore';

export function useKeyboardShortcuts(onTriggerD20: () => void) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      const state = useTrackerStore.getState();
      const target = document.activeElement as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.getAttribute('contenteditable') === 'true';

      if (event.key === 'Escape') {
        if (state.contextMenu) {
          state.setContextMenu(null);
          return;
        }
        if (state.activeModal !== 'none') {
          state.setActiveModal('none');
          return;
        }
        state.clearSelection();
        return;
      }

      // 0-9 shortcuts inside Status Modal
      if (state.activeModal === 'status') {
        if (event.code.startsWith('Digit')) {
          event.preventDefault();
          const num =
            event.code === 'Digit0' ? 9 : parseInt(event.code.slice(-1), 10) - 1;
          const symbol = STATUS_SYMBOLS[num];
          if (symbol) state.toggleStatusOnSelected(symbol);
        }
        return;
      }

      if (state.activeModal !== 'none' || state.contextMenu || isTyping) {
        return;
      }

      if (event.key === '?') {
        event.preventDefault();
        state.setActiveModal('shortcuts');
        return;
      }

      if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        state.zoomIn();
        return;
      }
      if (event.key === '-') {
        event.preventDefault();
        state.zoomOut();
        return;
      }

      const hasSelection = state.selectedIds.length > 0 && state.selectedZone !== null;
      const isShelf = hasSelection && state.selectedZone === 'shelf';
      const canRemoveOrCopy =
        hasSelection &&
        (state.selectedZone === 'shelf' || state.selectedZone === 'compendium');

      switch (event.code) {
        case 'Space':
          event.preventDefault();
          state.nextTurn();
          break;
        case 'Backspace':
          event.preventDefault();
          state.lastTurn();
          break;
        case 'KeyA':
          event.preventDefault();
          state.addBlankOrSelectedCharacter();
          break;
        case 'KeyC':
          if (canRemoveOrCopy) {
            event.preventDefault();
            state.duplicateSelected();
          }
          break;
        case 'KeyS':
          if (isShelf) {
            event.preventDefault();
            state.setActiveModal('status');
          }
          break;
        case 'KeyX':
          if (isShelf) {
            event.preventDefault();
            state.clearStatusesOnSelected();
          }
          break;
        case 'KeyN':
        case 'Enter':
          if (hasSelection) {
            event.preventDefault();
            if (event.code === 'KeyN' && state.isInspectorOpen) {
              state.closeInspector();
            } else {
              state.openNotesForSelection();
            }
          }
          break;
        case 'Delete':
          if (canRemoveOrCopy) {
            event.preventDefault();
            void state.removeSelected();
          }
          break;
        case 'KeyR':
          event.preventDefault();
          onTriggerD20();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onTriggerD20]);
}
