import { classicOptions, refrigeratorOptions, sameAppearance } from './appearanceOptions';
import { classicTheme, defaultTheme, paperPreset, type SavedThemePreset, type ThemeState, type ThemeValues } from './customizerSettings';
import refrigeratorTheme from './refrigeratorTheme.json' with { type: 'json' };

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
    name: refrigeratorTheme.name,
    values: refrigeratorTheme.values,
    roundness: refrigeratorTheme.roundness,
    options: refrigeratorOptions,
  },
  {
    name: 'Pixel Art', options: classicOptions,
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
    name: 'Matrix', options: classicOptions,
    values: {
      primary: '#0B3D1F',
      quiet: '#D8FFD8',
      text: '#061A0B',
      secondary: '#164D24',
      action: '#39FF14',
      positive: '#7CFF6B',
      attention: '#C6FF00',
      selection: '#A8FFCF',
      outline: '#031007',
    },
    roundness: 0,
  },
  {
    name: 'Blueprint', options: classicOptions,
    values: {
      primary: '#0B4F8A',
      quiet: '#EAF5FF',
      text: '#08243B',
      secondary: '#24516F',
      action: '#FF7A90',
      positive: '#79E5D0',
      attention: '#FFE58A',
      selection: '#8ED8FF',
      outline: '#061C2E',
    },
    roundness: 25,
  },
];

const themeKeys = Object.keys(defaultTheme) as Array<keyof ThemeValues>;

export function resolveThemePresetName(theme: Pick<ThemeState, 'values' | 'roundness' | 'preset'> & Partial<Pick<ThemeState, 'options' | 'savedPresets'>>) {
  const matches = (candidate: ThemePreset) => candidate.roundness === theme.roundness
    && sameAppearance(candidate.options, theme.options ?? classicOptions)
    && themeKeys.every(key => candidate.values[key].toUpperCase() === theme.values[key].toUpperCase());
  const presets = [...themePresets, ...(theme.savedPresets ?? [])];
  const exact = presets.find(candidate => candidate.name === theme.preset && matches(candidate)) ?? presets.find(matches);
  return exact?.name ?? '';
}
