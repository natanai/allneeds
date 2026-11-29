/** One registry for route-template settings, preset serialization and the two editors.
 * Catalog records deliberately share their detail template's material. */
export const pageAppearance = {
  pageHome: { label:'Home', path:'/', doorway:'doorobservation' },
  pageObservations: { label:'Observations', path:'/observations', doorway:'doorobservation' },
  pageCheckIn: { label:'Check-in', path:'/alexithymia-support', doorway:'doorfeeling' },
  pageFeelings: { label:'Feelings', path:'/feelings', doorway:'doorfeeling' },
  pageFeelingDetail: { label:'Feeling details', path:'/feelings/:slug', doorway:'doorfeeling' },
  pageBodyCues: { label:'Body cues', path:'/feelings/body-cues', doorway:'doorfeeling' },
  pageEmotionsWheel: { label:'Emotions wheel', path:'/feelings/emotions-wheel', doorway:'doorfeeling' },
  pageNeeds: { label:'Needs', path:'/needs', doorway:'doorneed' },
  pageNeedDetail: { label:'Need details', path:'/needs/:slug', doorway:'doorneed' },
  pageFauxFeelings: { label:'Faux feelings', path:'/faux-feelings', doorway:'doorfeeling' },
  pageFauxFeelingDetail: { label:'Faux feeling details', path:'/faux-feelings/:slug', doorway:'doorfeeling' },
  pageInventory: { label:'Inventory', path:'/inventory', doorway:'doorneed' },
  pageHistory: { label:'History / Journal', path:'/inventory/journal', doorway:'doorfeeling' },
  pageFeed: { label:'Shared strategies', path:'/feed', doorway:'doorneed' },
  pageDesignLab: { label:'Need magnet audit', path:'/design-lab/need-magnets', doorway:'doorneed' },
  pageNotFound: { label:'Not found', path:'*', doorway:'doorobservation' },
} as const;
export type PageKey = keyof typeof pageAppearance;
export type PageHousingKey = `${PageKey}Housing`;
export const pageKeys = Object.keys(pageAppearance) as PageKey[];
export const pageMaterials = { inherit:'Follow site', paper:'Reading paper', device:'Molded device', board:'Enamel board', canvas:'Open canvas' } as const;
export type PageMaterial = keyof typeof pageMaterials;
export function housingKey(page:PageKey):PageHousingKey { return `${page}Housing`; }
export function pageForHousingKey(key:string):PageKey|undefined { return pageKeys.find(page=>housingKey(page)===key); }
export function pageKeyForPath(pathname:string):PageKey {
  const path='/'+pathname.split('/').filter(Boolean).join('/');
  return pageKeys.find(key=>pageAppearance[key].path===path)
    ?? pageKeys.find(key=>pageAppearance[key].path.endsWith('/:slug') && path.split('/').length===3 && path.startsWith(pageAppearance[key].path.slice(0,-5)))
    ?? 'pageNotFound';
}
export const pageMaterialChoices = Object.fromEntries<readonly [string, typeof pageMaterials]>(pageKeys.map(key=>[key,[pageAppearance[key].label+' material',pageMaterials]])) as Record<PageKey, readonly [string, typeof pageMaterials]>;
export const pageMaterialDefaults = Object.fromEntries(pageKeys.map(key=>[key,'inherit'])) as Record<PageKey, PageMaterial>;
export const pageHousingDefaults = Object.fromEntries(pageKeys.map(key=>[housingKey(key),'doorway'])) as Record<PageHousingKey,'doorway'>;
