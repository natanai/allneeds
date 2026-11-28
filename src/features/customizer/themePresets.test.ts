import { describe, expect, it } from 'vitest';

import { appearanceAttributes, choiceKeys, classicOptions, controlGroups, rangeKeys, readAppearanceOptions, refrigeratorOptions } from './appearanceOptions';
import { builtInPresetNames, classicTheme, defaultTheme, paperPreset, themeCssValues } from './customizerSettings';
import { resolveThemePresetName, themePresets } from './themePresets';

function luminance(hex: string) {
  const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((channel) => channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

function contrast(left: string, right: string) {
  const [light, dark] = [luminance(left), luminance(right)].sort((a, b) => b - a);
  return (light! + 0.05) / (dark! + 0.05);
}

describe('customizer theme presets', () => {
  it('offers the new default and every previous preset', () => {
    expect(themePresets.map((preset) => preset.name)).toEqual(builtInPresetNames);
    expect(builtInPresetNames).toEqual([
      'Default',
      'Classic',
      'Refrigerator',
      'Pixel Art',
      'Matrix',
      'Blueprint',
    ]);
  });

  it('keeps Default identical to the production palette', () => {
    const preset = themePresets.find(({ name }) => name === 'Default');
    expect(preset).toMatchObject(paperPreset);
  });

  it('recognizes untouched default values while leaving older custom themes unnamed', () => {
    expect(resolveThemePresetName({ ...paperPreset, preset: '' })).toBe('Default');
    expect(resolveThemePresetName({ values: classicTheme, roundness: 100, preset: '' })).toBe('Classic');
    expect(resolveThemePresetName({
      values: { ...defaultTheme, action: '#FFFFFF' },
      roundness: 100,
      preset: 'Old palette',
    })).toBe('');
  });

  it('pairs black enamel with square paper labels and readable printed text', () => {
    const preset = themePresets.find(({ name }) => name === 'Refrigerator');
    const paperWhite = '#F3F0E7';
    expect(preset).toMatchObject({
      roundness: 0,
      options: refrigeratorOptions,
      values: {
        primary: '#20211F',
        quiet: paperWhite,
        action: paperWhite,
        positive: paperWhite,
        attention: paperWhite,
        selection: paperWhite,
        outline: '#171715',
      },
    });
    expect(new Set([
      preset?.values.quiet,
      preset?.values.action,
      preset?.values.positive,
      preset?.values.attention,
      preset?.values.selection,
    ])).toEqual(new Set([paperWhite]));
    expect(contrast(paperWhite, preset!.values.text)).toBeGreaterThanOrEqual(12);
    expect(contrast(paperWhite, preset!.values.secondary)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(preset!.values.primary, themeCssValues(preset!)['--primary-fg']!)).toBeGreaterThanOrEqual(4.5);
  });

  it('gives every preset a distinct complete runtime theme without expanding the editable role set', () => {
    expect(new Set(themePresets.map((preset) => JSON.stringify([preset.roundness, preset.values]))).size)
      .toBe(themePresets.length);

    themePresets.forEach((preset) => {
      expect(Object.keys(preset.values).sort()).toEqual(Object.keys(defaultTheme).sort());
      expect(Object.keys(preset.values)).toHaveLength(9);
      expect(preset.roundness).toBeGreaterThanOrEqual(0);
      expect(preset.roundness).toBeLessThanOrEqual(200);
      const css = themeCssValues(preset);
      expect(css['--surface-raised']).toBe(preset.options.sheets === 'quiet'
        ? preset.values.quiet
        : `color-mix(in srgb, ${preset.values.quiet} ${preset.options.sheets === 'paper' ? 68 : 12}%, #FFFFFF ${preset.options.sheets === 'paper' ? 32 : 88}%)`);
      expect(css['--btn-bg']).toBe(preset.values.action);
      expect(css['--corner-scale']).toBe(String(preset.roundness / 100));
      expect(css['--btn-fg']).toMatch(/^#[0-9A-F]{6}$/);
      expect(contrast(preset.values.primary, css['--primary-fg']!)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(css['--btn-bg']!, css['--btn-fg']!)).toBeGreaterThanOrEqual(4.5);
    });
  });
});

describe('presets as editable settings', () => {
  it('exposes every choice and numeric setting once', () => {
    const editable = controlGroups.flatMap(([, keys]) => keys);
    expect([...editable].sort()).toEqual([...choiceKeys, ...rangeKeys].sort());
    expect([...editable].sort()).toEqual(Object.keys(classicOptions).sort());
  });

  it.each(themePresets)('reproduces $name entirely from editable values with no label', preset => {
    const custom = { values: { ...preset.values }, roundness: preset.roundness, options: readAppearanceOptions({ ...preset.options }), preset: '' };
    expect(themeCssValues(custom)).toEqual(themeCssValues(preset));
    expect(appearanceAttributes(custom.options)).toEqual(appearanceAttributes(preset.options));
    expect(resolveThemePresetName(custom)).toBe(preset.name);
    expect(resolveThemePresetName({ ...custom, options: { ...custom.options, gloss: 13 } })).toBe('');
    for (const role of ['selection', 'action', 'positive'] as const) {
      expect(contrast(custom.values[role], themeCssValues(custom)[`--${role}-print`]!)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('validates imported settings independently', () => {
    expect(readAppearanceOptions({ board: 'missing', gloss: 200, feelingInk: -4, needInk: 'tomato', doors: 'paper' }))
      .toEqual({ ...classicOptions, gloss: 14, feelingInk: 0, doors: 'paper' });
  });
});
