export type ThemeId = 'parchment' | 'obsidian' | 'emerald' | 'clean';

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  tagline: string;
  isDark: boolean;
  /** Preview swatch hexes: [canvas, surface, accent] */
  swatches: [string, string, string];
}

export const DEFAULT_THEME_ID: ThemeId = 'parchment';

export const THEMES: readonly ThemeDefinition[] = [
  {
    id: 'parchment',
    name: 'Grimoire',
    tagline: 'Warm parchment, crimson & gold',
    isDark: false,
    swatches: ['#f5f0e6', '#fffdf8', '#8b2635'],
  },
  {
    id: 'obsidian',
    name: 'Obsidian',
    tagline: 'Midnight slate, violet & amber',
    isDark: true,
    swatches: ['#0f141e', '#1a2232', '#818cf8'],
  },
  {
    id: 'emerald',
    name: 'Sylvan',
    tagline: 'Soft sage linen, pine & brass',
    isDark: false,
    swatches: ['#eef3ee', '#fbfdfb', '#1e5631'],
  },
  {
    id: 'clean',
    name: 'Minimal',
    tagline: 'Crisp neutral gray & indigo',
    isDark: false,
    swatches: ['#f3f4f6', '#ffffff', '#4f46e5'],
  },
] as const;

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return THEMES.some((t) => t.id === value);
}
