import { useTrackerStore } from '../../state/useTrackerStore';

export function ZoomControls() {
  const zoom = useTrackerStore((s) => s.zoom);
  const zoomIn = useTrackerStore((s) => s.zoomIn);
  const zoomOut = useTrackerStore((s) => s.zoomOut);

  return (
    <div className="fixed top-4 left-4 z-40 flex items-center gap-1.5">
      <button
        type="button"
        aria-label="Zoom out"
        onClick={zoomOut}
        className="bg-gray-700 hover:bg-gray-800 text-white font-bold rounded-full shadow-lg w-9 h-9 flex items-center justify-center text-xl leading-none cursor-pointer transition-colors"
      >
        -
      </button>
      <span className="text-xs font-mono font-semibold bg-white/90 text-gray-700 px-2 py-1 rounded-full shadow">
        {Math.round(zoom * 100)}%
      </span>
      <button
        type="button"
        aria-label="Zoom in"
        onClick={zoomIn}
        className="bg-gray-700 hover:bg-gray-800 text-white font-bold rounded-full shadow-lg w-9 h-9 flex items-center justify-center text-xl leading-none cursor-pointer transition-colors"
      >
        +
      </button>
    </div>
  );
}
