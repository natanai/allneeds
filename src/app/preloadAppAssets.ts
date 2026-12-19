import { assetPath, feelings, needs } from '../data/catalog';
import { warmAppResources } from './appResources';

const coreImages = [
  'icons/feature-observation-eye.svg',
  'icons/feature-feelings.svg',
  'icons/feature-needs.svg',
  'icons/alexithymia-8bit.svg',
];

const catalogIcons = [
  ...feelings.map((feeling) => `icons/feelings/${feeling.slug}.svg`),
  ...needs.map((need) => `icons/needs/${need.slug}.svg`),
  // These two magnets also print a second icon beside the standard one.
  'icons/needs/clarity-compass.svg',
  'icons/needs/understanding-perspective.svg',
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

export async function preloadAppAssets(firstController: Promise<void>) {
  // Start discovery immediately, but never block local tools on the optional feed.
  void warmAppResources();
  await Promise.all([
    ...coreImages.map(preloadImage),
    // The first controller takes over after it caches the catalog. Images
    // loaded before that change would be requested again on first navigation.
    firstController.then(() => Promise.all(catalogIcons.map(preloadImage))),
  ]);
}
