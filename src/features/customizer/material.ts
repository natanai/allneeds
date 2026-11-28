import type { AppearanceOptions } from './appearanceOptions';

/** Rasterized as one small, seamless tile. Both the light and the grain are fixed
 * to the painted panel, including while a magnet or the pointer moves over it. */
function enamelTile(strength: number) {
  const tile = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
    <filter id="grain" filterUnits="userSpaceOnUse" x="0" y="0" width="96" height="96" color-interpolation-filters="sRGB">
      <feTurbulence baseFrequency=".30 .27" numOctaves="2" seed="12" stitchTiles="stitch"/>
      <feColorMatrix type="luminanceToAlpha"/>
      <feDiffuseLighting surfaceScale="1.75" diffuseConstant="1" lighting-color="white"><feDistantLight azimuth="225" elevation="42"/></feDiffuseLighting>
      <feComponentTransfer><feFuncR type="linear" slope="2.45" intercept="-1.14"/><feFuncG type="linear" slope="2.45" intercept="-1.14"/><feFuncB type="linear" slope="2.45" intercept="-1.14"/></feComponentTransfer>
    </filter>
    <rect width="96" height="96" opacity="${strength * .00165}" filter="url(#grain)"/>
  </svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(tile)}") 0 0 / 74px 74px repeat`;
}

export function boardLayers({ sheen, relief, tint }: AppearanceOptions) {
  const layers: string[] = [];
  if (tint) {
    const ink = 'color-mix(in srgb, var(--selection) calc(var(--board-tint) * 100%), transparent)';
    layers.push(`linear-gradient(${ink}, ${ink})`);
  }
  if (relief > 0) {
    const light = `color-mix(in srgb, white ${relief * .16}%, transparent)`;
    const dark = `color-mix(in srgb, black ${relief * .20}%, transparent)`;
    layers.push(`linear-gradient(to right, ${light}, transparent 2px, transparent calc(100% - 2px), ${dark})`,
      `linear-gradient(to bottom, ${light}, transparent 2px, transparent calc(100% - 3px), ${dark})`, enamelTile(relief));
  }
  if (sheen) {
    const light = `color-mix(in srgb, var(--board-foreground) ${Math.abs(sheen)}%, transparent)`;
    layers.push(sheen > 0 ? `linear-gradient(to bottom, ${light}, transparent 4.5rem)`
      : `linear-gradient(108deg, transparent, ${light} 42%, transparent 76%)`);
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
