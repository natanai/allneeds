import { describe, expect, it } from 'vitest';

import { appearanceAttributes, appearanceKeys, classicOptions, controlGroups, readAppearanceOptions, refrigeratorOptions, paperShortcutOptions, shortcutTargets } from './appearanceOptions';
import { builtInPresetNames, classicTheme, defaultTheme, paperPreset, themeCssValues } from './customizerSettings';
import { resolveThemePresetName, retiredPresets, themePresets } from './themePresets';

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
  it('offers exactly the three built-in presets', () => {
    expect(themePresets.map((preset) => preset.name)).toEqual(builtInPresetNames);
    expect(builtInPresetNames).toEqual([
      'Default',
      'Classic',
      'Win95',
    ]);
  });

  it('keeps Default identical to the production palette', () => {
    const preset = themePresets.find(({ name }) => name === 'Default');
    expect(preset).toMatchObject(paperPreset);
  });

  it('uses compact shared magnet spacing in Default without changing other built-ins', () => {
    expect(themeCssValues(paperPreset)['--magnet-packing-gap']).toBe('4px');
    for (const preset of themePresets.filter(p => p.name !== 'Default')) {
      expect(themeCssValues(preset)['--magnet-packing-gap']).toBe('12px');
    }
    expect(themeCssValues({ ...paperPreset, options: { ...paperPreset.options, magnetgap: 7 } })['--magnet-packing-gap']).toBe('7px');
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
    const preset = retiredPresets.find(({ name }) => name === 'Refrigerator');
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

    expect(new Set(themePresets.map(preset => JSON.stringify(preset.options))).size).toBe(themePresets.length);

    themePresets.forEach((preset) => {
      expect(Object.keys(preset.values).sort()).toEqual(Object.keys(defaultTheme).sort());
      expect(Object.keys(preset.values)).toHaveLength(9);
      expect(preset.roundness).toBeGreaterThanOrEqual(0);
      expect(preset.roundness).toBeLessThanOrEqual(200);
      const css = themeCssValues(preset);
      expect(css['--surface-raised']).toBe(preset.options.paperTone === 100
        ? preset.values.quiet
        : `color-mix(in srgb, ${preset.values.quiet} ${preset.options.paperTone}%, #FFFFFF ${100 - preset.options.paperTone}%)`);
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
    const editable = Object.values(controlGroups).flat();
    expect([...editable].sort()).toEqual([...appearanceKeys].sort());
    expect([...editable].sort()).toEqual(Object.keys(classicOptions).sort());
  });

  it.each(themePresets)('reproduces $name entirely from editable values with no label', preset => {
    const custom = { values: { ...preset.values }, roundness: preset.roundness, options: readAppearanceOptions({ ...preset.options }), preset: '' };
    expect(themeCssValues(custom)).toEqual(themeCssValues(preset));
    expect(appearanceAttributes(custom.options)).toEqual(appearanceAttributes(preset.options));
    expect(resolveThemePresetName(custom)).toBe(preset.name);
    expect(resolveThemePresetName({ ...custom, options: { ...custom.options, sheen: 13 } })).toBe('');
    for (const role of ['selection', 'action', 'positive'] as const) {
      expect(contrast(custom.values[role], themeCssValues(custom)[`--${role}-print`]!)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('recreates former selector values and accepts independent intermediate amounts and colors', () => {
    const original = { board: 'light', chrome: 'light', finish: 'brushed', gloss: 8, tint: 'soft', grain: 'grain', sheets: 'paper',
      color: 'mono', backing: 'paper', depth: 'low', edges: 'fine', weight: 'bold', navweight: 'medium', track: 'spaced' };
    expect(readAppearanceOptions(original)).toMatchObject({ board: 'paper', chrome: 'white', sheen: -8, relief: 0, tint: 2.5,
      grain: 40, paperTone: 68, saturation: 0, backing: 100, depth: 45, edges: 1, weight: 700, navweight: 500, track: 8 });
    const options = readAppearanceOptions({ ...original, board: '#3ab', stock: '#C55267', chrome: 'quiet',
      sheen: -7, relief: 77, grain: -32, tint: 4.5, edges: 1.75, weight: 550, backing: 41 });
    const css = themeCssValues({ ...paperPreset, options });
    expect(options.board).toBe('#33AABB');
    expect(Number(css['--enamel-opacity'])).toBeGreaterThan(0);
    expect(css['--board-background']).toContain('var(--enamel-shade)');
    expect(css['--board-play-background']).toContain('108deg');
    expect(css['--paper-grain']).toContain('repeating-linear-gradient');
    expect(css['--word-weight']).toBe('550');
    expect(css['--board-border-width']).toBe('1.75px');
    expect(css['--magnet-label-surface']).toContain('41%');
    const matte = themeCssValues({ ...paperPreset, options: { ...options, relief: 0 } });
    expect(matte['--enamel-opacity']).toBe('0');
    expect(matte['--enamel-shade']).toBe('transparent');
    expect(matte['--board-background']).not.toContain('--enamel-shade');
  });

  it('keeps board captions readable from the darkest enamel to the strongest reflection', () => {
    const gray = (channel: number): `#${string}` => `#${Math.round(channel).toString(16).padStart(2, '0').repeat(3)}`;
    for (const pigment of [0, 37, 110, 117, 128, 208, 255]) {
      for (const relief of [32, 68, 100]) {
        const options = { ...paperPreset.options, board: gray(pigment), sheen: 0, tint: 0, relief };
        const css = themeCssValues({ ...paperPreset, options });
        const shade = Number(css['--enamel-shade']!.match(/\/ ([\d.]+)\)/)![1]);
        const darkest = Math.round(pigment * (1 - shade));
        const brightest = darkest + (255 - darkest) * .45 * Number(css['--enamel-opacity']);
        for (const surface of [darkest, brightest]) {
          expect(contrast(css['--board-foreground']!, gray(surface))).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('validates imported settings independently', () => {
    expect(readAppearanceOptions({ board: 'missing', sheen: 200, feelingInk: -4, needInk: 'tomato', doors: 'paper' }))
      .toEqual({ ...classicOptions, ...paperShortcutOptions, sheen: 14, feelingInk: 0 });
  });
});

describe('stronger editable preset materials', () => {
  it('uses existing appearance controls for the three distinctive recipes', () => {
    const pixel = retiredPresets.find(preset => preset.name === 'Pixel Art')!;
    const matrix = retiredPresets.find(preset => preset.name === 'Matrix')!;
    const blueprint = retiredPresets.find(preset => preset.name === 'Blueprint')!;
    expect(pixel.options).toMatchObject({ edges: 3, depth: 100, headings: 'print', doors: 'framed' });
    expect(matrix.options).toMatchObject({ canvas: 'solid', type: 'mono', titles: 'upper', relief: 0 });
    expect(blueprint.options).toMatchObject({ grain: -100, headings: 'print', saturation: 0 });
    const drafting = themeCssValues(blueprint);
    expect(drafting['--board-background']).toContain('repeating-linear-gradient');
    expect(drafting['--paper-grain']).toContain('repeating-linear-gradient');
    expect(themeCssValues({ ...blueprint, options: { ...blueprint.options, grain: 0 } })['--board-background'])
      .not.toContain('repeating-linear-gradient');
    for (const preset of [pixel, matrix, blueprint]) {
      expect(contrast(preset.values.quiet, preset.values.text)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(preset.values.quiet, preset.values.secondary)).toBeGreaterThanOrEqual(4.5);
      const css = themeCssValues(preset);
      expect(contrast(css['--stock-color']!, css['--stock-ink']!)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(css['--canvas-color']!, css['--canvas-ink']!)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

it('derives a readable e-ink display from every preset and a low-contrast custom palette', () => {
  const custom = {...paperPreset,values:{...paperPreset.values,quiet:'#777777',text:'#777777'}};
  for(const theme of [...themePresets,custom]){
    const css=themeCssValues(theme);
    expect(contrast(css['--eink-surface']!,css['--eink-foreground']!)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(css['--eink-surface']!,css['--eink-secondary']!)).toBeGreaterThanOrEqual(4.5);
  }
});

it('keeps shortcut geometry, surface, key and pigment independent, with complete editor ownership', () => {
  expect(Object.values(shortcutTargets).flat().slice().sort()).toEqual([...controlGroups.Doorways].sort());
  const options = { ...paperPreset.options, doors: 'paper', doorscreen: 'off', doorkey: 'off',
    doorfeeling: '#234567', doorrelief: 73, doorsheen: 0, doorkeyround: 47 } as const;
  const normalized = readAppearanceOptions(options);
  expect(normalized).toEqual(options);
  const css = themeCssValues({ ...paperPreset, options: normalized });
  expect(css['--shortcut-feelings']).toBe('#234567');
  expect(css['--shortcut-edge']).toBe(`${73 * .06}px`);
  expect(css['--shortcut-sheen']).toBe('0%');
  expect(css['--shortcut-key-radius']).toBe('47%');
  expect(css['--shortcut-icon-size']).toBe(`${options.dooricon}cqw`);
  expect(contrast(css['--shortcut-feelings']!, css['--shortcut-feelings-foreground']!)).toBeGreaterThanOrEqual(4.5);
  expect(appearanceAttributes(normalized)).toMatchObject({ 'data-theme-doors': 'paper', 'data-theme-doorscreen': 'off', 'data-theme-doorkey': 'off' });
});

it('retains saved spaced and compact arrangement keys without preset-name branches', () => {
  for (const preset of themePresets) {
    expect(preset.options.doorcomposition).toBe(preset.name === 'Default' ? 'modular' : 'preserved');
    expect(appearanceAttributes(readAppearanceOptions(preset.options))['data-theme-doorcomposition']).toBe(preset.options.doorcomposition);
    const beforeComposition = Object.fromEntries(Object.entries(preset.options).filter(([key]) => key !== 'doorcomposition'));
    expect(readAppearanceOptions(beforeComposition).doorcomposition).toBe(preset.options.doorcomposition);
  }
});

it('uses one material recipe across housing, sheets, cards, keys and recesses', () => {
  const physical = { ...paperPreset, options: { ...paperPreset.options, doorshadow: 75, doorthick: 4, doorscreenrelief: 60 } };
  const tokens = themeCssValues(physical);
  const flat = themeCssValues({ ...physical, options: { ...physical.options, doorshadow: 0, doorscreenrelief: 0 } });
  for (const key of ['--material-sheet-shadow','--material-card-shadow','--material-word-shadow','--material-key-shadow','--material-recess-shadow']) {
    expect(tokens[key]).not.toBe('none');
    expect(flat[key]).toBe('none');
  }
  expect(tokens['--shortcut-contact']).not.toBe(flat['--shortcut-contact']);
  expect(tokens['--shadow-small']).toBe(tokens['--material-word-shadow']);
  expect(flat['--strip-shadow']).toBe('none');
  expect(flat['--nav-active-depth']).toBe('0px');
  expect(flat['--shadow-tactile-hover']).toBe('none');
  expect(appearanceAttributes(physical.options)['data-theme-surfaces']).toBe('adaptive');
  for (const preset of themePresets.filter(preset => preset.name !== 'Default')) expect(appearanceAttributes(preset.options)['data-theme-surfaces']).toBe('panels');
});

it('retains palette ink independently from a contrasting physical board and resolves status colors', () => {
  const values = { ...defaultTheme, primary: '#000000', quiet: '#EEEEEE', text: '#222222', action: '#222222', positive: '#111111', attention: '#333333' };
  const css = themeCssValues({ ...paperPreset, values });
  expect(css['--palette-text']).toBe('#222222');
  expect(css['--board-foreground']).toBe('#FFFFFF');
  for (const [fill, ink] of [['--action','--material-action-ink'],['--positive','--material-card-ink'],['--attention','--material-attention-ink']]) {
    expect(contrast(css[fill!]!, css[ink!]!)).toBeGreaterThanOrEqual(4.5);
  }
});

it('uses the same editable display pigment on the physical home, fields and history, while retaining original display recipes', () => {
  for (const insert of ['#20252B', '#F0E9D8'] as const) {
    const css = themeCssValues({ ...paperPreset, options: { ...paperPreset.options, doorinsert: insert } });
    expect(css['--eink-surface']).toBe(css['--shortcut-insert']);
    expect(css['--eink-surface']).toBe(insert);
    expect(contrast(insert, css['--eink-foreground']!)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(insert, css['--material-field-ink']!)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(insert, css['--eink-secondary']!)).toBeGreaterThanOrEqual(4.5);
  }
  const classic = themePresets.find(preset => preset.name === 'Classic')!;
  const original = themeCssValues(classic);
  const edited = themeCssValues({ ...classic, options: { ...classic.options, doorinsert: '#20252B' } });
  expect(edited['--eink-surface']).toBe(original['--eink-surface']);
});

it('derives accessible categorical plot ink for all built-in recipes and extreme equal palettes',()=>{
  for(const preset of themePresets)for(const override of [null,'#101010','#EEEEEE','#787878'] as const){
    const values=override?{...preset.values,positive:override,action:override,selection:override,attention:override,primary:override,quiet:override,text:override}:preset.values;
    const css=themeCssValues({...preset,values});
    for(const category of ['positive','selection','action','attention','mixed']){
      expect(contrast(css['--plot-category-'+category]!,css['--plot-category-'+category+'-ink']!),preset.name+' '+category).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(css['--plot-hub']!,css['--plot-hub-ink']!),preset.name).toBeGreaterThanOrEqual(4.5);
  }
});

it('keeps case and lining ink legible for custom dyes, including when the two swatches are identical', () => {
  for (const dye of ['#080808','#595959','#808080','#F6F6F6'] as const) {
    const css = themeCssValues({ ...paperPreset, options:{ ...paperPreset.options, casecolor:dye, caselining:dye, casefolder:dye, casegrain:0 } });
    expect(css['--case-color']).toBe(dye);
    expect(css['--lining']).toBe(dye);
    expect(css['--case-texture']).toBe('0');
    for (const ink of ['--case-ink', '--lining-ink', '--lining-secondary', '--folder-ink']) {
      expect(contrast(css[ink]!, dye)).toBeGreaterThanOrEqual(4.5);
    }
  }
});

it('chooses both lining inks against the rendered material at each texture level', () => {
  for (const preset of themePresets) for (const casegrain of [0, 65, 100]) {
    const css = themeCssValues({ ...preset, options: { ...preset.options, casegrain } });
    const background = css['--lining-stock']!;
    if (!casegrain || preset.options.storage !== 'leather') expect(background).toBe(css['--lining']);
    for (const ink of ['--lining-ink', '--lining-secondary']) {
      expect(contrast(css[ink]!, background), preset.name + ' ' + ink).toBeGreaterThanOrEqual(4.5);
    }
  }
});
