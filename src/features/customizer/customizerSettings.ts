import { previousClassicOptions, appearanceAttributes, classicOptions, paperOptions, oldPaperOptions, previousMoldedOptions, previousAdaptiveOptions, sameAppearance, readAppearanceOptions, previousPaperOptions, previousRefrigeratorOptions, type AppearanceOptions, type ColorKey } from './appearanceOptions';
import { bevelProperties, boardLayers, shadowProperties, shortcutMaterialProperties, sharedMaterialProperties } from './material';
import { builtInPresetNames, classicTheme, defaultTheme, paperPreset, previousStoragePreset, refreshedPreset, type SavedThemePreset, type ThemeValues } from './themePresets';
export { builtInPresetNames, classicTheme, defaultTheme, paperPreset, type SavedThemePreset, type ThemeValues } from './themePresets';
import { normalizeHex } from './colorDrag';
import refrigeratorTheme from './refrigeratorTheme.json' with { type: 'json' };

export const THEME_KEY = 'nvcApp.theme';
export const NAV_SETTINGS_KEY = 'nvcApp.navSettings';
export const NAV_SETTINGS_CHANGED_EVENT = 'allneeds:nav-settings-changed';
export const THEME_CHANGED_EVENT = 'allneeds:theme-changed';

export type ThemeState = {
  values: ThemeValues;
  roundness: number;
  preset: string;
  updatedAt: number;
  options: AppearanceOptions;
  savedPresets: SavedThemePreset[];
};
function readSavedPresets(input: unknown): SavedThemePreset[] {
  if (!Array.isArray(input)) return [];
  const names = new Set<string>(builtInPresetNames.map(name => name.toLowerCase()));
  return input.flatMap(item => {
    if (!item || typeof item.name !== 'string' || !item.name.trim() || !item.values || typeof item.values !== 'object') return [];
    let name = item.name.trim().slice(0, 64);
    // Win95 became a built-in after personal presets shipped. Keep any older namesake.
    if (name.toLowerCase() === 'win95') {
      const inLibrary = (candidate: string) => names.has(candidate.toLowerCase())
        || input.some(other => typeof other?.name === 'string' && other.name.trim().toLowerCase() === candidate.toLowerCase());
      let suffix = 1;
      while (inLibrary(suffix === 1 ? 'Win95 (personal)' : `Win95 (personal ${suffix})`)) suffix++;
      name = suffix === 1 ? 'Win95 (personal)' : `Win95 (personal ${suffix})`;
    }
    if (names.has(name.toLowerCase())) return [];
    names.add(name.toLowerCase());
    return [{ name, values: normalizeStoredThemeValues(item.values, defaultTheme), roundness: clampRoundness(item.roundness), options: readAppearanceOptions(item.options) }];
  });
}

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
    values?: unknown; roundness?: unknown; preset?: unknown; updatedAt?: unknown; appearance?: unknown; options?: unknown; savedPresets?: unknown;
  } | null;
  if (!parsed || !parsed.values || typeof parsed.values !== 'object' || Array.isArray(parsed.values)) {
    return { values: { ...paperPreset.values }, roundness: paperPreset.roundness, options: { ...paperOptions }, savedPresets: [], preset: paperPreset.name, updatedAt: 0 };
  }
  // Only old saves choose defaults by material name. Modern saves are complete
  // settings records, including when their preset label is stale or missing.
  const legacy = !parsed.options || typeof parsed.options !== 'object' || Array.isArray(parsed.options);
  const defaults = !legacy ? classicOptions : parsed.appearance === 'paper' ? previousPaperOptions
    : parsed.appearance === 'refrigerator' || parsed.preset === refrigeratorTheme.name ? previousRefrigeratorOptions : classicOptions;
  const options = readAppearanceOptions(parsed.options, defaults);
  let values = normalizeStoredThemeValues(parsed.values, (defaults === previousPaperOptions || !legacy) ? defaultTheme : classicTheme);
  // Upgrade only the untouched old preset. Individually edited colors remain user-owned.
  if (legacy && parsed.preset === refrigeratorTheme.name
    && (Object.keys(defaultTheme) as Array<keyof ThemeValues>).every((key) =>
      values[key] === refrigeratorTheme.previousValues[key])) {
    values = { ...refrigeratorTheme.values };
  }
  const roundness = clampRoundness(parsed.roundness ?? (defaults === previousPaperOptions ? paperPreset.roundness : 100));
  const preset = legacy && parsed.preset === 'Default' && defaults === classicOptions ? 'Classic'
    : typeof parsed.preset === 'string' ? parsed.preset : '';
  const oldFormat = legacy || !Object.hasOwn(parsed.options as object, 'sheen');
  const untouchedFormerDefault = preset === 'Default' && roundness === paperPreset.roundness
    && sameAppearance(options, oldPaperOptions) && Object.keys(defaultTheme).every(key =>
      values[key as keyof ThemeValues] === defaultTheme[key as keyof ThemeValues])
    && !!parsed.options && !Object.hasOwn(parsed.options as object, 'doorrelief');
  const untouchedMoldedDefault = preset === 'Default' && roundness === paperPreset.roundness
    && sameAppearance(options, previousMoldedOptions) && Object.keys(defaultTheme).every(key =>
      values[key as keyof ThemeValues] === defaultTheme[key as keyof ThemeValues])
    && !legacy && !Object.hasOwn(parsed.options as object, 'surfaces');
  const untouchedAdaptiveDefault = preset === 'Default' && roundness === paperPreset.roundness
    && !legacy && !Object.hasOwn(parsed.options as object, 'magnetgap')
    && sameAppearance(options, previousAdaptiveOptions) && Object.keys(defaultTheme).every(key =>
      values[key as keyof ThemeValues] === defaultTheme[key as keyof ThemeValues]);
  const untouchedClassic = preset === 'Classic' && roundness === 100 && sameAppearance(options, previousClassicOptions)
    && (Object.keys(classicTheme) as (keyof ThemeValues)[]).every(key => values[key] === classicTheme[key]);
  const refreshed = untouchedClassic ? { values: classicTheme, options: classicOptions } : untouchedFormerDefault || untouchedMoldedDefault || untouchedAdaptiveDefault ? paperPreset : oldFormat ? refreshedPreset(preset, values, roundness, options)
    : previousStoragePreset(preset, values, roundness, options, !Object.hasOwn(parsed.options as object, 'storage'));
  return {
    values: refreshed ? { ...refreshed.values } : values, roundness, preset,
    updatedAt: updatedAt(parsed),
    options: refreshed ? { ...refreshed.options } : options, savedPresets: readSavedPresets(parsed.savedPresets),
  };
}

function relativeLuminance(hex: string) {
  const normalized = normalizeHex(hex) ?? '#000000';
  const channels = [1, 3, 5].map((start) => Number.parseInt(normalized.slice(start, start + 2), 16) / 255)
    .map((channel) => channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

function mixColor(first: string, second: string, secondShare: number) {
  const channels = [1, 3, 5].map(start => {
    const a = parseInt(first.slice(start, start + 2), 16);
    const b = parseInt(second.slice(start, start + 2), 16);
    return Math.round(a + (b - a) * secondShare).toString(16).padStart(2, '0');
  });
  return `#${channels.join('')}`.toUpperCase();
}

export function contrastForeground(background: string, preferred?: string) {
  const backgroundLuminance = relativeLuminance(background);
  if (preferred) {
    const ink = relativeLuminance(preferred);
    if ((Math.max(backgroundLuminance, ink) + .05) / (Math.min(backgroundLuminance, ink) + .05) >= 4.5) return preferred;
  }
  const blackRatio = (backgroundLuminance + 0.05) / 0.05;
  const whiteRatio = (relativeLuminance('#FFFFFF') + 0.05) / (backgroundLuminance + 0.05);
  return blackRatio >= whiteRatio ? '#000000' : '#FFFFFF';
}

type ThemePresentation = Pick<ThemeState, 'values' | 'roundness'> & { options?: AppearanceOptions };

// Bound the strongest part of the coating against the same ink used for the
// captions. Mid-tone custom board colors have less contrast to spare.
function readableOpacity(base: string, ink: string, overlay: string, amount: number) {
  const foreground = relativeLuminance(ink);
  const lighterInk = foreground > relativeLuminance(base);
  function readable(opacity: number) {
    const surface = relativeLuminance(mixColor(base, overlay, opacity));
    return (lighterInk ? (foreground + .05) / (surface + .05) : (surface + .05) / (foreground + .05)) >= 4.5;
  }
  if (readable(amount)) return amount;
  let low = 0;
  let high = amount;
  for (let i = 0; i < 8; i++) {
    const mid = (low + high) / 2;
    if (readable(mid)) low = mid;
    else high = mid;
  }
  return low;
}

export function surfaceColor(key: ColorKey, settings: AppearanceOptions, values: ThemeValues): string {
  const source = settings[key];
  if (source.startsWith('#')) return source;
  if (source === 'none') return values.primary;
  if (source === 'auto' && key === 'casefolder') return mixColor(surfaceColor('caselining', settings, values), '#FFE2AB', .56);
  if (source === 'auto' && key === 'doormark') return values.text;
  if (source === 'auto' && key === 'doorbuttonink') return values.text;
  if (source === 'auto' && key === 'doorlabelink') return values.text;
  if (source === 'auto') return key === 'desktop' ? (settings.canvas === 'solid' ? values.quiet : values.primary)
    : mixColor('#FFFFFF', values.quiet, settings.paperTone / 100);
  if (source === 'white') return '#FFFFFF';
  if (source === 'palette') return values.selection;
  if (source === 'paper') return key === 'stock' ? mixColor(values.quiet, values.selection, .28)
    : mixColor('#FFFFFF', values.quiet, settings.paperTone / 100);
  return values[source as keyof ThemeValues];
}

export function themeCssValues(theme: ThemePresentation) {
  const css: Record<string, string> = {};
  (Object.keys(themeVariables) as Array<keyof ThemeValues>).forEach((key) => {
    css[themeVariables[key]] = normalizeHex(theme.values[key]) ?? defaultTheme[key];
  });
  // A local reading surface can have a different ink from a pigment on
  // that surface. Keep stable palette ink for independently colored objects.
  css['--palette-text'] = css['--text']!;
  css['--palette-secondary'] = css['--secondary']!;
  const settings = theme.options ?? classicOptions;
  const quiet = css['--quiet']!;
  const sheetTint = settings.paperTone;
  css['--surface-raised'] = sheetTint === 100 ? quiet : `color-mix(in srgb, ${quiet} ${sheetTint}%, #FFFFFF ${100 - sheetTint}%)`;
  const sheetColor = mixColor('#FFFFFF', quiet, sheetTint / 100);
  css['--sheet-ink'] = contrastForeground(sheetColor, css['--text']);
  // Keep categorical plot pigments and their readable ink at the same
  // palette boundary as the material system. Mixed preserves the existing
  // 28% primary / 72% quiet relationship without a feature-local paint rule.
  const plotCategories = { positive:css['--positive']!, selection:css['--selection']!, action:css['--action']!, attention:css['--attention']!, mixed:mixColor(css['--primary']!,quiet,.72) };
  for(const [category,pigment] of Object.entries(plotCategories)){
    css['--plot-category-'+category]=pigment;
    css['--plot-category-'+category+'-ink']=contrastForeground(pigment,css['--text']);
  }
  css['--plot-hub']=mixColor(sheetColor,css['--action']!,.2);
  css['--plot-hub-ink']=contrastForeground(css['--plot-hub'],css['--text']);
  const caseColor = surfaceColor('casecolor', settings, theme.values);
  const lining = surfaceColor('caselining', settings, theme.values);
  css['--case-color'] = caseColor;
  css['--case-ink'] = contrastForeground(caseColor, css['--text']);
  css['--lining'] = lining;
  // The textured leather recess is darker than its dye swatch. Use the same
  // pigment for the lining surface and both of its foreground contrast checks.
  const caseEdge = mixColor(caseColor, '#000000', .30);
  const liningStock = settings.storage === 'leather'
    ? mixColor(lining, caseEdge, settings.casegrain / 100 * .36)
    : lining;
  css['--case-edge'] = caseEdge;
  css['--lining-stock'] = liningStock;
  css['--lining-ink'] = contrastForeground(liningStock, css['--text']);
  css['--lining-secondary'] = contrastForeground(liningStock, css['--secondary']);
  const folder = surfaceColor('casefolder', settings, theme.values);
  css['--folder-paper'] = folder;
  css['--folder-ink'] = contrastForeground(folder, css['--text']);
  css['--case-texture'] = String(settings.casegrain / 100);
  const canvas = surfaceColor('desktop', settings, theme.values);
  const caption = surfaceColor('caption', settings, theme.values);
  const field = surfaceColor('field', settings, theme.values);
  css['--canvas-color'] = canvas;
  css['--canvas-ink'] = contrastForeground(canvas, css['--text']);
  css['--caption-color'] = caption;
  css['--caption-ink'] = contrastForeground(caption);
  css['--field-color'] = field;
  css['--field-ink'] = contrastForeground(field, css['--text']);
  // Physical devices and readouts have one editable display pigment.
  // Original panel recipes retain their historic derived display stock.
  const displaySurface = settings.surfaces === 'panels'
    ? mixColor(mixColor(field, quiet, .72), css['--text']!, .06)
    : surfaceColor('doorinsert', settings, theme.values);
  css['--eink-surface'] = displaySurface;
  css['--eink-foreground'] = contrastForeground(displaySurface, css['--text']);
  css['--eink-secondary'] = contrastForeground(displaySurface, mixColor(displaySurface, css['--eink-foreground']!, .82));
  css['--field-placeholder'] = contrastForeground(field, css['--secondary']);
  Object.assign(css, bevelProperties(settings.bevel));
  const boardColor = surfaceColor('board', settings, theme.values);
  const raised = settings.board === 'paper';
  css['--board-base'] = raised ? 'color-mix(in srgb, var(--surface-raised) 85%, transparent)' : boardColor;
  css['--board-play-base'] = raised ? 'color-mix(in srgb, var(--selection) 9%, var(--surface-raised) 91%)' : boardColor;
  const tintedBoard = mixColor(boardColor, theme.values.selection, settings.tint / 100);
  css['--board-foreground'] = contrastForeground(tintedBoard, raised ? css['--text'] : undefined);
  css['--board-outline'] = raised ? 'var(--outline)' : 'color-mix(in srgb, var(--board-foreground) 18%, var(--board-base))';
  css['--magnet-focus'] = 'var(--board-foreground)';
  if (settings.relief) {
    const level = settings.relief / 100;
    const gloss = level * (1.6 - .6 * level);
    const ink = css['--board-foreground'];
    const shadeDepth = .11 + .55 * (1 - Math.sqrt(relativeLuminance(tintedBoard))) ** 2;
    const shade = readableOpacity(tintedBoard, ink, '#000000', gloss * shadeDepth);
    const shaded = mixColor(tintedBoard, '#000000', shade);
    // Peak alpha of the reflected daylight in the optical map.
    const peak = .45;
    css['--enamel-opacity'] = String(readableOpacity(shaded, ink, '#FFFFFF', gloss * peak) / peak);
    css['--enamel-shade'] = `rgb(0 0 0 / ${shade})`;
  } else {
    css['--enamel-opacity'] = '0';
    css['--enamel-shade'] = 'transparent';
  }
  const coating = boardLayers(settings);
  css['--board-background'] = coating + 'var(--board-base)';
  css['--board-play-background'] = coating + 'var(--board-play-base)';
  css['--board-edge'] = settings.sheen ? `inset 0 1px 0 color-mix(in srgb, var(--board-foreground) ${Math.abs(settings.sheen) * (settings.sheen > 0 ? 2 : 1)}%, transparent)` : 'var(--resting-board-edge)';
  css['--board-tint'] = String(settings.tint / 100);
  css['--enamel-sheen'] = `${settings.sheen}%`;
  css['--enamel-relief'] = `${settings.relief}%`;
  css['--overlay-blur'] = `${settings.blur}px`;
  css['--feeling-art-opacity'] = String(settings.feelingInk / 100);
  css['--need-art-strength'] = String(settings.needInk / 100);
  css['--feature-role-share'] = `${settings.accent}%`;
  Object.assign(css, shortcutMaterialProperties(settings), sharedMaterialProperties(settings, theme.roundness));
  const shortcutInsert = surfaceColor('doorinsert', settings, theme.values);
  const shortcutKey = surfaceColor('doorbutton', settings, theme.values);
  const shortcutLabel = surfaceColor('doorlabel', settings, theme.values);
  const mark = surfaceColor('doormark', settings, theme.values);
  css['--material-paper-ink'] = contrastForeground(sheetColor, css['--text']);
  css['--material-paper-secondary'] = contrastForeground(sheetColor, css['--secondary']);
  css['--material-card-ink'] = contrastForeground(css['--positive']!, css['--text']);
  css['--material-card-secondary'] = contrastForeground(css['--positive']!, css['--secondary']);
  css['--material-field-ink'] = contrastForeground(shortcutInsert, css['--text']);
  css['--shortcut-insert'] = shortcutInsert;
  css['--shortcut-key'] = shortcutKey;
  css['--shortcut-key-foreground'] = contrastForeground(shortcutKey, surfaceColor('doorbuttonink', settings, theme.values));
  css['--shortcut-caption'] = shortcutLabel;
  const labelBase = settings.doorlabelback === 'on' ? shortcutLabel : settings.mount === 'board' ? tintedBoard : settings.mount === 'canvas' ? canvas : settings.mount === 'panel' ? theme.values.quiet : sheetColor;
  css['--shortcut-caption-foreground'] = contrastForeground(labelBase, surfaceColor('doorlabelink', settings, theme.values));
  for (const [tone, key] of [['observations', 'doorobservation'], ['feelings', 'doorfeeling'], ['needs', 'doorneed']] as const) {
    const face = surfaceColor(key, settings, theme.values);
    const artworkSurface = settings.doorscreen === 'on' ? shortcutInsert : face;
    const preferred = settings.doormark === 'auto' ? mixColor(contrastForeground(artworkSurface, mark), face, settings.accent / 200) : mark;
    if (tone === 'observations') {
      css['--material-instrument-ink'] = contrastForeground(face, css['--text']);
      css['--material-instrument-secondary'] = contrastForeground(face, css['--secondary']);
    }
    css[`--shortcut-${tone}`] = face;
    css[`--shortcut-${tone}-housing-ink`] = contrastForeground(face, css['--palette-text']);
    css[`--shortcut-${tone}-foreground`] = contrastForeground(artworkSurface, preferred);
  }
  css['--illustration-filter'] = settings.saturation === 100 ? 'none' : `grayscale(${1 - settings.saturation / 100})`;
  css['--magnet-label-surface'] = settings.backing ? `color-mix(in srgb, var(--quiet) ${settings.backing}%, transparent)` : 'transparent';
  css['--word-weight'] = String(settings.weight);
  css['--nav-magnet-weight'] = String(settings.navweight);
  css['--nav-magnet-spacing'] = `${settings.track / 100}em`;
  css['--magnet-packing-gap'] = `${settings.magnetgap}px`;
  for (const token of ['--border-strong', '--board-border-width', '--magnet-border-width', '--sheet-border-compact']) css[token] = `${settings.edges}px`;
  css['--sheet-border-wide'] = `${1 + (settings.edges - 1) * 1.5}px`;
  Object.assign(css, shadowProperties(settings.surfaces === 'panels' ? settings.depth : settings.doorshadow));
  if (settings.surfaces !== 'panels') {
    // Every ordinary magnet, sheet and control that already consumes the
    // shared shadow tokens participates in the same material-depth slider.
    css['--shadow-small'] = css['--material-word-shadow']!;
    css['--shadow-medium'] = css['--material-card-shadow']!;
    css['--shadow-tactile'] = css['--material-card-shadow']!;
    css['--shadow-tactile-hover'] = css['--material-card-shadow']!;
    if (!settings.doorshadow) for (const key of ['--nav-shadow-depth', '--nav-active-depth', '--nav-active-hover-depth', '--nav-active-held-depth']) css[key] = '0px';
    css['--sheet-shadow'] = css['--material-sheet-shadow']!;
    css['--strip-shadow'] = settings.doorshadow ? `drop-shadow(${css['--material-word-shadow']})` : 'none';
  }
  if (settings.grain < 0) {
    const line = `color-mix(in srgb, var(--outline) ${-settings.grain * .13}%, transparent)`;
    css['--paper-grain'] = `repeating-linear-gradient(0deg, transparent 0 15px, ${line} 15px 16px), repeating-linear-gradient(90deg, transparent 0 15px, ${line} 15px 16px)`;
  } else {
    css['--paper-grain'] = settings.grain ? `linear-gradient(106deg, color-mix(in srgb, var(--outline) ${settings.grain * .05}%, transparent), transparent 42%, color-mix(in srgb, var(--outline) ${settings.grain * .025}%, transparent))` : 'none';
  }
  for (const role of ['selection', 'action', 'positive']) {
    const fill = css[`--${role}`]!;
    const base = contrastForeground(fill, css['--text']);
    const mixed = mixColor(base, fill, settings.accent / 200);
    css[`--${role}-print`] = contrastForeground(fill, mixed);
  }
  css['--stock-color'] = surfaceColor('stock', settings, theme.values);
  css['--nav-stock'] = settings.stock === 'paper' ? 'color-mix(in srgb, var(--quiet) 80%, var(--attention))' : css['--stock-color']!;
  const navStock = settings.stock === 'paper' ? mixColor(css['--quiet']!, css['--attention']!, .2) : css['--stock-color']!;
  css['--nav-stock-ink'] = contrastForeground(navStock, css['--text']);
  css['--active-nav-ink'] = contrastForeground(mixColor(css['--selection']!, css['--primary']!, .4), css['--text']);
  css['--selection-ink'] = contrastForeground(css['--selection']!, css['--text']);
  css['--stock-ink'] = contrastForeground(css['--stock-color']!, css['--text']);
  css['--quiet-ink'] = contrastForeground(css['--quiet']!, css['--text']);
  css['--quiet-secondary'] = contrastForeground(css['--quiet']!, css['--secondary']);
  css['--palette-quiet-ink'] = css['--quiet-ink']!;
  css['--palette-quiet-secondary'] = css['--quiet-secondary']!;
  css['--material-attention-ink'] = contrastForeground(css['--attention']!, css['--text']);
  css['--material-action-ink'] = contrastForeground(css['--action']!, css['--text']);
  css['--corner-scale'] = String(clampRoundness(theme.roundness) / 100);
  css['--shadow'] = `color-mix(in srgb, ${css['--outline']} 55%, transparent)`;
  css['--btn-bg'] = css['--action']!;
  css['--chip-bg'] = `color-mix(in srgb, ${css['--surface-raised']} 86%, ${css['--selection']} 14%)`;
  css['--primary-fg'] = contrastForeground(css['--primary']!);
  css['--secondary-fg'] = contrastForeground(css['--secondary']!);
  css['--text-fg'] = contrastForeground(css['--text']!);
  css['--btn-fg'] = contrastForeground(css['--btn-bg']!);
  css['--chip-fg'] = contrastForeground(mixColor(sheetColor, css['--selection']!, .14), css['--btn-fg']);
  return css;
}

export function applyThemeToRoot(
  theme: ThemePresentation,
  root: HTMLElement | null = typeof document === 'undefined' ? null : document.documentElement,
) {
  if (!root) return;
  const css = themeCssValues(theme);
  Object.entries(css).forEach(([property, value]) => root.style.setProperty(property, value));
  const settings = theme.options ?? classicOptions;
  for (const [attribute, value] of Object.entries(appearanceAttributes(settings))) root.setAttribute(attribute, value);
  const chromeColor = surfaceColor('chrome', settings, theme.values);
  root.ownerDocument?.querySelector('meta[name="theme-color"]')?.setAttribute('content', chromeColor);
  root.dataset.themePreapplied = 'true';
}

export function writeTheme(theme: Omit<ThemeState, 'updatedAt'>) {
  const payload: ThemeState = {
    values: { ...defaultTheme },
    roundness: clampRoundness(theme.roundness),
    preset: theme.preset,
    updatedAt: Date.now(),
    options: readAppearanceOptions(theme.options),
    savedPresets: theme.savedPresets,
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
    if (key !== 'customizer' && typeof enabled[key] === 'boolean') settings[key] = enabled[key];
  });
  return settings;
}

export function writeNavSettings(enabled: NavSettings) {
  const serialized = JSON.stringify({ enabled: { ...enabled, customizer: true }, updatedAt: Date.now() });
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

/** Use the same derivation as the global editor, but only install the changed
 * channels on this route and its own Customizer. Inheritance needs no styles. */
