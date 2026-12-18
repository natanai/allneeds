import { assetPath, feelings, needs } from '../data/catalog';
import { warmAppResources } from './appResources';

const coreImages = [
  'icons/feature-observation-eye.svg',
  'icons/feature-feelings.svg',
  'icons/feature-needs.svg',
  'icons/alexithymia-8bit.svg',
  ...feelings.map((feeling) => `icons/feelings/${feeling.slug}.svg`),
  ...needs.map((need) => `icons/needs/${need.slug}.svg`),
];

function preloadImage(path: string) {
  return new Promise<void>((resolve) => {
    const image = new Image();
    // CSS masks use anonymous CORS. A plain image request warms a different
    // cache entry and makes the Needs board fetch every icon again.
    if (path.startsWith('icons/needs/')) image.crossOrigin = 'anonymous';
    image.decoding = 'async';
    image.addEventListener('load', () => resolve(), { once: true });
    image.addEventListener('error', () => resolve(), { once: true });
    image.src = assetPath(path);
  });
}

export async function preloadAppAssets() {
  await Promise.all([
    warmAppResources(),
    ...coreImages.map(preloadImage),
  ]);
}
