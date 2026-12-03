import { describe, expect, it } from 'vitest';
import { appearanceAttributes, appearanceChoices, appearanceColors, appearanceKeys, appearanceRanges, controlGroups, isColor, isRange, readAppearanceOptions } from './appearanceOptions';
import { themeCssValues, surfaceColor } from './customizerSettings';
import { themePresets } from './themePresets';

describe('the editable site theme', () => {
  it('assigns every setting to exactly one editor section in every recipe', () => {
    expect(Object.values(controlGroups).flat().sort()).toEqual([...appearanceKeys].sort());
    for (const preset of themePresets) expect(Object.keys(preset.options).sort()).toEqual([...appearanceKeys].sort());
  });

  it('persists a change to every individual setting and passes it to the site or browser', () => {
    for (const key of appearanceKeys) {
      const alternatives = isColor(key) ? ['#631D88', ...Object.keys(appearanceColors[key][1])]
        : isRange(key) ? appearanceRanges[key].slice(1, 3) : Object.keys(appearanceChoices[key][1]);
      const visible = themePresets.some(theme => alternatives.some(value => {
        if (value === theme.options[key]) return false;
        const options = readAppearanceOptions({ ...theme.options, [key]: value });
        if (options[key] !== value) return false;
        const css = themeCssValues({ ...theme, options });
        const before = themeCssValues(theme);
        return (key === 'chrome' && surfaceColor(key, options, theme.values) !== surfaceColor(key, theme.options, theme.values))
          || Object.keys(css).some(property => css[property] !== before[property])
          || Object.entries(appearanceAttributes(options)).some(([attr, v]) => appearanceAttributes(theme.options)[attr] !== v);
      }));
      expect(visible, key).toBe(true);
    }
  });

  it('consolidates legacy housing settings without replacing an independently chosen shared color', () => {
    const options = themePresets[0]!.options;
    expect(readAppearanceOptions({ ...options, pageFeelingsHousing: '#402060', pageCheckInHousing: '#553377' }).doorfeeling).toBe('#402060');
    expect(readAppearanceOptions({ ...options, doorfeeling: '#188040', pageCheckInHousing: '#553377' }).doorfeeling).toBe('#188040');
    expect(Object.keys(readAppearanceOptions({ pageNeedsTuning: 21 })).some(key => key.startsWith('page'))).toBe(false);
  });
});
