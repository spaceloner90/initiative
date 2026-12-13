import { ArrowRight, BookmarkCheck, Dices, Swords, X } from 'lucide-react';
import { useTrackerStore } from '../../state/useTrackerStore';

const TAB_LABELS = {
  tracker: 'Tracker',
  details: 'Details',
  compendium: 'Library',
  log: 'Log',
} as const;

export function ToastHost() {
  const toast = useTrackerStore((s) => s.toast);
  const mobileActiveTab = useTrackerStore((s) => s.mobileActiveTab);
  const dismissToast = useTrackerStore((s) => s.dismissToast);
  const setMobileActiveTab = useTrackerStore((s) => s.setMobileActiveTab);
  const setActiveCompendiumTab = useTrackerStore((s) => s.setActiveCompendiumTab);
  const setCompendiumSearchScope = useTrackerStore((s) => s.setCompendiumSearchScope);

  if (!toast) return null;

  const badgeStyle =
    toast.kind === 'roll'
      ? 'bg-indigo-950/95 border-indigo-400/50 text-white'
      : toast.kind === 'tracker'
        ? 'bg-emerald-950/95 border-emerald-400/50 text-white'
        : toast.kind === 'library'
          ? 'bg-sky-950/95 border-sky-400/50 text-white'
          : 'bg-gray-900/95 border-gray-600 text-white';

  const Icon =
    toast.kind === 'roll'
      ? Dices
      : toast.kind === 'tracker'
        ? Swords
        : BookmarkCheck;

  const iconAccent =
    toast.kind === 'roll'
      ? 'text-amber-300'
      : toast.kind === 'tracker'
        ? 'text-emerald-300'
        : 'text-sky-300';

  const showMobileJump = Boolean(
    toast.targetTab && toast.targetTab !== mobileActiveTab,
  );

  const handleJump = () => {
    if (!toast.targetTab) return;
    if (toast.kind === 'library') {
      setCompendiumSearchScope('tab');
      setActiveCompendiumTab('library');
    }
    setMobileActiveTab(toast.targetTab);
    dismissToast();
  };

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="toast-notification"
      className="fixed top-16 left-1/2 -translate-x-1/2 z-50 max-w-[94vw] w-auto pointer-events-none"
    >
      <div
        className={`pointer-events-auto pop-in-animation flex items-center gap-2.5 px-3.5 py-2 rounded-xl border shadow-2xl backdrop-blur-md ${badgeStyle}`}
      >
        <Icon className={`w-4 h-4 flex-shrink-0 ${iconAccent}`} />
        <div className="min-w-0">
          <div className="text-xs sm:text-sm font-bold leading-tight truncate max-w-[220px] sm:max-w-[340px]">
            {toast.title}
          </div>
          {toast.subtitle && (
            <div className="text-[11px] text-white/75 font-mono truncate max-w-[220px] sm:max-w-[340px]">
              {toast.subtitle}
            </div>
          )}
        </div>

        {showMobileJump && toast.targetTab && (
          <button
            type="button"
            onClick={handleJump}
            className="lg:hidden inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 active:scale-95 text-[11px] font-bold text-white flex-shrink-0 cursor-pointer transition-all"
          >
            {TAB_LABELS[toast.targetTab]}
            <ArrowRight className="w-3 h-3" />
          </button>
        )}

        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={dismissToast}
          className="inline-flex items-center justify-center w-6 h-6 rounded-md text-white/60 hover:text-white hover:bg-white/10 cursor-pointer flex-shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
