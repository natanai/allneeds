import { cardFileOptions, previousClassicOptions, classicOptions, paperOptions, oldPaperOptions, framedShortcutOptions, iconShortcutOptions, previousPaperOptions, previousRefrigeratorOptions, refrigeratorOptions, sameAppearance, type AppearanceOptions } from './appearanceOptions';
import type { ThemeState } from './customizerSettings';
import refrigeratorTheme from './refrigeratorTheme.json' with { type: 'json' };

export const defaultTheme = {
  primary: '#252624', quiet: '#F2F0E8', text: '#251E2B', secondary: '#514B53',
  action: '#EFD7D8', positive: '#DAE3D1', attention: '#EEE4BC', selection: '#DCD5E3', outline: '#302D32',
} as const;

export const paperPreset = { name: 'Default', values: defaultTheme, roundness: 10, options: paperOptions } as const;
export const classicTheme = {
  primary: '#74569B', quiet: '#EDE4FF', text: '#1F1230', secondary: '#392351',
  action: '#FFB3CB', positive: '#96FBC7', attention: '#F7FFAE', selection: '#D3F1FF', outline: '#12081F',
} as const;

export type ThemeValues = Record<keyof typeof defaultTheme, string>;
export const builtInPresetNames = ['Default', 'Classic', 'Win95'] as const;
export type SavedThemePreset = { name: string; values: ThemeValues; roundness: number; options: AppearanceOptions };

export type ThemePreset = Readonly<SavedThemePreset>;

export const themePresets: readonly ThemePreset[] = [
  paperPreset,
  {
    name: 'Classic',
    values: classicTheme,
    options: classicOptions,
    roundness: 100,
  },
  {
    name: 'Win95',
    values: {
      primary: '#000080', quiet: '#C0C0C0', text: '#000000', secondary: '#303030',
      action: '#D4D0C8', positive: '#B5CEBF', attention: '#FFFFD7', selection: '#B4C8DE', outline: '#000000',
    },
    roundness: 0,
    options: {
      ...previousClassicOptions, ...iconShortcutOptions, storage: 'tray', casecolor: 'quiet', caselining: 'white', canvas: 'solid', desktop: '#008080', board: 'quiet', chrome: '#008080', tint: 0,
      mount: 'canvas', doors: 'icons', stock: 'quiet', paperTone: 100, grain: 0, edges: 1, depth: 0,
      caption: 'primary', field: 'white', bevel: 100, focus: 'dot', dock: 'bottom', menu: 'desktop', switch: 'print',
      bodytype: 'system', type: 'system', headings: 'system', navtype: 'system', navcase: 'original',
      navweight: 400, weight: 400, track: 0, titles: 'natural', artwork: 'stamp', feelingInk: 100, needInk: 75,
    },
  },
];

// These recipes are used only to read profiles saved before presets stored their full settings.
export const retiredPresets: readonly ThemePreset[] = [
  {
    name: refrigeratorTheme.name,
    values: refrigeratorTheme.values,
    roundness: refrigeratorTheme.roundness,
    options: refrigeratorOptions,
  },
  {
    name: 'Pixel Art',
    options: { ...previousClassicOptions, canvas: 'solid', desktop: '#E8D5FF', board: '#30204A', mount: 'board',
      doors: 'framed', menu: 'print', switch: 'print', paperTone: 100, artwork: 'stamp',
      type: 'mono', navtype: 'mono', headings: 'print', navweight: 700, weight: 700,
      track: 0, feelingInk: 100, needInk: 100, accent: 45, chrome: '#30204A', blur: 0,
      bevel: 0, edges: 3, depth: 100, tint: 0, sheen: 0, relief: 0 },
    values: {
      primary: '#2B1B46',
      quiet: '#F6E6FF',
      text: '#1B102B',
      secondary: '#4A2B63',
      action: '#FF5DA2',
      positive: '#55E6C1',
      attention: '#FFD166',
      selection: '#63C5FF',
      outline: '#0B0711',
    },
    roundness: 0,
  },
  {
    name: 'Matrix',
    options: { ...oldPaperOptions, ...framedShortcutOptions, canvas: 'solid', desktop: '#071B10', board: '#0C2519',
      stock: '#A8F7AD', chrome: '#071B10', doors: 'framed', sheen: 0, relief: 0, tint: 0,
      paperTone: 100, switch: 'enamel', saturation: 0, navcase: 'upper', titles: 'upper',
      navweight: 700, track: 0, weight: 500, backing: 12, feelingInk: 100, needInk: 68,
      accent: 20, edges: 1, depth: 0, focus: 'solid', field: 'quiet' },
    values: {
      primary: '#142D1F',
      quiet: '#DDEAD6',
      text: '#0F2418',
      secondary: '#335840',
      action: '#77EA88',
      positive: '#B1F3A8',
      attention: '#E5F0A1',
      selection: '#91E8BC',
      outline: '#142B1B',
    },
    roundness: 0,
  },
  {
    name: 'Blueprint',
    options: { ...oldPaperOptions, ...framedShortcutOptions, desktop: '#D6E8F5', board: '#174F83', sheen: 0, relief: 0,
      grain: -100, tint: 0, paperTone: 100, mount: 'sheet', doors: 'framed',
      stock: '#EAF5FF', depth: 0, edges: 1.5, saturation: 0, navcase: 'upper',
      navtype: 'mono', headings: 'print', titles: 'upper', weight: 500, navweight: 650,
      track: 0, needInk: 90, accent: 20, chrome: 'primary', focus: 'solid' },
    values: {
      primary: '#204F79',
      quiet: '#ECF4F8',
      text: '#142B40',
      secondary: '#37536A',
      action: '#E2BFAA',
      positive: '#C3DDD8',
      attention: '#E9DDB5',
      selection: '#BBDCEB',
      outline: '#1C3C55',
    },
    roundness: 25,
  },
];

export function previousStoragePreset(name: string, values: ThemeValues, roundness: number, options: AppearanceOptions, beforeStorage: boolean) {
  // An edited appearance loses its built-in name. Keep custom blur amounts,
  // including zero, and refresh only exact matches for an earlier recipe.
  return themePresets.find(recipe => {
    if (recipe.name !== name || recipe.roundness !== roundness || !themeKeys.every(key => recipe.values[key] === values[key])) return false;
    if (!beforeStorage && name === 'Default') {
      const earlierLeather = { ...recipe.options, casecolor: '#573327', caselining: '#D9CAAD' } as const;
      if (sameAppearance(earlierLeather, options) || sameAppearance({ ...earlierLeather, blur: 0 }, options)) return true;
    }
    const previous = beforeStorage ? { ...recipe.options, ...cardFileOptions } : recipe.options;
    if (beforeStorage && sameAppearance(previous, options)) return true;
    return (name === 'Default' || name === 'Win95') && sameAppearance({ ...previous, blur: 0 }, options);
  });
}

// Recognize records saved before these two palettes and material recipes changed.
const previousPalettes: Partial<Record<string, ThemeValues>> = {
  Matrix: {
    primary: '#0B3D1F', quiet: '#D8FFD8', text: '#061A0B', secondary: '#164D24',
    action: '#39FF14', positive: '#7CFF6B', attention: '#C6FF00', selection: '#A8FFCF', outline: '#031007',
  },
  Blueprint: {
    primary: '#0B4F8A', quiet: '#EAF5FF', text: '#08243B', secondary: '#24516F',
    action: '#FF7A90', positive: '#79E5D0', attention: '#FFE58A', selection: '#8ED8FF', outline: '#061C2E',
  },
};

const themeKeys = Object.keys(defaultTheme) as Array<keyof ThemeValues>;

export function resolveThemePresetName(theme: Pick<ThemeState, 'values' | 'roundness' | 'preset'> & Partial<Pick<ThemeState, 'options' | 'savedPresets'>>) {
  const matches = (candidate: ThemePreset) => candidate.roundness === theme.roundness
    && sameAppearance(candidate.options, theme.options ?? classicOptions)
    && themeKeys.every(key => candidate.values[key].toUpperCase() === theme.values[key].toUpperCase());
  const presets = [...themePresets, ...(theme.savedPresets ?? [])];
  const exact = presets.find(candidate => candidate.name === theme.preset && matches(candidate)) ?? presets.find(matches);
  return exact?.name ?? '';
}

/** Only upgrade an untouched, named built-in. Old custom mixes and personal
 * presets keep their actual palette, geometry and material amounts. */
export function refreshedPreset(name: unknown, values: ThemeValues, roundness: number, options: AppearanceOptions) {
  const match = [...themePresets, ...retiredPresets].find(preset => preset.name === name && preset.roundness === roundness);
  if (!match) return;
  const palette = previousPalettes[match.name] ?? match.values;
  if (!themeKeys.every(key => palette[key] === values[key])) return;
  const previous = name === 'Default' ? previousPaperOptions
    : name === refrigeratorTheme.name ? previousRefrigeratorOptions
      : classicOptions;
  if (sameAppearance(previous, options)) return match;
}
