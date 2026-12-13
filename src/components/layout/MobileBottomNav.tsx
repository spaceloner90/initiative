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
  const inspectedTarget = useTrackerStore((s) => s.inspectedTarget);
  const logCount = useTrackerStore((s) => s.logs.length);
  const unreadTabAlerts = useTrackerStore((s) => s.unreadTabAlerts);

  return (
    <nav
      aria-label="Mobile navigation"
      className="t-nav lg:hidden fixed bottom-0 left-0 right-0 h-16 border-t grid grid-cols-4 z-40 shadow-[0_-4px_12px_rgba(0,0,0,0.08)] transition-colors"
    >
      {TABS.map(({ id, label, icon: Icon }) => {
        const active = mobileActiveTab === id;
        const unread = unreadTabAlerts[id] ?? 0;

        const unreadBadgeColor =
          id === 'log'
            ? 'bg-amber-500 text-gray-950 ring-2 ring-amber-300/70'
            : id === 'tracker'
              ? 'bg-emerald-600 text-white ring-2 ring-emerald-300/70'
              : 'bg-sky-600 text-white ring-2 ring-sky-300/70';

        return (
          <button
            key={id}
            type="button"
            aria-current={active ? 'page' : undefined}
            data-unread={unread > 0 ? String(unread) : undefined}
            onClick={() => setMobileActiveTab(id)}
            style={
              active
                ? {
                    color: 'var(--t-accent-text)',
                    backgroundColor: 'var(--t-accent-soft)',
                  }
                : undefined
            }
            className={`relative flex flex-col items-center justify-center gap-1 min-h-[44px] active:scale-95 transition-all cursor-pointer ${
              active ? 'font-bold' : 'opacity-75 hover:opacity-100 font-medium'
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
              {id === 'details' && inspectedTarget !== null && (
                <span className="absolute -top-1 -right-1.5 w-2 h-2 rounded-full bg-indigo-600" />
              )}
              {unread > 0 ? (
                <span
                  key={`${id}-unread-${unread}`}
                  className={`pop-in-animation absolute -top-2 -right-3.5 text-[10px] font-extrabold rounded-full px-1.5 py-0.25 leading-tight shadow-sm ${unreadBadgeColor}`}
                >
                  +{unread > 99 ? '99' : unread}
                </span>
              ) : (
                id === 'log' &&
                logCount > 0 && (
                  <span className="absolute -top-1.5 -right-3 text-[9px] font-bold bg-gray-700 text-white rounded-full px-1 leading-tight">
                    {logCount > 99 ? '99+' : logCount}
                  </span>
                )
              )}
            </div>
            <span className="text-[11px] leading-none">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
