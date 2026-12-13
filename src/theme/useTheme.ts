import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { DEFAULT_THEME_ID, isThemeId, type ThemeId } from './themes';

const THEME_STORAGE_KEY = 'initiative-tracker-theme';
const WIDGETS_STORAGE_KEY = 'initiative-tracker-widgets';

const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readStoredTheme(): ThemeId {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isThemeId(raw)) return raw;
  } catch {
    // Ignore storage access failures in private/test environments
  }
  return DEFAULT_THEME_ID;
}

function readStoredWidgetsEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(WIDGETS_STORAGE_KEY);
    if (raw === 'false') return false;
  } catch {
    // Ignore storage access failures
  }
  return true;
}

let currentTheme: ThemeId =
  typeof window !== 'undefined' ? readStoredTheme() : DEFAULT_THEME_ID;
let currentWidgetsEnabled: boolean =
  typeof window !== 'undefined' ? readStoredWidgetsEnabled() : true;

export function applyThemeToDocument(themeId: ThemeId): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = themeId;
  }
}

export function setThemeId(next: ThemeId): void {
  currentTheme = next;
  applyThemeToDocument(next);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Ignore storage write errors
  }
  notify();
}

export function setWidgetsEnabled(enabled: boolean): void {
  currentWidgetsEnabled = enabled;
  try {
    window.localStorage.setItem(WIDGETS_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage write errors
  }
  notify();
}

export function useTheme() {
  const themeId = useSyncExternalStore(
    subscribe,
    () => currentTheme,
    () => DEFAULT_THEME_ID,
  );
  const widgetsEnabled = useSyncExternalStore(
    subscribe,
    () => currentWidgetsEnabled,
    () => true,
  );

  useEffect(() => {
    applyThemeToDocument(themeId);
  }, [themeId]);

  const setTheme = useCallback((next: ThemeId) => {
    setThemeId(next);
  }, []);

  const toggleWidgets = useCallback(() => {
    setWidgetsEnabled(!currentWidgetsEnabled);
  }, []);

  return {
    themeId,
    setTheme,
    widgetsEnabled,
    toggleWidgets,
  };
}
