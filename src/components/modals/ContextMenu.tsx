import { useEffect, useRef, useState } from 'react';
import { COLOR_PALETTE } from '../../domain/types';
import { useTrackerStore } from '../../state/useTrackerStore';

export function ContextMenu() {
  const contextMenu = useTrackerStore((s) => s.contextMenu);
  const setContextMenu = useTrackerStore((s) => s.setContextMenu);
  const applyColorToSelected = useTrackerStore((s) => s.applyColorToSelected);
  const applyImageUrlToSelected = useTrackerStore((s) => s.applyImageUrlToSelected);
  const applyImageFileToSelected = useTrackerStore((s) => s.applyImageFileToSelected);

  const [urlInput, setUrlInput] = useState('');
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!contextMenu) return;
    setUrlInput('');

    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setContextMenu(null);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, [contextMenu, setContextMenu]);

  if (!contextMenu) return null;

  // Keep menu within viewport bounds
  const left = Math.min(contextMenu.x, window.innerWidth - 240);
  const top = Math.min(contextMenu.y, window.innerHeight - 280);

  return (
    <div
      ref={menuRef}
      role="menu"
      style={{ left: `${Math.max(8, left)}px`, top: `${Math.max(8, top)}px` }}
      className="fixed z-50 bg-white rounded-lg shadow-2xl border border-gray-200 p-3 w-56 space-y-3"
    >
      <div>
        <label className="block text-xs font-semibold text-gray-700 mb-1">
          Image URL
        </label>
        <div className="flex">
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                applyImageUrlToSelected(urlInput);
              }
            }}
            placeholder="https://..."
            className="flex-1 min-w-0 text-xs px-2 py-1 border border-gray-300 rounded-l-md focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          <button
            type="button"
            onClick={() => applyImageUrlToSelected(urlInput)}
            className="px-2.5 py-1 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-r-md cursor-pointer"
          >
            Apply
          </button>
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-gray-700 mb-1">
          Or Upload Image
        </label>
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              void applyImageFileToSelected(file);
            }
          }}
          className="block w-full text-xs text-gray-600 file:mr-2 file:py-1 file:px-2.5 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-violet-50 file:text-violet-700 hover:file:bg-violet-100 cursor-pointer"
        />
      </div>

      <div className="border-t border-gray-200 pt-2">
        <p className="text-xs font-semibold text-gray-700 mb-1.5">Card Color</p>
        <div className="grid grid-cols-6 gap-1.5">
          {COLOR_PALETTE.map((color) => (
            <button
              key={color}
              type="button"
              aria-label={`Set color ${color}`}
              onClick={() => void applyColorToSelected(color)}
              className={`w-7 h-7 rounded-full ${color} border-2 border-white shadow hover:scale-110 transition-transform cursor-pointer`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
