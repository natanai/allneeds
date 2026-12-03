/** Route content selects a composition. All material values belong to the site theme. */
export const routeMaterials = {
  pageHome: { composition: 'home', path: '/', tool: null },
  pageObservations: { composition: 'reading', path: '/observations', tool: 'observations' },
  pageCheckIn: { composition: 'reading', path: '/alexithymia-support', tool: 'feelings' },
  pageFeelings: { composition: 'objects', path: '/feelings', tool: 'feelings' },
  pageFeelingDetail: { composition: 'objects', path: '/feelings/:slug', tool: null },
  pageBodyCues: { composition: 'reading', path: '/feelings/body-cues', tool: null },
  pageEmotionsWheel: { composition: 'reading', path: '/feelings/emotions-wheel', tool: null },
  pageNeeds: { composition: 'objects', path: '/needs', tool: 'needs' },
  pageNeedDetail: { composition: 'objects', path: '/needs/:slug', tool: null },
  pageFauxFeelings: { composition: 'objects', path: '/faux-feelings', tool: null },
  pageFauxFeelingDetail: { composition: 'objects', path: '/faux-feelings/:slug', tool: null },
  pageInventory: { composition: 'cards', path: '/inventory', tool: null },
  pageHistory: { composition: 'reading', path: '/inventory/journal', tool: null },
  pageFeed: { composition: 'cards', path: '/feed', tool: null },
  pageDesignLab: { composition: 'reading', path: '/design-lab/need-magnets', tool: null },
  pageNotFound: { composition: 'reading', path: '*', tool: null },
} as const;
export type PageKey = keyof typeof routeMaterials;
const pageKeys = Object.keys(routeMaterials) as PageKey[];

export function pageKeyForPath(pathname: string): PageKey {
  const segments = pathname.split('/').filter(Boolean);
  const path = '/' + segments.join('/');
  const exact = pageKeys.find(key => routeMaterials[key].path === path);
  if (exact) return exact;
  if (segments.length === 2) {
    const template = '/' + segments[0] + '/:slug';
    return pageKeys.find(key => routeMaterials[key].path === template) ?? 'pageNotFound';
  }
  return 'pageNotFound';
}
