import { normalizeHex } from './colorDrag';

const choices = {
  canvas: ['Page background', { solid: 'Solid canvas', wash: 'Color wash', enamel: 'Dark enamel' }],
  mount: ['Home panel', { board: 'Magnet board', sheet: 'Reading sheet', canvas: 'Open desktop' }],
  doors: ['Doorway style', { paper: 'Paper cutouts', framed: 'Framed illustrations', icons: 'Desktop icons' }],
  layout: ['Page layout', { ruled: 'Ruled worksheets', cards: 'Framed cards' }],
  trail: ['Breadcrumbs', { inline: 'Inline path', panel: 'Framed panel' }],
  steps: ['Check-in outline', { list: 'Numbered list', tiles: 'Tiles' }],
  menu: ['Menu and panel headers', { print: 'Printed index', plain: 'Plain headers', desktop: 'Desktop menu' }],
  switch: ['Board switches', { print: 'Printed switch', enamel: 'Enamel switch', glass: 'Translucent switch' }],
  shape: ['Magnet shape', { strip: 'Thin word strips', tile: 'Full tiles' }],
  artwork: ['Feeling artwork', { stamp: 'Symbol beside word', full: 'Full-face illustration' }],
  bodytype: ['Reading typeface', { reading: 'Site reading type', system: 'Classic system sans', mono: 'Typewriter' }],
  dock: ['Taskbar', { off: 'Off', bottom: 'Bottom of screen', top: 'Top of screen' }],
  focus: ['Keyboard focus', { default: 'Standard outline', dot: 'Dotted outline', solid: 'Solid outline' }],
  type: ['Magnet typeface', { mono: 'Typewriter', body: 'Reading type', system: 'Classic system sans' }],
  navtype: ['Navigation typeface', { mono: 'Typewriter', display: 'Display type', system: 'Classic system sans' }],
  wordcase: ['Magnet lettering', { lower: 'Lowercase', original: 'Original case' }],
  navcase: ['Navigation lettering', { lower: 'Lowercase', upper: 'Uppercase', original: 'Original case' }],
  headings: ['Heading typeface', { print: 'Typewriter', display: 'Display type', system: 'Classic system sans' }],
  titles: ['Heading lettering', { natural: 'Written case', upper: 'Uppercase' }],
} as const;

// Label, minimum, maximum, displayed unit and native range step.
const ranges = {
  sheen: ['Board sheen', -14, 14, '%', 1],
  relief: ['Enamel gloss', 0, 100, '%', 1],
  tint: ['Board tint', 0, 30, '%', .5],
  paperTone: ['Paper tint', 0, 100, '%', 1],
  grain: ['Paper texture', -100, 100, '%', 1],
  bevel: ['Bevel strength', 0, 100, '%', 1],
  edges: ['Border width', 1, 3, 'px', .25],
  depth: ['Shadow depth', 0, 100, '%', 1],
  saturation: ['Art saturation', 0, 100, '%', 1],
  backing: ['Word backing', 0, 100, '%', 1],
  weight: ['Magnet weight', 400, 700, '', 50],
  navweight: ['Navigation weight', 400, 700, '', 50],
  track: ['Navigation letter spacing', 0, 12, '%', .5],
  feelingInk: ['Feeling artwork strength', 0, 100, '%', 1],
  needInk: ['Need artwork strength', 0, 100, '%', 1],
  accent: ['Door icon accent mix', 0, 100, '%', 1],
  blur: ['Overlay backdrop blur', 0, 8, 'px', .5],
} as const;

const paletteSources = {
  primary: 'Primary', quiet: 'Quiet', text: 'Text', secondary: 'Secondary',
  action: 'Action', positive: 'Strategies', attention: 'Attention', selection: 'Selection', outline: 'Outline',
} as const;
const colors = {
  desktop: ['Canvas color', { auto: 'Page background color', ...paletteSources }],
  caption: ['Title bar color', { none: 'No title bars', ...paletteSources }],
  field: ['Field color', { auto: 'Original field color', paper: 'Reading paper', white: 'White', ...paletteSources }],
  board: ['Board color', { paper: 'Reading paper', ...paletteSources }],
  stock: ['Magnet face', { palette: 'Individual role colors', paper: 'Mixed paper stock', ...paletteSources }],
  chrome: ['Browser bar color', { white: 'White', paper: 'Reading paper', ...paletteSources }],
} as const;

export type ChoiceKey = keyof typeof choices;
export type RangeKey = keyof typeof ranges;
export type ColorKey = keyof typeof colors;
export type AppearanceKey = ChoiceKey | RangeKey | ColorKey;
export type SurfaceColor = keyof typeof paletteSources | 'paper' | 'palette' | 'white' | 'auto' | 'none' | `#${string}`;
export type AppearanceOptions = { [K in ChoiceKey]: keyof (typeof choices)[K][1] }
  & Record<RangeKey, number> & Record<ColorKey, SurfaceColor>;
export const choiceKeys = Object.keys(choices) as ChoiceKey[];
export const rangeKeys = Object.keys(ranges) as RangeKey[];
export const colorKeys = Object.keys(colors) as ColorKey[];
export const appearanceKeys: AppearanceKey[] = [...choiceKeys, ...rangeKeys, ...colorKeys];
export { choices as appearanceChoices, ranges as appearanceRanges, colors as appearanceColors };
export function isRange(key: AppearanceKey): key is RangeKey { return key in ranges; }
export function isColor(key: AppearanceKey): key is ColorKey { return key in colors; }

export const controlGroups = {
  Board: ['board', 'sheen', 'relief', 'tint', 'switch'],
  Paper: ['canvas', 'desktop', 'paperTone', 'grain', 'edges', 'depth'],
  Doorways: ['mount', 'doors', 'accent'],
  Magnets: ['shape', 'stock', 'artwork', 'saturation', 'backing', 'feelingInk', 'needInk'],
  Lettering: ['bodytype', 'type', 'wordcase', 'weight', 'navtype', 'navcase', 'navweight', 'track', 'headings', 'titles'],
  Layout: ['layout', 'trail', 'steps', 'menu'],
  Windows: ['caption', 'field', 'bevel', 'focus', 'dock', 'blur', 'chrome'],
} as const satisfies Record<string, readonly AppearanceKey[]>;

export const letteringTargets = {
  Reading: ['bodytype'],
  Words: ['type', 'wordcase', 'weight'],
  Navigation: ['navtype', 'navcase', 'navweight', 'track'],
  Headings: ['headings', 'titles'],
} as const satisfies Record<string, readonly AppearanceKey[]>;

export const classicOptions: AppearanceOptions = {
  desktop: 'auto', caption: 'none', field: 'auto', bevel: 0, focus: 'default', dock: 'off', bodytype: 'reading',
  canvas: 'wash', board: 'paper', sheen: 0, relief: 0, tint: 7, mount: 'sheet', doors: 'framed',
  paperTone: 12, layout: 'cards', trail: 'panel', steps: 'tiles', menu: 'plain', grain: 0, edges: 3, depth: 100, switch: 'glass',
  shape: 'tile', stock: 'palette', artwork: 'full', saturation: 100, backing: 0, type: 'body', navtype: 'display',
  wordcase: 'original', navcase: 'upper', headings: 'display', titles: 'upper', track: 8, weight: 700, navweight: 500, chrome: 'white',
  feelingInk: 90, needInk: 100, accent: 58, blur: 4,
};
export const paperOptions: AppearanceOptions = {
  ...classicOptions, canvas: 'solid', board: 'primary', sheen: 5, relief: 32, tint: 0, mount: 'board', doors: 'paper',
  paperTone: 68, layout: 'ruled', trail: 'inline', steps: 'list', menu: 'print', edges: 1, depth: 0, switch: 'print',
  shape: 'strip', stock: 'paper', artwork: 'stamp', type: 'mono', navtype: 'mono', wordcase: 'lower', navcase: 'lower', headings: 'print',
  titles: 'natural', track: 0, weight: 400, navweight: 400, chrome: 'quiet', feelingInk: 100, needInk: 68, accent: 20, blur: 0,
};
export const refrigeratorOptions: AppearanceOptions = {
  ...classicOptions, canvas: 'enamel', board: 'primary', sheen: -8, relief: 68, tint: 2.5, paperTone: 100, grain: 42,
  edges: 1, depth: 45, switch: 'enamel', saturation: 0, backing: 92, type: 'mono', navtype: 'mono',
  navcase: 'original', navweight: 700, track: 0, chrome: 'primary', feelingInk: 29, accent: 24, blur: 2,
};

export const previousPaperOptions = { ...paperOptions, relief: 0 };
export const previousRefrigeratorOptions = { ...refrigeratorOptions, sheen: -5, relief: 0, grain: 40, backing: 100, feelingInk: 12 };

// Translate the previous selectors into the exact amounts they used. This applies
// to both the active theme and its saved preset collection, once at the read boundary.
const oldStops: Partial<Record<RangeKey, Record<string, number>>> = {
  tint: { off: 0, soft: 2.5, full: 7 }, grain: { plain: 0, grain: 40 },
  edges: { fine: 1, bold: 3 }, depth: { flat: 0, low: 45, raised: 100 },
  backing: { clear: 0, paper: 100 }, weight: { regular: 400, bold: 700 },
  navweight: { regular: 400, medium: 500, bold: 700 }, track: { tight: 0, spaced: 8 },
  paperTone: { quiet: 100, paper: 68, white: 12 }, saturation: { color: 100, mono: 0 },
};

export function readAppearanceOptions(raw: unknown, defaults: AppearanceOptions = classicOptions): AppearanceOptions {
  const result = { ...defaults };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return result;
  const data = raw as Record<string, unknown>;
  for (const key of choiceKeys) {
    const value = data[key];
    if (typeof value === 'string' && Object.hasOwn(choices[key][1], value)) Object.assign(result, { [key]: value });
  }
  for (const key of colorKeys) {
    let value = data[key];
    if (key === 'board' && value === 'enamel') value = 'primary';
    if (key === 'board' && value === 'light') value = 'paper';
    if (key === 'chrome' && value === 'light') value = 'white';
    if (typeof value !== 'string') continue;
    const hex = normalizeHex(value);
    if (hex) result[key] = hex as SurfaceColor;
    else if (Object.hasOwn(colors[key][1], value)) result[key] = value as SurfaceColor;
  }
  for (const key of rangeKeys) {
    let value = data[key];
    if (key === 'paperTone') value ??= data.sheets;
    if (key === 'saturation') value ??= data.color;
    if (key === 'sheen' && value === undefined && typeof data.finish === 'string') {
      const gloss = typeof data.gloss === 'number' && Number.isFinite(data.gloss) ? Math.max(0, data.gloss) : 5;
      if (data.finish === 'flat') value = 0;
      if (data.finish === 'satin') value = gloss;
      if (data.finish === 'brushed') value = -gloss;
    }
    if (typeof value === 'string') value = oldStops[key]?.[value];
    if (typeof value !== 'number' || !Number.isFinite(value)) continue;
    const [, min, max, , step] = ranges[key];
    result[key] = Math.max(min, Math.min(max, Math.round(value / step) * step));
  }
  return result;
}

export function appearanceAttributes(settings: AppearanceOptions): Record<string, string> {
  return {
    ...Object.fromEntries(choiceKeys.map(key => [`data-theme-${key}`, settings[key]])),
    'data-theme-caption': settings.caption === 'none' ? 'off' : 'on',
    'data-theme-field': settings.field === 'auto' ? 'auto' : 'custom',
    'data-theme-enamel': settings.relief ? 'on' : 'off',
    'data-theme-bevel': settings.bevel ? 'on' : 'off',
    'data-theme-stock': settings.stock === 'palette' ? 'palette' : 'paper',
    'data-theme-backing': settings.backing >= 50 ? 'paper' : 'clear',
  };
}

export function sameAppearance(a: AppearanceOptions, b: AppearanceOptions) {
  return appearanceKeys.every(key => a[key] === b[key]);
}
