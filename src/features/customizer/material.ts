import type { AppearanceOptions } from './appearanceOptions';

export function boardLayers({ sheen, relief, tint, grain }: AppearanceOptions) {
  const layers: string[] = [];
  if (tint) {
    const ink = 'color-mix(in srgb, var(--selection) calc(var(--board-tint) * 100%), transparent)';
    layers.push(`linear-gradient(${ink}, ${ink})`);
  }
  if (relief > 0) {
    const light = `color-mix(in srgb, white ${relief * .16}%, transparent)`;
    const dark = `color-mix(in srgb, black ${relief * .20}%, transparent)`;
    layers.push(`linear-gradient(to right, ${light}, transparent 2px, transparent calc(100% - 2px), ${dark})`,
      `linear-gradient(to bottom, ${light}, transparent 2px, transparent calc(100% - 3px), ${dark})`,
      'linear-gradient(var(--enamel-shade), var(--enamel-shade))');
  }
  if (sheen) {
    const light = `color-mix(in srgb, var(--board-foreground) ${Math.abs(sheen)}%, transparent)`;
    layers.push(sheen > 0 ? `linear-gradient(to bottom, ${light}, transparent 4.5rem)`
      : `linear-gradient(108deg, transparent, ${light} 42%, transparent 76%)`);
  }
  // The negative texture range is drafting grid paper, including magnet boards.
  // Use the board's contrasting ink so the same setting works on light and dark colors.
  if (grain < 0) {
    const line = `color-mix(in srgb, var(--board-foreground) ${-grain * .13}%, transparent)`;
    layers.push(`repeating-linear-gradient(0deg, transparent 0 15px, ${line} 15px 16px)`,
      `repeating-linear-gradient(90deg, transparent 0 15px, ${line} 15px 16px)`);
  }
  return layers.length ? layers.join(', ') + ', ' : '';
}

export function bevelProperties(strength: number): Record<string, string> {
  const edge = (ink: string) => `color-mix(in srgb, ${ink} ${strength}%, transparent)`;
  const light = edge('white');
  const face = edge('color-mix(in srgb, var(--quiet) 55%, white)');
  const shadow = edge('color-mix(in srgb, var(--quiet) 66.67%, var(--outline))');
  const dark = edge('var(--outline)');
  const rim = (upper: string, lower: string, innerUpper: string, innerLower: string) =>
    `inset 1px 1px ${upper}, inset -1px -1px ${lower}, inset 2px 2px ${innerUpper}, inset -2px -2px ${innerLower}`;
  return {
    '--bevel-raised': strength ? rim(light, dark, face, shadow) : 'none',
    '--bevel-inset': strength ? rim(shadow, light, dark, face) : 'none',
  };
}

type Stops = readonly [number, number, number];
/** Interpolate through the original flat, shallow and raised shadow profiles. */
export function shadowProperties(depth: number): Record<string, string> {
  const shallow = depth <= 45;
  const fraction = shallow ? depth / 45 : (depth - 45) / 55;
  const sample = (stops: Stops) => {
    const start = shallow ? stops[0] : stops[1];
    const end = shallow ? stops[1] : stops[2];
    return Math.round((start + (end - start) * fraction) * 100) / 100;
  };
  const shadow = (y: Stops, blur: Stops, alpha: Stops) =>
    `0 ${sample(y)}px ${sample(blur)}px color-mix(in srgb, var(--outline) ${sample(alpha)}%, transparent)`;
  const small = shadow([1,2,5], [0,3,0], [18,20,18]);
  const medium = shadow([1,3,8], [0,5,0], [26,28,20]);
  return {
    '--nav-shadow-depth': `${sample([1,2,12])}px`,
    '--nav-active-depth': `${sample([1,2,9])}px`,
    '--nav-active-hover-depth': `${sample([1,3,10])}px`,
    '--nav-active-held-depth': `${sample([2,4,12])}px`,
    '--shadow-small': small, '--shadow-medium': medium,
    '--shadow-tactile': shadow([1,2,10], [0,2,0], [26,48,24]),
    '--shadow-tactile-hover': shadow([2,4,13], [0,6,0], [34,45,28]),
    '--overlay-shadow': depth ? shadow([0,2,12], [0,7,26], [0,24,25]) : 'none',
    '--sheet-shadow': depth ? shadow([0,5,26], [0,20,0], [0,38,55]) : 'none',
    '--strip-shadow': depth ? `drop-shadow(${shadow([0,1,2], [0,1,0], [0,55,55])})` : 'none',
    '--resting-board-edge': depth ? `inset ${shadow([0,1,12], [0,0,0], [0,55,14])}` : 'none',
    '--magnet-text-shadow': depth > 45 ? `0 1px 0 color-mix(in srgb, var(--surface-raised) ${sample([0,0,80])}%, transparent)` : 'none',
  };
}

/** Independent optical and geometry properties used by the shortcut face and its live sample.
 * Pigment/contrast are resolved at the same theme boundary as the enamel and e-ink. */
export function shortcutMaterialProperties(s: AppearanceOptions): Record<string, string> {
  return {
    '--shortcut-width': `${s.doorwidth}px`, '--shortcut-aspect': `100 / ${s.doorheight}`,
    '--shortcut-gap': `${s.doorgap}px`, '--shortcut-radius': `${s.doorround}%`,
    '--material-housing-radius': `${s.doorwidth * s.doorround / 100}px`,
    '--material-display-radius': `${s.doorwidth * s.doorscreenwidth * s.doorscreenround / 10000}px`,
    '--shortcut-edge': `${s.doorrelief * .06}px`, '--shortcut-edge-light': `${s.doorrelief * .44}%`,
    '--shortcut-edge-dark': `${s.doorrelief * .48}%`, '--shortcut-sheen': `${s.doorsheen * .25}%`,
    '--shortcut-thickness': `${s.doorthick}px`, '--shortcut-contact': `${s.doorshadow * .65}%`,
    '--shortcut-softness': `${s.doorsoft}px`,
    // Share optical formulas at the material boundary. A miniature face,
    // molded sheet and frame rail differ in geometry, not plastic optics.
    '--material-molded-gloss': 'linear-gradient(165deg, color-mix(in srgb, white var(--shortcut-sheen), transparent), transparent 24% 100%)',
    '--material-molded-relief': 'inset 0 var(--shortcut-edge) var(--shortcut-edge) calc(var(--shortcut-edge) * -0.4) color-mix(in srgb, white var(--shortcut-edge-light), transparent), inset 0 calc(var(--shortcut-edge) * -1) var(--shortcut-edge) calc(var(--shortcut-edge) * -0.4) color-mix(in srgb, black var(--shortcut-edge-dark), transparent)',
    '--material-housing-shadow': 'var(--material-molded-relief), 0 var(--shortcut-thickness) var(--shortcut-softness) color-mix(in srgb, black var(--shortcut-contact), transparent)',
    '--shortcut-inset-width': `${s.doorscreenwidth}%`, '--shortcut-inset-height': `${s.doorscreenheight}%`,
    '--shortcut-inset-radius': `${s.doorscreenround}%`,
    '--shortcut-inset-edge': `${s.doorscreenrelief * .08}px`, '--shortcut-inset-shade': `${s.doorscreenrelief * .55}%`,
    '--shortcut-print-strength': `${s.doorpattern}%`,
    '--shortcut-icon-size': `${s.dooricon}cqw`, '--shortcut-icon-position': `${s.dooriconpos}%`,
    '--shortcut-key-width': `${s.doorkeywidth}%`, '--shortcut-key-height': `${s.doorkeyheight}%`,
    '--shortcut-key-radius': `${s.doorkeyround}%`,
    '--shortcut-key-font': `${Math.min(s.doorkeyfont, s.doorkeywidth * .22)}cqw`,
    '--shortcut-label-gap': `${s.doorlabelgap}px`, '--shortcut-label-size': `${s.doorlabelsize}px`,
    '--shortcut-label-padding': `${s.doorlabelpad}px`,
    '--shortcut-travel': `${s.doorpress}px`, '--shortcut-motion': `${s.doormotion}ms`,
  };
}

/** Interpret the same editable material properties at each object's scale.
 * Persisted door-prefixed keys are retained for profile compatibility. */
export function sharedMaterialProperties(s: AppearanceOptions, roundness: number): Record<string, string> {
  const scale = Math.max(0, Math.min(2, roundness / 100));
  const shadow = s.doorshadow / 100;
  const contact = (thickness: number, alpha: number) => shadow
    ? `0 ${thickness * s.doorthick}px ${thickness * s.doorsoft}px rgb(0 0 0 / ${shadow * alpha})` : 'none';
  return {
    '--material-sheet-radius': `${scale * 6}px`,
    '--material-card-radius': `${scale * 12}px`,
    '--material-key-radius': `${scale * 14}px`,
    '--material-sheet-edge': `${s.edges * .55}px`,
    '--material-sheet-shadow': contact(.65, .5),
    '--material-card-shadow': contact(1, .55),
    '--material-instrument-shadow': `var(--material-molded-relief), ${shadow ? contact(1, .55) : '0 0 0 transparent'}`,
    '--material-word-shadow': contact(.55, .55),
    '--material-key-shadow': shadow ? `0 ${s.doorkeydepth}px ${s.doorsoft * .4}px rgb(0 0 0 / ${shadow * .6})` : 'none',
    '--material-recess-shadow': s.doorscreenrelief ? `inset 0 ${s.doorscreenrelief * .06}px ${s.doorscreenrelief * .08}px rgb(0 0 0 / ${s.doorscreenrelief * .006})` : 'none',
    '--material-frame-shadow': [shadow ? contact(1,.55) : '', s.doorscreenrelief ? `inset 0 ${s.doorscreenrelief * .06}px ${s.doorscreenrelief * .08}px rgb(0 0 0 / ${s.doorscreenrelief * .006})` : ''].filter(Boolean).join(', ') || 'none',
    '--material-object-gap': `${Math.max(4, s.doorgap)}px`,
    '--material-stack-offset': `${Math.max(2, s.doorthick * 6)}px`,
    '--material-stack-angle': `${s.doorrelief * .025}deg`,
  };
}
