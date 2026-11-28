import { normalizeHex } from './colorDrag';
import refrigeratorTheme from './refrigeratorTheme.json' with { type: 'json' };

export const THEME_KEY = 'nvcApp.theme';
export const NAV_SETTINGS_KEY = 'nvcApp.navSettings';
export const NAV_SETTINGS_CHANGED_EVENT = 'allneeds:nav-settings-changed';
export const THEME_CHANGED_EVENT = 'allneeds:theme-changed';

export const defaultTheme = {
  primary: '#252624', quiet: '#F2F0E8', text: '#251E2B', secondary: '#514B53',
  action: '#EFD7D8', positive: '#DAE3D1', attention: '#EEE4BC', selection: '#DCD5E3', outline: '#302D32',
} as const;

export const paperPreset = { name: 'Default', values: defaultTheme, roundness: 10, appearance: 'paper' } as const;
export const classicTheme = {
  primary: '#74569B', quiet: '#EDE4FF', text: '#1F1230', secondary: '#392351',
  action: '#FFB3CB', positive: '#96FBC7', attention: '#F7FFAE', selection: '#D3F1FF', outline: '#12081F',
} as const;

export type ThemeValues = Record<keyof typeof defaultTheme, string>;
export type ThemeState = {
  values: ThemeValues;
  roundness: number;
  preset: string;
  updatedAt: number;
  appearance?: 'paper' | 'refrigerator';
};
export type NavItemId = 'home' | 'customizer' | 'journal' | 'checkIn' | 'inventory' | 'observations' | 'fauxFeelings' | 'feelings' | 'needs' | 'bodyCues' | 'journalDashboard';
export type NavSettings = Record<NavItemId, boolean>;

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const themeRoleMetadata: Record<keyof ThemeValues, Readonly<{
  label: string;
  ariaLabel: string;
  cssVariable: string;
}>> = {
  primary: { label: 'Primary', ariaLabel: 'Primary emphasis', cssVariable: '--primary' },
  quiet: { label: 'Quiet', ariaLabel: 'Quiet emphasis', cssVariable: '--quiet' },
  text: { label: 'Text', ariaLabel: 'Primary foreground', cssVariable: '--text' },
  secondary: { label: 'Secondary', ariaLabel: 'Secondary foreground', cssVariable: '--secondary' },
  action: { label: 'Action', ariaLabel: 'Action emphasis', cssVariable: '--action' },
  positive: { label: 'Strategies', ariaLabel: 'Strategy cards and strategy editing', cssVariable: '--positive' },
  attention: { label: 'Attention', ariaLabel: 'Attention emphasis', cssVariable: '--attention' },
  selection: { label: 'Selection', ariaLabel: 'Selection emphasis', cssVariable: '--selection' },
  outline: { label: 'Outline', ariaLabel: 'Structural contrast', cssVariable: '--outline' },
};

export const themeVariables: Record<keyof ThemeValues, string> = Object.fromEntries(
  (Object.keys(themeRoleMetadata) as Array<keyof ThemeValues>).map((key) => [key, themeRoleMetadata[key].cssVariable]),
) as Record<keyof ThemeValues, string>;

/*
 * Stored themes created before the semantic-role migration used hue-based field names.
 * Those identifiers are accepted only at this read/migration boundary. Never emit them
 * or use them as runtime CSS/theme vocabulary.
 */
const legacyThemeValueKeys: Record<keyof ThemeValues, string> = {
  primary: 'plum',
  quiet: 'lavender',
  text: 'ink',
  secondary: 'inkSoft',
  action: 'rose',
  positive: 'mint',
  attention: 'gold',
  selection: 'sky',
  outline: 'outline',
};

export const defaultNavSettings: NavSettings = {
  home: true, customizer: true,
  journal: false, checkIn: false, inventory: true, observations: true, fauxFeelings: false,
  feelings: true, needs: true, bodyCues: false, journalDashboard: false,
};

const paletteRows = [
  ['Holographic','#1c1529','#5f65b5','#9779d1','#84b5e5','#e19bd9','#a1d5b4','#efcaa7','#e7e0e4','#161020'],
  ['Dreamscape','#543344','#8b4049','#515262','#63787d','#ae6a47','#8ea091','#caa05a','#c9cca1','#432836'],
  ['Game Kid','#5A6D7C','#E6F6C5','#1E1F2A','#3C3F4D','#FFA5C5','#8FE1B5','#F7E88C','#B6D7CE','#101725'],
  ['Pastel Portal','#7D5DA6','#F3E9FF','#231336','#433055','#FFB5C7','#9DE5CB','#F8F2AA','#C8E8FF','#1A0D29'],
  ['Ice Cream GB','#7c3f58','#a65061','#cf6069','#ed7370','#f28a72','#f7a074','#fbbc8d','#fdd9b0','#fff6d3'],
  ['AYY4','#00303b','#604b52','#bf6568','#ff827b','#ffa387','#ffc392','#fcd7a7','#f6e5c1','#f1f2da'],
  ['2bit Demichrome','#211e20','#35333b','#484756','#5e5e6c','#7b7b7a','#979787','#b2b4a3','#ced1c8','#e9efec'],
  ['Hollow','#0f0f1b','#2a2b3d','#44475f','#64667e','#8e899a','#b8abb5','#d3c8cc','#e7e2e1','#fafbf6'],
  ['Lospec GB','#000000','#150f19','#2a1e32','#41314b','#5a4b62','#746478','#8f8392','#aba5ac','#c7c6c6'],
  ['Colorboy','#322f3d','#584152','#7f5467','#a36d74','#c39572','#e3bd70','#efd78d','#f1ebbb','#f2ffe8'],
  ['BLK AQU4','#002b59','#003f6c','#00527f','#006a92','#008ca5','#00aeb8','#28c8c8','#63ded6','#9ff4e5'],
  ['Blood Crow','#190000','#300303','#470707','#610c0c','#821515','#a21d1d','#be5252','#d89c9c','#f2e6e6'],
  ['Italy-4','#100f24','#55242a','#993830','#ba4f3a','#926a4a','#6a845b','#81a47f','#b7c7ac','#edeada'],
  ['Mokky','#332920','#463526','#59412c','#6c4d32','#805937','#93643b','#a67849','#b98f5c','#cca66e'],
  ['Dream Haze 8','#3c42c4','#6e51c8','#a065cd','#ce79d2','#d68fb8','#dda2a3','#eac4ae','#f4dfbe','#30349c'],
  ['Gothic Bit','#0e0e12','#1a1a24','#333346','#535373','#8080a4','#a6a6bf','#c1c1d2','#e6e6ec','#0b0b0e'],
  ['PurpleMorning8','#211d38','#2e2a4f','#3b405e','#60556e','#9a6278','#c7786f','#cfa98a','#cdd4a5','#1a172c'],
  ['SweetHope','#615e85','#717fb0','#9c8dc2','#90b4de','#d9a3cd','#a3d1af','#ebc3a7','#e0e0dc','#4d4b6a'],
  ["DawnBringer's 8 color",'#000000','#55415f','#646964','#508cd7','#d77355','#64b964','#e6c86e','#dcf5ff','#000000'],
  ['Argeebey 8','#000000','#1f246a','#8a1181','#d14444','#2ca53e','#68cbcb','#e3c72d','#ffffff','#000000'],
] as const;

export const palettes: Array<{ name: string; values: ThemeValues }> = paletteRows.map(([
  name, primary, quiet, text, secondary, action, positive, attention, selection, outline,
]) => ({
  name,
  values: { primary, quiet, text, secondary, action, positive, attention, selection, outline },
}));

function availableStorage(name: 'localStorage' | 'sessionStorage'): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try { return window[name]; } catch { return null; }
}

function clampRoundness(value: unknown) {
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? Math.min(200, Math.max(0, Math.round(number))) : 100;
}

function updatedAt(value: unknown) {
  if (!value || typeof value !== 'object') return 0;
  const number = (value as { updatedAt?: unknown }).updatedAt;
  return typeof number === 'number' && Number.isFinite(number) ? number : 0;
}

function parseStored(storage: StorageLike | null, key: string) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch { return null; }
}

function newestStored(local: StorageLike | null, session: StorageLike | null, key: string) {
  const localValue = parseStored(local, key);
  const sessionValue = parseStored(session, key);
  if (!localValue) return sessionValue;
  if (!sessionValue) return localValue;
  return updatedAt(sessionValue) > updatedAt(localValue) ? sessionValue : localValue;
}

function normalizeStoredThemeValues(raw: unknown, defaults: ThemeValues): ThemeValues {
  const stored = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? raw as Record<string, unknown>
    : {};
  const values = { ...defaults };
  (Object.keys(defaultTheme) as Array<keyof ThemeValues>).forEach((key) => {
    const modern = stored[key];
    const legacy = stored[legacyThemeValueKeys[key]];
    const normalized = typeof modern === 'string'
      ? normalizeHex(modern)
      : typeof legacy === 'string'
        ? normalizeHex(legacy)
        : null;
    if (normalized) values[key] = normalized;
  });
  return values;
}

export function readTheme(
  local: StorageLike | null = availableStorage('localStorage'),
  session: StorageLike | null = availableStorage('sessionStorage'),
): ThemeState {
  const parsed = newestStored(local, session, THEME_KEY) as {
    values?: unknown; roundness?: unknown; preset?: unknown; updatedAt?: unknown; appearance?: unknown;
  } | null;
  if (!parsed || !parsed.values || typeof parsed.values !== 'object' || Array.isArray(parsed.values)) {
    return { values: { ...paperPreset.values }, roundness: paperPreset.roundness, appearance: paperPreset.appearance, preset: paperPreset.name, updatedAt: 0 };
  }
  const appearance = themeAppearance({ appearance: parsed.appearance, preset: parsed.preset });
  let values = normalizeStoredThemeValues(parsed.values, appearance === 'paper' ? defaultTheme : classicTheme);
  // Upgrade only the untouched old preset. Individually edited colors remain user-owned.
  if (parsed?.preset === refrigeratorTheme.name
    && (Object.keys(defaultTheme) as Array<keyof ThemeValues>).every((key) =>
      values[key] === refrigeratorTheme.previousValues[key])) {
    values = { ...refrigeratorTheme.values };
  }
  return {
    values,
    roundness: clampRoundness(parsed.roundness ?? (appearance === 'paper' ? paperPreset.roundness : 100)),
    preset: parsed.preset === 'Default' && appearance === 'standard' ? 'Classic'
      : typeof parsed.preset === 'string' ? parsed.preset : '',
    updatedAt: updatedAt(parsed),
    ...(appearance === 'standard' ? {} : { appearance }),
  };
}

function relativeLuminance(hex: string) {
  const normalized = normalizeHex(hex) ?? '#000000';
  const channels = [1, 3, 5].map((start) => Number.parseInt(normalized.slice(start, start + 2), 16) / 255)
    .map((channel) => channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

function contrastForeground(background: string) {
  const backgroundLuminance = relativeLuminance(background);
  const blackRatio = (backgroundLuminance + 0.05) / 0.05;
  const whiteRatio = (relativeLuminance('#FFFFFF') + 0.05) / (backgroundLuminance + 0.05);
  return blackRatio >= whiteRatio ? '#000000' : '#FFFFFF';
}

type ThemePresentation = Pick<ThemeState, 'values' | 'roundness'>
  & Partial<Pick<ThemeState, 'appearance' | 'preset'>>;

export function themeAppearance(theme: { appearance?: unknown; preset?: unknown }) {
  if (theme.appearance === 'paper') return 'paper';
  return theme.appearance === 'refrigerator' || theme.preset === refrigeratorTheme.name
    ? 'refrigerator' : 'standard';
}

export function themeCssValues(theme: ThemePresentation) {
  const css: Record<string, string> = {};
  (Object.keys(themeVariables) as Array<keyof ThemeValues>).forEach((key) => {
    css[themeVariables[key]] = normalizeHex(theme.values[key]) ?? defaultTheme[key];
  });
  css['--surface-raised'] = themeAppearance(theme) === 'refrigerator'
    ? css['--quiet']!
    : `color-mix(in srgb, ${css['--quiet']} 12%, #FFFFFF 88%)`;
  css['--corner-scale'] = String(clampRoundness(theme.roundness) / 100);
  css['--shadow'] = `color-mix(in srgb, ${css['--outline']} 55%, transparent)`;
  css['--btn-bg'] = css['--action']!;
  css['--chip-bg'] = `color-mix(in srgb, ${css['--surface-raised']} 86%, ${css['--selection']} 14%)`;
  css['--primary-fg'] = contrastForeground(css['--primary']!);
  css['--text-fg'] = contrastForeground(css['--text']!);
  css['--btn-fg'] = contrastForeground(css['--btn-bg']!);
  css['--chip-fg'] = css['--btn-fg']!;
  return css;
}

export function applyThemeToRoot(
  theme: ThemePresentation,
  root: HTMLElement | null = typeof document === 'undefined' ? null : document.documentElement,
) {
  if (!root) return;
  const css = themeCssValues(theme);
  Object.entries(css).forEach(([property, value]) => root.style.setProperty(property, value));
  root.dataset.themeAppearance = themeAppearance(theme);
  root.ownerDocument?.querySelector('meta[name="theme-color"]')?.setAttribute(
    'content', root.dataset.themeAppearance === 'paper' ? css['--quiet']!
      : root.dataset.themeAppearance === 'refrigerator' ? css['--primary']! : '#FFFFFF',
  );
  root.dataset.themePreapplied = 'true';
}

export function writeTheme(theme: Pick<ThemeState, 'values' | 'roundness' | 'preset' | 'appearance'>) {
  const appearance = themeAppearance(theme);
  const payload: ThemeState = {
    values: { ...defaultTheme },
    roundness: clampRoundness(theme.roundness),
    preset: theme.preset,
    updatedAt: Date.now(),
    ...(appearance === 'standard' ? {} : { appearance }),
  };
  (Object.keys(defaultTheme) as Array<keyof ThemeValues>).forEach((key) => {
    payload.values[key] = normalizeHex(theme.values[key]) ?? defaultTheme[key];
  });
  const serialized = JSON.stringify(payload);
  [availableStorage('localStorage'), availableStorage('sessionStorage')].forEach((storage) => {
    try { storage?.setItem(THEME_KEY, serialized); } catch { /* The current page still receives the theme. */ }
  });
  applyThemeToRoot(payload);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(THEME_CHANGED_EVENT, { detail: payload }));
  return payload;
}

export function readNavSettings(
  local: StorageLike | null = availableStorage('localStorage'),
  session: StorageLike | null = availableStorage('sessionStorage'),
): NavSettings {
  const parsed = newestStored(local, session, NAV_SETTINGS_KEY) as { enabled?: unknown } | null;
  const enabled = parsed?.enabled && typeof parsed.enabled === 'object' && !Array.isArray(parsed.enabled)
    ? parsed.enabled as Partial<NavSettings>
    : {};
  const settings = { ...defaultNavSettings };
  (Object.keys(defaultNavSettings) as NavItemId[]).forEach((key) => {
    if (typeof enabled[key] === 'boolean') settings[key] = enabled[key];
  });
  return settings;
}

export function writeNavSettings(enabled: NavSettings) {
  const serialized = JSON.stringify({ enabled: { ...enabled }, updatedAt: Date.now() });
  [availableStorage('localStorage'), availableStorage('sessionStorage')].forEach((storage) => {
    try { storage?.setItem(NAV_SETTINGS_KEY, serialized); } catch { /* The current page still receives the settings. */ }
  });
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(NAV_SETTINGS_CHANGED_EVENT, { detail: enabled }));
}

export function synchronizeCustomizerMirrors(
  snapshot: Record<string, unknown>,
  session: StorageLike | null = availableStorage('sessionStorage'),
) {
  if (!session) return;
  [THEME_KEY, NAV_SETTINGS_KEY].forEach((key) => {
    try {
      const value = snapshot[key];
      if (typeof value === 'string') session.setItem(key, value);
      else if (value === undefined || value === null) session.removeItem(key);
      else session.setItem(key, JSON.stringify(value));
    } catch { /* Reload will still use the restored local snapshot where session storage is unavailable. */ }
  });
}
