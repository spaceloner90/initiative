import { Check, LayoutGrid, Palette } from 'lucide-react';
import { THEMES } from './themes';
import { useTheme } from './useTheme';

/**
 * Drop-in theme & aesthetic widget selector rendered inside TopHeader's overflow menu.
 * Fully decoupled from core tracker state.
 */
export function ThemeSwitcher() {
  const { themeId, setTheme, widgetsEnabled, toggleWidgets } = useTheme();

  return (
    <div className="px-3 py-2 border-b border-gray-100 space-y-2">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500">
          <Palette className="w-3.5 h-3.5" />
          Theme
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Color theme">
        {THEMES.map((theme) => {
          const active = theme.id === themeId;
          return (
            <button
              key={theme.id}
              type="button"
              role="radio"
              aria-checked={active}
              title={theme.tagline}
              onClick={() => setTheme(theme.id)}
              className={`flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-900'
                  : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <span className="inline-flex -space-x-1 flex-shrink-0">
                  {theme.swatches.map((hex, i) => (
                    <span
                      key={i}
                      style={{ backgroundColor: hex }}
                      className="w-2.5 h-2.5 rounded-full border border-black/15"
                    />
                  ))}
                </span>
                <span className="truncate">{theme.name}</span>
              </span>
              {active && <Check className="w-3 h-3 text-indigo-600 flex-shrink-0" />}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={widgetsEnabled}
        onClick={toggleWidgets}
        className="w-full flex items-center justify-between gap-2 pt-1 text-xs text-gray-600 hover:text-gray-900 cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5 font-medium">
          <LayoutGrid className="w-3.5 h-3.5 text-gray-400" />
          Encounter Widgets
        </span>
        <span
          className={`w-7 h-4 rounded-full p-0.5 transition-colors flex items-center ${
            widgetsEnabled ? 'bg-indigo-600 justify-end' : 'bg-gray-300 justify-start'
          }`}
        >
          <span className="w-3 h-3 rounded-full bg-white shadow-xs" />
        </span>
      </button>
    </div>
  );
}
