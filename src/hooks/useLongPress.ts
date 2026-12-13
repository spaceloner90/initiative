import { useCallback, useRef, type TouchEvent } from 'react';

const LONG_PRESS_MS = 450;
const MOVE_CANCEL_PX = 10;

/**
 * Touch long-press helper that cancels immediately on scroll movement
 * and suppresses the trailing synthetic click after a long-press fires.
 */
export function useLongPress(onLongPress: () => void) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const triggeredRef = useRef(false);

  const clear = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startPosRef.current = null;
  }, []);

  const onTouchStart = useCallback(
    (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('button, input, textarea, select, a')) return;

      triggeredRef.current = false;
      const t = e.touches[0];
      startPosRef.current = { x: t.clientX, y: t.clientY };
      timerRef.current = setTimeout(() => {
        triggeredRef.current = true;
        timerRef.current = null;
        onLongPress();
      }, LONG_PRESS_MS);
    },
    [onLongPress],
  );

  const onTouchMove = useCallback(
    (e: TouchEvent) => {
      if (!startPosRef.current || e.touches.length === 0) return;
      const t = e.touches[0];
      const dx = Math.abs(t.clientX - startPosRef.current.x);
      const dy = Math.abs(t.clientY - startPosRef.current.y);
      if (dx > MOVE_CANCEL_PX || dy > MOVE_CANCEL_PX) {
        clear();
      }
    },
    [clear],
  );

  const onTouchEnd = useCallback(() => {
    clear();
  }, [clear]);

  const consumeLongPressClick = useCallback((): boolean => {
    if (triggeredRef.current) {
      triggeredRef.current = false;
      return true;
    }
    return false;
  }, []);

  return {
    handlers: {
      onTouchStart,
      onTouchMove,
      onTouchEnd,
      onTouchCancel: clear,
    },
    consumeLongPressClick,
  };
}
