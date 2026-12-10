import { normalizeHex } from './colorDrag';

const choices = {
  storage: ['Inventory material', { leather: 'Leather bag', paper: 'Card file', tray: 'Parts tray' }],
  display: ['Instrument display', { recess: 'Matching inset', eink: 'E-ink', lcd: 'LCD', paper: 'Paper' }],
  canvas: ['Page background', { solid: 'Solid canvas', wash: 'Color wash', enamel: 'Dark enamel' }],
  mount: ['Home panel', { panel: 'Raised panel', board: 'Magnet board', sheet: 'Reading sheet', canvas: 'Open desktop' }],
  doorcomposition: ['Shortcut composition', { preserved: 'Spaced columns', modular: 'Compact group' }],
  doors: ['Shortcut silhouette', { rect: 'Rectangle', paper: 'Doorway arch', framed: 'Soft arch', icons: 'Folded corner', capsule: 'Capsule', oval: 'Oval' }],
  doorscreen: ['Recessed artwork', { on: 'Show', off: 'Hide' }],
  doorkey: ['Physical START key', { on: 'Show', off: 'Hide' }],
  doorlabelback: ['Caption backing', { on: 'Show', off: 'Hide' }],
  surfaces: ['Surface arrangement', { panels: 'Original panels', mounted: 'Attached to board', lifted: 'Lifted sheets', adaptive: 'Match the activity' }],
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
  caseopen: ['Flap fold time', 0, 600, 'ms', 10],
  casegrain: ['Surface texture', 0, 100, '%', 1],
  sheen: ['Board sheen', -14, 14, '%', 1],
  relief: ['Enamel gloss', 0, 100, '%', 1],
  tint: ['Board tint', 0, 30, '%', .5],
  paperTone: ['Paper tint', 0, 100, '%', 1],
  grain: ['Paper texture', -100, 100, '%', 1],
  bevel: ['Bevel strength', 0, 100, '%', 1],
  edges: ['Border width', 1, 3, 'px', .25],
  depth: ['Original panel shadow depth', 0, 100, '%', 1],
  saturation: ['Art saturation', 0, 100, '%', 1],
  backing: ['Word backing', 0, 100, '%', 1],
  magnetgap: ['Magnet spacing', 0, 24, 'px', 1],
  weight: ['Magnet weight', 400, 700, '', 50],
  navweight: ['Navigation weight', 400, 700, '', 50],
  track: ['Navigation letter spacing', 0, 12, '%', .5],
  feelingInk: ['Feeling artwork strength', 0, 100, '%', 1],
  needInk: ['Need artwork strength', 0, 100, '%', 1],
  accent: ['Artwork accent', 0, 100, '%', 1],
  blur: ['Overlay backdrop blur', 0, 8, 'px', .5],
  doorwidth: ['Housing width', 40, 180, 'px', 1],
  doorheight: ['Housing height relative to width', 95, 180, '%', 1],
  doorgap: ['Object spacing', 0, 24, 'px', 1],
  doorround: ['Housing corner radius', 0, 35, '%', 1],
  doorrelief: ['Molded relief', 0, 100, '%', 1],
  doorsheen: ['Plastic sheen', 0, 100, '%', 1],
  doorthick: ['Object thickness', 0, 8, 'px', .5],
  doorshadow: ['Material shadow strength', 0, 100, '%', 1],
  doorsoft: ['Material shadow softness', 0, 10, 'px', .5],
  doorscreenwidth: ['Inset width', 40, 82, '%', 1],
  doorscreenheight: ['Inset height', 25, 66, '%', 1],
  doorscreenround: ['Inset corner radius', 0, 20, '%', 1],
  doorscreenrelief: ['Recess depth', 0, 100, '%', 1],
  doorpattern: ['Printed artwork strength', 0, 100, '%', 1],
  dooricon: ['Illustration size', 25, 90, '%', 1],
  dooriconpos: ['Illustration vertical position', 32, 58, '%', 1],
  doorkeywidth: ['START key width', 28, 65, '%', 1],
  doorkeyheight: ['START key height', 9, 22, '%', 1],
  doorkeyround: ['START key roundness', 0, 50, '%', 1],
  doorkeydepth: ['Key protrusion', 0, 4, 'px', .25],
  doorkeyfont: ['START lettering size', 6, 12, '%', .5],
  doorlabelgap: ['Caption spacing', 0, 16, 'px', 1],
  doorlabelsize: ['Caption text size', 10, 18, 'px', 1],
  doorlabelpad: ['Caption padding', 0, 6, 'px', .5],
  doorpress: ['Press travel', 0, 4, 'px', .25],
  doormotion: ['Press duration', 0, 180, 'ms', 10],
} as const;

const paletteSources = {
  primary: 'Primary', quiet: 'Quiet', text: 'Text', secondary: 'Secondary',
  action: 'Action', positive: 'Strategies', attention: 'Attention', selection: 'Selection', outline: 'Outline',
} as const;
const colors = {
  casecolor: ['Case color', { ...paletteSources }],
  casefolder: ['Folder paper', { auto: 'Manila from lining', paper: 'Reading paper', ...paletteSources }],
  caselining: ['Lining color', { paper: 'Reading paper', white: 'White', ...paletteSources }],
  desktop: ['Canvas color', { auto: 'Page background color', ...paletteSources }],
  caption: ['Title bar color', { none: 'No title bars', ...paletteSources }],
  field: ['Field color', { auto: 'Original field color', paper: 'Reading paper', white: 'White', ...paletteSources }],
  board: ['Board color', { paper: 'Reading paper', ...paletteSources }],
  stock: ['Magnet face', { palette: 'Individual role colors', paper: 'Mixed paper stock', ...paletteSources }],
  chrome: ['Browser bar color', { white: 'White', paper: 'Reading paper', ...paletteSources }],
  doorobservation: ['Observations housing', { ...paletteSources }],
  doorfeeling: ['Feelings housing', { ...paletteSources }],
  doorneed: ['Needs housing', { ...paletteSources }],
  doorinsert: ['Display and field color', { paper: 'Reading paper', ...paletteSources }],
  doorbutton: ['Physical key color', { paper: 'Reading paper', ...paletteSources }],
  doormark: ['Illustration ink', { auto: 'Automatic contrast', ...paletteSources }],
  doorbuttonink: ['Physical key ink', { auto: 'Automatic contrast', ...paletteSources }],
  doorlabel: ['Caption backing color', { paper: 'Reading paper', ...paletteSources }],
  doorlabelink: ['Caption ink', { auto: 'Automatic contrast', ...paletteSources }],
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
  Storage: ['storage', 'casecolor', 'caselining', 'casefolder', 'casegrain', 'caseopen'],
  Paper: ['canvas', 'desktop', 'paperTone', 'grain', 'edges', 'depth'],
  Materials: ['display', 'doorgap', 'doorrelief', 'doorsheen', 'doorthick', 'doorshadow', 'doorsoft', 'doorscreenrelief', 'doorinsert', 'doorbutton', 'doorbuttonink', 'doorkeydepth', 'doorpress', 'doormotion'],
  Doorways: ['mount', 'doorcomposition', 'doors', 'doorwidth', 'doorheight', 'doorround', 
    'doorobservation', 'doorfeeling', 'doorneed', 'doorscreen', 'doorscreenwidth', 'doorscreenheight', 'doorscreenround', 
    'doormark', 'doorpattern', 'dooricon', 'dooriconpos', 'doorkey', 'doorkeywidth', 'doorkeyheight', 'doorkeyround', 'doorkeyfont',
    'doorlabelback', 'doorlabel', 'doorlabelink', 'doorlabelgap', 'doorlabelsize', 'doorlabelpad', ],
  Magnets: ['magnetgap', 'shape', 'stock', 'artwork', 'saturation', 'backing', 'feelingInk', 'needInk', 'accent'],
  Lettering: ['bodytype', 'type', 'wordcase', 'weight', 'navtype', 'navcase', 'navweight', 'track', 'headings', 'titles'],
  Layout: ['surfaces', 'layout', 'trail', 'steps', 'menu'],
  Windows: ['caption', 'field', 'bevel', 'focus', 'dock', 'blur', 'chrome'],
} as const satisfies Record<string, readonly AppearanceKey[]>;

export const letteringTargets = {
  Reading: ['bodytype'],
  Words: ['type', 'wordcase', 'weight'],
  Navigation: ['navtype', 'navcase', 'navweight', 'track'],
  Headings: ['headings', 'titles'],
} as const satisfies Record<string, readonly AppearanceKey[]>;

export const shortcutTargets = {
  Housing: ['mount', 'doorcomposition', 'doors', 'doorwidth', 'doorheight', 'doorround', 'doorobservation', 'doorfeeling', 'doorneed'],
  Artwork: ['doorscreen', 'doorscreenwidth', 'doorscreenheight', 'doorscreenround', 'doormark', 'doorpattern', 'dooricon', 'dooriconpos'],
  Key: ['doorkey', 'doorkeywidth', 'doorkeyheight', 'doorkeyround', 'doorkeyfont'],
  Caption: ['doorlabelback', 'doorlabel', 'doorlabelink', 'doorlabelgap', 'doorlabelsize', 'doorlabelpad'],
} as const satisfies Record<string, readonly AppearanceKey[]>;

type ShortcutSettings = Pick<AppearanceOptions, Extract<AppearanceKey, `door${string}`>>;
export const framedShortcutOptions = {
  doorcomposition: 'preserved', doors: 'framed', doorscreen: 'on', doorkey: 'off', doorlabelback: 'off',
  doorwidth: 144, doorheight: 167, doorgap: 12, doorround: 12, doorrelief: 35, doorsheen: 14,
  doorthick: 3, doorshadow: 25, doorsoft: 2, doorscreenwidth: 76, doorscreenheight: 48, doorscreenround: 8, doorscreenrelief: 30,
  doorpattern: 0, dooricon: 53, dooriconpos: 43, doorkeywidth: 42, doorkeyheight: 12, doorkeyround: 6, doorkeydepth: 1,
  doorkeyfont: 8.5, doorlabelgap: 7, doorlabelsize: 14, doorlabelpad: 1, doorpress: 1.5, doormotion: 90,
  doorobservation: 'primary', doorfeeling: 'action', doorneed: 'positive', doorinsert: 'paper',
  doorbutton: 'quiet', doormark: 'auto', doorbuttonink: 'auto', doorlabel: 'paper', doorlabelink: 'auto',
} as const satisfies ShortcutSettings;
export const paperShortcutOptions = {
  ...framedShortcutOptions, doors: 'paper', doorscreen: 'off', doorwidth: 156, doorheight: 157, doorgap: 8,
  doorrelief: 0, doorsheen: 0, doorthick: 1, doorshadow: 15, doorsoft: 0, dooricon: 56, dooriconpos: 53,
  doorobservation: 'selection',
} as const satisfies ShortcutSettings;
export const iconShortcutOptions = {
  ...framedShortcutOptions, doors: 'icons', doorwidth: 40, doorheight: 120, doorround: 0,
  doorrelief: 0, doorsheen: 0, doorthick: 0, doorshadow: 0, doorscreenwidth: 82, doorscreenheight: 56,
  doorscreenround: 0, doorscreenrelief: 0, dooricon: 68, dooriconpos: 56, doorobservation: 'selection',
  doorlabelsize: 14, doorlabelgap: 6,
} as const satisfies ShortcutSettings;
export const moldedShortcutOptions = {
  ...framedShortcutOptions, doorcomposition: 'modular', doors: 'rect', doorkey: 'on', doorlabelback: 'on',
  doorwidth: 144, doorheight: 140, doorgap: 10, doorround: 11, doorrelief: 45, doorsheen: 8,
  doorthick: 2, doorshadow: 42, doorsoft: 2, doorscreenwidth: 75, doorscreenheight: 58, doorscreenround: 2,
  doorscreenrelief: 25, dooricon: 50, dooriconpos: 38, doorkeywidth: 42, doorkeyheight: 12,
  doorkeyround: 6, doorkeydepth: .75, doorkeyfont: 8.5, doorlabelgap: 9, doorlabelsize: 13, doorlabelpad: 2,
  doorpress: 1, doormotion: 90, doorobservation: '#E1DCCF', doorfeeling: '#D6382C', doorneed: '#DBAE40',
  doorinsert: '#DAD8CC', doorbutton: '#E8E4D8', doorlabel: 'quiet',
} as const satisfies ShortcutSettings;

export const cardFileOptions = { storage: 'paper', casefolder: 'auto', casecolor: 'primary', caselining: 'paper', casegrain: 0, caseopen: 160 } as const;
export const previousClassicOptions: AppearanceOptions = {
  ...cardFileOptions,
  ...framedShortcutOptions,
  display: 'recess', desktop: 'auto', caption: 'none', field: 'auto', bevel: 0, focus: 'default', dock: 'off', bodytype: 'reading',
  canvas: 'wash', board: 'paper', sheen: 0, relief: 0, tint: 7, mount: 'sheet',
  surfaces: 'panels', paperTone: 12, layout: 'cards', trail: 'panel', steps: 'tiles', menu: 'plain', grain: 0, edges: 3, depth: 100, switch: 'glass',
  magnetgap: 12, shape: 'tile', stock: 'palette', artwork: 'full', saturation: 100, backing: 0, type: 'body', navtype: 'display',
  wordcase: 'original', navcase: 'upper', headings: 'display', titles: 'upper', track: 8, weight: 700, navweight: 500, chrome: 'white',
  feelingInk: 90, needInk: 100, accent: 58, blur: 4,
};
const classicShortcutOptions = {
  ...framedShortcutOptions, doorinsert: 'quiet', doormark: 'outline',
  doorrelief: 80, doorthick: 6, doorshadow: 65, doorsoft: 0, doorscreenround: 16,
  doorlabelsize: 12, doorgap: 4, doorpattern: 55,
} as const satisfies ShortcutSettings;
export const classicOptions: AppearanceOptions = { ...previousClassicOptions, ...classicShortcutOptions, mount: 'panel' };
export const oldPaperOptions: AppearanceOptions = {
  ...previousClassicOptions, ...paperShortcutOptions, canvas: 'solid', board: 'primary', sheen: 5, relief: 32, tint: 0, mount: 'board',
  paperTone: 68, layout: 'ruled', trail: 'inline', steps: 'list', menu: 'print', edges: 1, depth: 0, switch: 'print',
  shape: 'strip', stock: 'paper', artwork: 'stamp', type: 'mono', navtype: 'mono', wordcase: 'lower', navcase: 'lower', headings: 'print',
  titles: 'natural', track: 0, weight: 400, navweight: 400, chrome: 'quiet', feelingInk: 100, needInk: 68, accent: 20, blur: 0,
};
export const previousMoldedOptions: AppearanceOptions = { ...oldPaperOptions, ...moldedShortcutOptions };
export const previousAdaptiveOptions: AppearanceOptions = { ...previousMoldedOptions, surfaces: 'adaptive', display: 'eink', depth: previousMoldedOptions.doorshadow };
export const paperOptions: AppearanceOptions = { ...previousAdaptiveOptions, magnetgap: 4,
  storage: 'leather', casecolor: '#573327', caselining: '#D9CAAD', casegrain: 65, caseopen: 420 };
export const refrigeratorOptions: AppearanceOptions = {
  ...classicOptions, canvas: 'enamel', board: 'primary', sheen: -8, relief: 68, tint: 2.5, paperTone: 100, grain: 42,
  edges: 1, depth: 45, switch: 'enamel', saturation: 0, backing: 92, type: 'mono', navtype: 'mono',
  navcase: 'original', navweight: 700, track: 0, chrome: 'primary', feelingInk: 29, accent: 24, blur: 2,
};

export const previousPaperOptions = { ...oldPaperOptions, relief: 0 };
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
  if (!Object.hasOwn(data, 'doorpattern')) result.doorpattern = 0;
  // Old style names become independent recipes only at the persistence boundary.
  if (!Object.hasOwn(data, 'doorrelief')) {
    if (data.doors === 'paper') Object.assign(result, paperShortcutOptions);
    else if (data.doors === 'framed') Object.assign(result, framedShortcutOptions);
    else if (data.doors === 'icons') Object.assign(result, iconShortcutOptions);
  }
  // Preserve the saved composition identity. Both historic values now select
  // initial column placement on the same interactive magnetic surface.
  // Exact older recipes keep spaced columns; edited recipes keep compact placement.
  if (!Object.hasOwn(data, 'doorcomposition') && Object.hasOwn(data, 'doorrelief')) {
    const prior = [classicShortcutOptions, framedShortcutOptions, paperShortcutOptions, iconShortcutOptions];
    const isPreserved = prior.some(recipe => Object.entries(recipe).every(([key, value]) =>
      key === 'doorcomposition' || (key === 'doorpattern' && !Object.hasOwn(data, key) && value === 0) || data[key] === value));
    result.doorcomposition = isPreserved ? 'preserved' : 'modular';
  }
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
  // Earlier builds stored housing and screen choices on individual routes. Collapse
  // those records once on read, preferring an explicitly edited shared swatch.
  for (const [key, legacyKeys] of [
    ['doorobservation', ['pageObservationsHousing']],
    ['doorfeeling', ['pageFeelingsHousing', 'pageCheckInHousing']],
    ['doorneed', ['pageNeedsHousing']],
  ] as const) {
    if (Object.hasOwn(data, key) && result[key] !== moldedShortcutOptions[key]) continue;
    for (const legacyKey of legacyKeys) {
      const old = data[legacyKey];
      if (typeof old !== 'string') continue;
      const hex = normalizeHex(old);
      if (hex || Object.hasOwn(paletteSources, old)) { result[key] = (hex ?? old) as SurfaceColor; break; }
    }
  }
  if (!Object.hasOwn(data, 'display') && result.surfaces === 'adaptive') {
    const old = data.pageCheckInDisplay;
    result.display = typeof old === 'string' && Object.hasOwn(choices.display[1], old)
      ? old as AppearanceOptions['display'] : 'eink';
  }
  // Original panels keep their independent historic shadow settings. A
  // physical recipe has just one shadow strength; canonicalize the obsolete
  // panel amount so presets can still be reproduced exactly from visible controls.
  if (result.surfaces !== 'panels') result.depth = result.doorshadow;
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
