import { resolveThemePresetName, retiredPresets, themePresets } from './themePresets';
import { describe, expect, it } from 'vitest';

import {
  classicTheme,
  defaultNavSettings,
  defaultTheme,
  NAV_SETTINGS_KEY,
  palettes,
  paperPreset,
  readNavSettings,
  readTheme,
  synchronizeCustomizerMirrors,
  THEME_KEY,
  themeCssValues,
  themeRoleMetadata,
} from './customizerSettings';
import { previousClassicOptions, classicOptions, paperOptions, oldPaperOptions, previousMoldedOptions, previousAdaptiveOptions, previousPaperOptions, previousRefrigeratorOptions, refrigeratorOptions } from './appearanceOptions';
import refrigeratorTheme from './refrigeratorTheme.json' with { type: 'json' };

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
}

describe('saved customizer settings', () => {
  it('starts in paper and preserves the material of saved Default and custom themes', () => {
    expect(readTheme(null, null)).toEqual({
      values: paperPreset.values, roundness: paperPreset.roundness, options: paperOptions, savedPresets: [], preset: 'Default', updatedAt: 0,
    });
    const stored = (record: object) => memoryStorage({ [THEME_KEY]: JSON.stringify(record) });
    expect(readTheme(stored({ preset: 'Default', values: classicTheme, roundness: 100, updatedAt: 7 }), null))
      .toEqual({ values: classicTheme, roundness: 100, preset: 'Classic', updatedAt: 7, options: classicOptions, savedPresets: [] });
    expect(readTheme(stored({ preset: '', appearance: 'paper', values: { primary: '#234' }, roundness: 143, updatedAt: 8 }), null))
      .toEqual({ values: { ...defaultTheme, primary: '#223344' }, roundness: 143, preset: '', options: previousPaperOptions, savedPresets: [], updatedAt: 8 });
  });
  it('refreshes the original named Classic while preserving personal edits and saved copies', () => {
    const { doorpattern: _newSetting, ...options } = previousClassicOptions;
    const load = (preset: string, edits = {}) => readTheme(memoryStorage({ [THEME_KEY]: JSON.stringify({
      preset, values: classicTheme, roundness: 100, options: { ...options, ...edits },
    }) }), null).options;
    expect(load('Classic')).toEqual(classicOptions);
    expect(load('Classic', { doorrelief: 37 })).toEqual({ ...previousClassicOptions, doorrelief: 37 });
    expect(load('My old theme')).toEqual(previousClassicOptions);
  });

  it('updates only a complete named legacy recipe and migrates independent settings in its saved library', () => {
    const old = { ...classicOptions, board: 'light', chrome: 'light', finish: 'flat', gloss: 5, tint: 'full' };
    const options = Object.fromEntries(Object.entries(old).filter(([key]) => !['sheen', 'relief'].includes(key)));
    const pixel = retiredPresets.find(preset => preset.name === 'Pixel Art')!;
    const edited = { ...options, finish: 'brushed', gloss: 11, edges: 'fine', stock: 'paper' };
    const saved = { name: 'Saved mix', values: pixel.values, roundness: 0, options: edited };
    const read = (active: object) => readTheme(memoryStorage({ [THEME_KEY]: JSON.stringify({
      preset: pixel.name, values: pixel.values, roundness: 0, options: active, savedPresets: [saved], updatedAt: 42,
    }) }), null);
    expect(read(options).options).toEqual(pixel.options);
    expect(read(edited).options).toMatchObject({ board: 'paper', sheen: -11, edges: 1, relief: 0, stock: 'paper' });
    expect(read(options).savedPresets[0]?.options).toEqual(read(edited).options);
    expect(read(edited).updatedAt).toBe(42);
  });

  it('refreshes an original Matrix palette and preserves an edited or personally named copy', () => {
    const old = {
      primary: '#0B3D1F', quiet: '#D8FFD8', text: '#061A0B', secondary: '#164D24',
      action: '#39FF14', positive: '#7CFF6B', attention: '#C6FF00', selection: '#A8FFCF', outline: '#031007',
    };
    const current = retiredPresets.find(preset => preset.name === 'Matrix')!;
    const stored = (name: string, values: typeof old) => readTheme(memoryStorage({ [THEME_KEY]: JSON.stringify({
      preset: name, values, roundness: 0, updatedAt: 18,
    }) }), null);
    expect(stored('Matrix', old)).toMatchObject({ values: current.values, options: current.options });
    const edited = { ...old, action: '#AABBAA' };
    expect(stored('Matrix', edited)).toMatchObject({ values: edited, options: classicOptions, updatedAt: 18 });
    expect(stored('My saved green', old)).toMatchObject({ values: old, options: classicOptions });
  });

  it('keeps a personal Win95 preset when the built-in takes that name', () => {
    const original = { name: 'Win95', roundness: 21, values: defaultTheme, options: previousPaperOptions };
    const other = { ...original, name: 'Win95 (personal)', roundness: 75 };
    const current = readTheme(memoryStorage({ [THEME_KEY]: JSON.stringify({
      ...original, preset: original.name, savedPresets: [original, other],
    }) }), null);
    expect(current.savedPresets.map(preset => [preset.name, preset.roundness])).toEqual([
      ['Win95 (personal 2)', 21], ['Win95 (personal)', 75],
    ]);
    expect(resolveThemePresetName(current)).toBe('Win95 (personal 2)');
  });

  it('uses the newest valid local or session theme mirror', () => {
    const local = memoryStorage({
      [THEME_KEY]: JSON.stringify({ values: { primary: '#111111' }, roundness: 80, preset: 'Older', updatedAt: 10 }),
    });
    const session = memoryStorage({
      [THEME_KEY]: JSON.stringify({
        values: { primary: '#abc', action: 'not-a-color' },
        roundness: 245,
        preset: 'Newest',
        updatedAt: 20,
      }),
    });

    expect(readTheme(local, session)).toEqual({
      values: { ...classicTheme, primary: '#AABBCC' },
      roundness: 200, options: classicOptions, savedPresets: [],
      preset: 'Newest',
      updatedAt: 20,
    });
  });

  it('keeps local settings on equal timestamps and safely falls back on malformed data', () => {
    const local = memoryStorage({
      [THEME_KEY]: JSON.stringify({ values: { attention: '#123456' }, roundness: '50', updatedAt: 7 }),
    });
    const session = memoryStorage({ [THEME_KEY]: '{broken json' });

    expect(readTheme(local, session)).toMatchObject({
      values: { ...classicTheme, attention: '#123456' },
      roundness: 50,
      updatedAt: 7,
    });
  });

  it('migrates hue-keyed saved themes into the semantic role model', () => {
    const storage = memoryStorage({
      [THEME_KEY]: JSON.stringify({
        values: {
          plum: '#111111', lavender: '#222222', ink: '#333333', inkSoft: '#444444',
          rose: '#555555', mint: '#666666', gold: '#777777', sky: '#888888', outline: '#999999',
          surface: '#ABCDEF', peach: '#FEDCBA',
        },
        roundness: 100,
        updatedAt: 9,
      }),
    });

    expect(readTheme(storage, null).values).toEqual({
      primary: '#111111', quiet: '#222222', text: '#333333', secondary: '#444444',
      action: '#555555', positive: '#666666', attention: '#777777', selection: '#888888', outline: '#999999',
    });
  });

  it('prefers semantic values when modern and legacy fields coexist', () => {
    const storage = memoryStorage({
      [THEME_KEY]: JSON.stringify({ values: { primary: '#ABCDEF', plum: '#111111' }, updatedAt: 4 }),
    });
    expect(readTheme(storage, null).values.primary).toBe('#ABCDEF');
  });

  it('upgrades the untouched previous Refrigerator preset without changing its timestamp or corners', () => {
    const storage = memoryStorage({ [THEME_KEY]: JSON.stringify({
      values: refrigeratorTheme.previousValues, preset: 'Refrigerator', roundness: 0, updatedAt: 40,
    }) });
    expect(readTheme(storage, null)).toEqual({
      values: refrigeratorTheme.values, preset: 'Refrigerator', roundness: 0, updatedAt: 40,
      options: refrigeratorOptions, savedPresets: [],
    });
  });

  it('retains user colors and the material after a Refrigerator customization', () => {
    const values = { ...refrigeratorTheme.values, action: '#ABCDEF' };
    const storage = memoryStorage({ [THEME_KEY]: JSON.stringify({
      values, preset: '', appearance: 'refrigerator', roundness: 150, updatedAt: 41,
    }) });
    const theme = readTheme(storage, null);
    expect(theme.values).toEqual(values);
    expect(theme.roundness).toBe(150);
    expect(theme.options).toEqual(previousRefrigeratorOptions);
    expect(themeCssValues(theme)['--surface-raised']).toBe(values.quiet);

    const editedOld = { ...refrigeratorTheme.previousValues, action: '#ABCDEF' };
    const old = memoryStorage({ [THEME_KEY]: JSON.stringify({ values: editedOld, preset: 'Refrigerator' }) });
    expect(readTheme(old, null).values).toEqual(editedOld);
    expect(readTheme(old, null).options).toEqual(previousRefrigeratorOptions);
  });

  it('keeps all palette collections on the same compact nine-role semantic model', () => {
    const semanticKeys = Object.keys(themeRoleMetadata).sort();
    expect(semanticKeys).toEqual([
      'action', 'attention', 'outline', 'positive', 'primary', 'quiet', 'secondary', 'selection', 'text',
    ]);
    palettes.forEach(({ values }) => {
      expect(Object.keys(values).sort()).toEqual(semanticKeys);
      expect(Object.keys(values)).toHaveLength(9);
    });
  });

  it('keeps Customizer permanently enabled while restoring Home and other explicit opt-outs', () => {
    expect(defaultNavSettings.home).toBe(true);
    expect(defaultNavSettings.customizer).toBe(true);
    expect(defaultNavSettings.checkIn).toBe(false);

    const local = memoryStorage({
      [NAV_SETTINGS_KEY]: JSON.stringify({ enabled: { feelings: false }, updatedAt: 1 }),
    });
    const session = memoryStorage({
      [NAV_SETTINGS_KEY]: JSON.stringify({
        enabled: { home: false, customizer: false, feelings: true, needs: false, inventory: 'no' },
        updatedAt: 2,
      }),
    });

    expect(readNavSettings(local, session)).toEqual({
      ...defaultNavSettings,
      home: false,
      customizer: true,
      feelings: true,
      needs: false,
    });
  });

  it('backfills Home and Customizer as enabled for older saved navigation settings', () => {
    const storage = memoryStorage({
      [NAV_SETTINGS_KEY]: JSON.stringify({ enabled: { inventory: false, feelings: false }, updatedAt: 5 }),
    });

    expect(readNavSettings(storage, null)).toMatchObject({
      home: true,
      customizer: true,
      inventory: false,
      feelings: false,
    });
  });

  it('derives shared runtime surfaces from semantic roles', () => {
    const light = themeCssValues({ values: { ...defaultTheme, action: '#FFFFFF' }, roundness: 130 });
    const surface = `color-mix(in srgb, ${defaultTheme.quiet} 12%, #FFFFFF 88%)`;
    expect(light).toMatchObject({
      '--primary': defaultTheme.primary,
      '--quiet': defaultTheme.quiet,
      '--text': defaultTheme.text,
      '--secondary': defaultTheme.secondary,
      '--action': '#FFFFFF',
      '--positive': defaultTheme.positive,
      '--attention': defaultTheme.attention,
      '--selection': defaultTheme.selection,
      '--surface-raised': surface,
      '--primary-fg': '#FFFFFF',
      '--text-fg': '#FFFFFF',
      '--btn-bg': '#FFFFFF',
      '--btn-fg': '#000000',
      '--chip-fg': '#000000',
      '--chip-bg': `color-mix(in srgb, ${surface} 86%, ${defaultTheme.selection} 14%)`,
      '--corner-scale': '1.3',
      '--shadow': `color-mix(in srgb, ${defaultTheme.outline} 55%, transparent)`,
    });
    expect(Object.keys(light).some((key) => /^--(?:plum|lavender|ink|inkSoft|rose|mint|gold|sky|peach)$/i.test(key))).toBe(false);

    const dark = themeCssValues({ values: { ...defaultTheme, action: '#000000' }, roundness: -20 });
    expect(dark['--btn-fg']).toBe('#FFFFFF');
    expect(dark['--corner-scale']).toBe('0');

    const lightPrimary = themeCssValues({ values: { ...defaultTheme, primary: '#FFFFFF' }, roundness: 100 });
    expect(lightPrimary['--primary-fg']).toBe('#000000');

    const middle = themeCssValues({ values: { ...defaultTheme, action: '#767676' }, roundness: 100 });
    expect(middle['--btn-fg']).toBe('#000000');
  });

  it('synchronizes the pre-paint session mirrors during backup restore', () => {
    const session = memoryStorage({
      [THEME_KEY]: 'stale-theme',
      [NAV_SETTINGS_KEY]: 'stale-navigation',
    });
    const restoredTheme = JSON.stringify({ values: { primary: '#ABCDEF' }, updatedAt: 40 });
    synchronizeCustomizerMirrors({
      [THEME_KEY]: restoredTheme,
      [NAV_SETTINGS_KEY]: { enabled: { needs: false }, updatedAt: 41 },
    }, session);

    expect(session.getItem(THEME_KEY)).toBe(restoredTheme);
    expect(JSON.parse(session.getItem(NAV_SETTINGS_KEY)!)).toEqual({ enabled: { needs: false }, updatedAt: 41 });

    synchronizeCustomizerMirrors({}, session);
    expect(session.getItem(THEME_KEY)).toBeNull();
    expect(session.getItem(NAV_SETTINGS_KEY)).toBeNull();
  });
});

it('upgrades only the untouched former Default shortcut recipe and keeps personal arches', () => {
  const old = Object.fromEntries(Object.entries(oldPaperOptions).filter(([key]) => key === 'doors' || !key.startsWith('door')));
  const stored = (options: object) => memoryStorage({ [THEME_KEY]: JSON.stringify({
    preset: 'Default', values: defaultTheme, roundness: paperPreset.roundness, updatedAt: 5, options,
  }) });
  expect(readTheme(stored(old), null).options).toEqual(paperOptions);
  expect(readTheme(stored({ ...old, sheen: 9 }), null).options).toMatchObject({ doors: 'paper', doorscreen: 'off', sheen: 9 });
});

it('migrates the untouched molded Default while preserving an edited personal recipe', () => {
  const old = Object.fromEntries(Object.entries(previousMoldedOptions).filter(([key]) => key !== 'surfaces'));
  const stored = (options: object) => memoryStorage({ [THEME_KEY]: JSON.stringify({
    preset: 'Default', values: defaultTheme, roundness: paperPreset.roundness, updatedAt: 9, options,
  }) });
  expect(readTheme(stored(old), null).options).toEqual(paperOptions);
  expect(readTheme(stored({ ...old, doorsheen: 19 }), null).options).toMatchObject({ surfaces: 'panels', doorsheen: 19 });
});

it('migrates only the untouched adaptive Default to compact magnet spacing', () => {
  const { magnetgap: _oldGap, ...old } = previousAdaptiveOptions;
  const load = (options: object, preset = 'Default') => readTheme(memoryStorage({ [THEME_KEY]: JSON.stringify({
    preset, values: defaultTheme, roundness: paperPreset.roundness, updatedAt: 12, options,
  }) }), null).options;
  expect(load(old)).toEqual(paperOptions);
  expect(load({ ...old, sheen: 9 }).magnetgap).toBe(12);
  expect(load(old, 'Personal').magnetgap).toBe(12);
  expect(load({ ...old, magnetgap: 8 }).magnetgap).toBe(8);
});

it('updates intact built-in inventory cases and preserves older personal settings', () => {
  for (const recipe of themePresets) {
    const former = Object.fromEntries(Object.entries(recipe.options).filter(([key]) =>
      !['storage', 'casecolor', 'caselining', 'casefolder', 'casegrain'].includes(key)));
    const load = (preset: string, options: object) => readTheme(memoryStorage({
      [THEME_KEY]: JSON.stringify({ preset, values:recipe.values, roundness:recipe.roundness, options,
        savedPresets:[{ name:'My copy', values:recipe.values, roundness:recipe.roundness, options }] }),
    }), null);
    expect(load(recipe.name, former).options).toEqual(recipe.options);
    const copy = load('My copy', former);
    expect(copy.options).toMatchObject({ ...former, storage:'paper', casecolor:'primary', caselining:'paper' });
    expect(copy.savedPresets[0]?.options).toEqual(copy.options);
    expect(load(recipe.name, { ...former, sheen:11 }).options).toMatchObject({ sheen:11, storage:'paper' });
    expect(load(recipe.name, { ...recipe.options, storage:'tray', casecolor:'#222244', casegrain:18 }).options)
      .toMatchObject({ storage:'tray', casecolor:'#222244', casegrain:18 });
  }
});

it('updates the photographed leather and lining only on the untouched Default bag', () => {
  const old = { ...paperOptions, casecolor: '#573327', caselining: '#D9CAAD' };
  const load = (options: object, preset = 'Default') => readTheme(memoryStorage({ [THEME_KEY]: JSON.stringify({
    preset, values: defaultTheme, roundness: paperPreset.roundness, options,
  }) }), null).options;
  expect(load(old)).toEqual(paperOptions);
  expect(load({ ...old, blur: 0 })).toEqual(paperOptions);
  expect(load(old, 'Personal')).toEqual(old);
  expect(load({ ...old, casecolor:'#72402E' })).toEqual({ ...old, casecolor:'#72402E' });
  expect(load({ ...old, casegrain: 13 })).toEqual({ ...old, casegrain: 13 });
});
