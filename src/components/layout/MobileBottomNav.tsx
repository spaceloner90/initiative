import { BookOpen, FileText, ScrollText, Swords } from 'lucide-react';
import type { MobileTab } from '../../domain/types';
import { useTrackerStore } from '../../state/useTrackerStore';

const TABS: Array<{ id: MobileTab; label: string; icon: typeof Swords }> = [
  { id: 'tracker', label: 'Tracker', icon: Swords },
  { id: 'details', label: 'Details', icon: FileText },
  { id: 'compendium', label: 'Compendium', icon: BookOpen },
  { id: 'log', label: 'Log', icon: ScrollText },
];

export function MobileBottomNav() {
  const mobileActiveTab = useTrackerStore((s) => s.mobileActiveTab);
  const setMobileActiveTab = useTrackerStore((s) => s.setMobileActiveTab);
  const selectedIds = useTrackerStore((s) => s.selectedIds);
  const logCount = useTrackerStore((s) => s.logs.length);

  return (
    <nav
      aria-label="Mobile navigation"
      className="t-nav lg:hidden fixed bottom-0 left-0 right-0 h-16 border-t grid grid-cols-4 z-40 shadow-[0_-4px_12px_rgba(0,0,0,0.08)] transition-colors"
    >
      {TABS.map(({ id, label, icon: Icon }) => {
        const active = mobileActiveTab === id;
        return (
          <button
            key={id}
            type="button"
            aria-current={active ? 'page' : undefined}
            onClick={() => setMobileActiveTab(id)}
            style={
              active
                ? {
                    color: 'var(--t-accent-text)',
                    backgroundColor: 'var(--t-accent-soft)',
                  }
                : undefined
            }
            className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors cursor-pointer ${
              active ? 'font-bold' : 'opacity-70 hover:opacity-100 font-medium'
            }`}
          >
            {active && (
              <span
                style={{ backgroundColor: 'var(--t-accent)' }}
                className="absolute top-0 left-3 right-3 h-0.5 rounded-b"
              />
            )}
            <div className="relative">
              <Icon className="w-5 h-5" />
              {id === 'details' && selectedIds.length > 0 && (
                <span className="absolute -top-1 -right-1.5 w-2 h-2 rounded-full bg-indigo-600" />
              )}
              {id === 'log' && logCount > 0 && (
                <span className="absolute -top-1.5 -right-3 text-[9px] font-bold bg-gray-700 text-white rounded-full px-1 leading-tight">
                  {logCount > 99 ? '99+' : logCount}
                </span>
              )}
            </div>
            <span className="text-[11px] leading-none">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
