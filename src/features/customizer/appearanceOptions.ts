/** Each value a preset can vary has a matching control. CSS consumes the
 * resolved choices, including when rendering a local Design Lab sample. */
const options = {
  canvas: ['Page background', { solid: 'Solid canvas', wash: 'Color wash', enamel: 'Dark enamel' }],
  board: ['Board color', { enamel: 'Primary color', light: 'Raised surface' }],
  finish: ['Board finish', { satin: 'Satin enamel', flat: 'Matte', brushed: 'Brushed enamel' }],
  tint: ['Board tint', { off: 'None', soft: 'Faint selection color', full: 'Full selection tint' }],
  mount: ['Home panel', { board: 'Magnet board', sheet: 'Reading sheet' }],
  doors: ['Doorways', { paper: 'Paper cutouts', framed: 'Framed illustrations' }],
  sheets: ['Reading surfaces', { paper: 'Warm paper', white: 'Light card', quiet: 'Quiet color' }],
  layout: ['Page layout', { ruled: 'Ruled worksheets', cards: 'Framed cards' }],
  trail: ['Breadcrumbs', { inline: 'Inline path', panel: 'Framed panel' }],
  steps: ['Check-in outline', { list: 'Numbered list', tiles: 'Tiles' }],
  menu: ['Menu and panel headers', { print: 'Printed index', plain: 'Plain headers' }],
  grain: ['Paper texture', { plain: 'Smooth', grain: 'Fine grain' }],
  edges: ['Borders', { fine: 'Fine rules', bold: 'Bold outlines' }],
  depth: ['Shadows', { flat: 'Flat edge', low: 'Shallow', raised: 'Raised' }],
  switch: ['Board switches', { print: 'Printed switch', enamel: 'Enamel switch', glass: 'Translucent switch' }],
  shape: ['Magnet shape', { strip: 'Thin word strips', tile: 'Full tiles' }],
  stock: ['Magnet face', { paper: 'Tinted paper', palette: 'Role colors' }],
  artwork: ['Feeling artwork', { stamp: 'Complete symbol beside word', full: 'Full-face illustration' }],
  color: ['Illustration color', { color: 'Original color', mono: 'Monochrome' }],
  backing: ['Word backing', { clear: 'Print directly on face', paper: 'Paper behind word' }],
  type: ['Magnet typeface', { mono: 'Typewriter', body: 'Reading type' }],
  navtype: ['Navigation typeface', { mono: 'Typewriter', display: 'Display type' }],
  wordcase: ['Magnet lettering', { lower: 'Lowercase', original: 'Original case' }],
  navcase: ['Navigation lettering', { lower: 'Lowercase', upper: 'Uppercase', original: 'Original case' }],
  headings: ['Heading typography', { print: 'Typewritten', display: 'Display type' }],
  titles: ['Heading case', { natural: 'Written case', upper: 'Display capitals' }],
  track: ['Navigation letter spacing', { tight: 'Natural', spaced: 'Wide' }],
  weight: ['Word weight', { regular: 'Regular', bold: 'Bold' }],
  navweight: ['Navigation weight', { regular: 'Regular', medium: 'Medium', bold: 'Bold' }],
  chrome: ['Browser bar color', { quiet: 'Quiet color', primary: 'Primary color', light: 'White' }],
} as const;
const ranges = {
  gloss: ['Enamel sheen', 0, 14, '%'],
  feelingInk: ['Feeling artwork strength', 0, 100, '%'],
  needInk: ['Need artwork strength', 0, 100, '%'],
  accent: ['Door icon accent mix', 0, 100, '%'],
  blur: ['Overlay backdrop blur', 0, 8, 'px'],
} as const;

type ChoiceKey = keyof typeof options;
type RangeKey = keyof typeof ranges;
export type AppearanceKey = ChoiceKey | RangeKey;
export type AppearanceOptions = { [K in ChoiceKey]: keyof (typeof options)[K][1] } & Record<RangeKey, number>;
export const choiceKeys = Object.keys(options) as ChoiceKey[];
export const rangeKeys = Object.keys(ranges) as RangeKey[];
export const controlGroups: readonly [string, readonly AppearanceKey[]][] = [
  ['Boards and doorways', ['canvas', 'board', 'finish', 'gloss', 'tint', 'mount', 'doors', 'accent', 'switch', 'chrome']],
  ['Word magnets', ['shape', 'stock', 'artwork', 'feelingInk', 'needInk', 'color', 'backing', 'type', 'weight', 'wordcase', 'navtype', 'navweight', 'navcase', 'track']],
  ['Pages and controls', ['sheets', 'layout', 'trail', 'steps', 'menu', 'grain', 'edges', 'depth', 'blur', 'headings', 'titles']],
];
export { options as appearanceChoices, ranges as appearanceRanges };
export function isRange(key: AppearanceKey): key is RangeKey { return key in ranges; }

export const classicOptions: AppearanceOptions = {
  canvas: 'wash', board: 'light', finish: 'flat', gloss: 5, tint: 'full', mount: 'sheet', doors: 'framed',
  sheets: 'white', layout: 'cards', trail: 'panel', steps: 'tiles', menu: 'plain', grain: 'plain', edges: 'bold', depth: 'raised', switch: 'glass',
  shape: 'tile', stock: 'palette', artwork: 'full', color: 'color', backing: 'clear', type: 'body', navtype: 'display',
  wordcase: 'original', navcase: 'upper', headings: 'display', titles: 'upper', track: 'spaced', weight: 'bold', navweight: 'medium', chrome: 'light',
  feelingInk: 90, needInk: 100, accent: 58, blur: 4,
};
export const paperOptions: AppearanceOptions = {
  ...classicOptions, canvas: 'solid', board: 'enamel', finish: 'satin', tint: 'off', mount: 'board', doors: 'paper',
  sheets: 'paper', layout: 'ruled', trail: 'inline', steps: 'list', menu: 'print', edges: 'fine', depth: 'flat', switch: 'print',
  shape: 'strip', stock: 'paper', artwork: 'stamp', type: 'mono', navtype: 'mono', wordcase: 'lower', navcase: 'lower', headings: 'print',
  titles: 'natural', track: 'tight', weight: 'regular', navweight: 'regular', chrome: 'quiet', feelingInk: 100, needInk: 68, accent: 20, blur: 0,
};
export const refrigeratorOptions: AppearanceOptions = {
  ...classicOptions, canvas: 'enamel', board: 'enamel', finish: 'brushed', tint: 'soft', sheets: 'quiet', grain: 'grain',
  edges: 'fine', depth: 'low', switch: 'enamel', color: 'mono', backing: 'paper', type: 'mono', navtype: 'mono',
  navcase: 'original', navweight: 'bold', track: 'tight', chrome: 'primary', feelingInk: 12, accent: 24, blur: 2,
};

export function readAppearanceOptions(raw: unknown, defaults: AppearanceOptions = classicOptions): AppearanceOptions {
  const result = { ...defaults };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return result;
  const record = raw as Record<string, unknown>;
  for (const key of choiceKeys) {
    const value = record[key];
    if (typeof value === 'string' && Object.hasOwn(options[key][1], value)) Object.assign(result, { [key]: value });
  }
  for (const key of rangeKeys) {
    const value = record[key];
    if (typeof value === 'number' && Number.isFinite(value)) {
      const [, min, max] = ranges[key];
      result[key] = Math.max(min, Math.min(max, Math.round(value)));
    }
  }
  return result;
}

export function appearanceAttributes(settings: AppearanceOptions): Record<string, string> {
  return Object.fromEntries(choiceKeys.map(key => [`data-theme-${key}`, settings[key]]));
}

export function sameAppearance(a: AppearanceOptions, b: AppearanceOptions) {
  return choiceKeys.every(key => a[key] === b[key]) && rangeKeys.every(key => a[key] === b[key]);
}
