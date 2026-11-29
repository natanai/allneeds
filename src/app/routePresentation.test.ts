import { describe, expect, it } from 'vitest';

import { fauxFeelings, feelings } from '../data/catalog';
import { routeMaterialSurface, routePresentation, titleFromSegment } from './routePresentation';

describe('route presentation', () => {
  it('keeps the home title concise', () => {
    expect(routePresentation('/')).toEqual({
      label: 'Home',
      documentTitle: 'allneeds.app',
    });
  });

  it('names every primary tool route', () => {
    expect(routePresentation('/observations').documentTitle).toBe('Observations • allneeds.app');
    expect(routePresentation('/feelings/body-cues').label).toBe('Body cues');
    expect(routePresentation('/feed').label).toBe('Shared strategies');
    expect(routePresentation('/alexithymia-support').label).toBe('Alexithymia support');
    expect(routePresentation('/design-lab/need-magnets').label).toBe('Need magnet audit');
  });

  it('distinguishes the journal composer from history', () => {
    expect(routePresentation('/inventory/journal').label).toBe('History');
    expect(routePresentation('/inventory/journal', '?entry=saved-page').label).toBe('Journal entry');
    expect(routePresentation('/inventory/journal', '?compose=new').documentTitle)
      .toBe('New journal entry • allneeds.app');
    expect(routePresentation('/inventory/journal', '?start=new').label).toBe('New journal entry');
  });

  it('uses catalog labels for detail routes and explicit not-found titles', () => {
    const feeling = feelings[0]!;
    const fauxFeeling = fauxFeelings[0]!;
    expect(routePresentation('/needs/autonomy').documentTitle)
      .toBe('Need for autonomy • allneeds.app');
    expect(routePresentation(`/feelings/${feeling.slug}`).label).toBe(`Feeling: ${feeling.title}`);
    expect(routePresentation(`/faux-feelings/${fauxFeeling.slug}`).label)
      .toBe(`Faux feeling: ${fauxFeeling.title}`);
    expect(routePresentation('/needs/not-a-real-need').label).toBe('Need not found');
    expect(routePresentation('/missing/route').label).toBe('Page not found');
  });

  it('shares catalog-aware segment labels with breadcrumbs', () => {
    expect(titleFromSegment('body-cues')).toBe('Body cues');
    expect(titleFromSegment('autonomy')).toBe('Autonomy');
  });
});

it('classifies material composition by activity including normalized routes', () => {
  for (const path of ['/needs', '/needs/autonomy/', '/feelings/hurt', '/faux-feelings']) expect(routeMaterialSurface(path)).toBe('objects');
  for (const path of ['/inventory', '/feed/']) expect(routeMaterialSurface(path)).toBe('cards');
  for (const path of ['/observations', '/inventory/journal', '/feelings/body-cues', '/feelings/emotions-wheel', '/alexithymia-support']) expect(routeMaterialSurface(path)).toBe('reading');
  expect(routeMaterialSurface('/')).toBe('home');
});
