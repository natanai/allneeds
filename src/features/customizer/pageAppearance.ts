/** One registry for route-template settings, preset serialization and the two editors.
 * Catalog records deliberately share their detail template's material. */
export const pageAppearance = {
  pageHome: { composition:'home', label:'Home', path:'/', doorway:'doorobservation' },
  pageObservations: { composition:'reading', label:'Observations', path:'/observations', doorway:'doorobservation' },
  pageCheckIn: { composition:'reading', label:'Check-in', path:'/alexithymia-support', doorway:'doorfeeling' },
  pageFeelings: { composition:'objects', label:'Feelings', path:'/feelings', doorway:'doorfeeling' },
  pageFeelingDetail: { composition:'objects', label:'Feeling details', path:'/feelings/:slug', doorway:'doorfeeling' },
  pageBodyCues: { composition:'reading', label:'Body cues', path:'/feelings/body-cues', doorway:'doorfeeling' },
  pageEmotionsWheel: { composition:'reading', label:'Emotions wheel', path:'/feelings/emotions-wheel', doorway:'doorfeeling' },
  pageNeeds: { composition:'objects', label:'Needs', path:'/needs', doorway:'doorneed' },
  pageNeedDetail: { composition:'objects', label:'Need details', path:'/needs/:slug', doorway:'doorneed' },
  pageFauxFeelings: { composition:'objects', label:'Faux feelings', path:'/faux-feelings', doorway:'doorfeeling' },
  pageFauxFeelingDetail: { composition:'objects', label:'Faux feeling details', path:'/faux-feelings/:slug', doorway:'doorfeeling' },
  pageInventory: { composition:'cards', label:'Inventory', path:'/inventory', doorway:'doorneed' },
  pageHistory: { composition:'reading', label:'History / Journal', path:'/inventory/journal', doorway:'doorfeeling' },
  pageFeed: { composition:'cards', label:'Shared strategies', path:'/feed', doorway:'doorneed' },
  pageDesignLab: { composition:'reading', label:'Need magnet audit', path:'/design-lab/need-magnets', doorway:'doorneed' },
  pageNotFound: { composition:'reading', label:'Not found', path:'*', doorway:'doorobservation' },
} as const;
export type PageKey = keyof typeof pageAppearance;
export const sharedToolHousing = { pageObservations:'doorobservation', pageFeelings:'doorfeeling', pageNeeds:'doorneed', pageCheckIn:'doorfeeling' } as const;
export type SharedToolPage = keyof typeof sharedToolHousing;
export type ToolHousingKey = typeof sharedToolHousing[SharedToolPage];
export type PageHousingKey = `${Exclude<PageKey,SharedToolPage>}Housing`;
export type PageDisplayKey = `${PageKey}Display`;
export const pageKeys = Object.keys(pageAppearance) as PageKey[];
export const pageMaterials = { inherit:'Follow site', paper:'Reading paper', device:'Molded device', board:'Enamel board', canvas:'Open canvas' } as const;
export type PageMaterial = keyof typeof pageMaterials;
export function isSharedToolPage(page:PageKey):page is SharedToolPage { return Object.hasOwn(sharedToolHousing,page); }
export function housingKey(page:PageKey):PageHousingKey|ToolHousingKey { return isSharedToolPage(page)?sharedToolHousing[page]:`${page}Housing`; }
export const independentHousingPages=pageKeys.filter((page):page is Exclude<PageKey,SharedToolPage>=>!isSharedToolPage(page));
export function pageForHousingKey(key:string):PageKey|undefined { return independentHousingPages.find(page=>`${page}Housing`===key); }
export function pageKeyForPath(pathname:string):PageKey {
  const path='/'+pathname.split('/').filter(Boolean).join('/');
  return pageKeys.find(key=>pageAppearance[key].path===path)
    ?? pageKeys.find(key=>pageAppearance[key].path.endsWith('/:slug') && path.split('/').length===3 && path.startsWith(pageAppearance[key].path.slice(0,-5)))
    ?? 'pageNotFound';
}
export const pageMaterialChoices = Object.fromEntries<readonly [string, typeof pageMaterials]>(pageKeys.map(key=>[key,[pageAppearance[key].label+' material',pageMaterials]])) as Record<PageKey, readonly [string, typeof pageMaterials]>;
export const pageMaterialDefaults = Object.fromEntries(pageKeys.map(key=>[key,'inherit'])) as Record<PageKey, PageMaterial>;
export const pageHousingDefaults = Object.fromEntries(independentHousingPages.map(key=>[`${key}Housing`,'doorway'])) as Record<PageHousingKey,'doorway'>;

export const pageDisplays = { recess:'Matching inset', eink:'E-ink', lcd:'LCD', paper:'Paper' } as const;
export type PageDisplay = keyof typeof pageDisplays;
export function displayKey(page:PageKey):PageDisplayKey { return `${page}Display`; }
export const pageDisplayChoices = Object.fromEntries<readonly [string,typeof pageDisplays]>(pageKeys.map(key=>[displayKey(key),[pageAppearance[key].label+' display',pageDisplays]])) as Record<PageDisplayKey,readonly [string,typeof pageDisplays]>;
export const pageDisplayDefaults = Object.fromEntries(pageKeys.map(key=>[displayKey(key),'recess'])) as Record<PageDisplayKey,PageDisplay>;

export const pageTuning={
 pageHome:{setting:'doorwidth',label:'Doorway size'},
 pageObservations:{setting:'paperTone',label:'Writing paper tint'},
 pageCheckIn:{setting:'doorscreenrelief',label:'Screen recess depth'},
 pageFeelings:{setting:'feelingInk',label:'Feeling artwork strength'},
 pageFeelingDetail:{setting:'paperTone',label:'Reading paper tint'},
 pageBodyCues:{setting:'doorrelief',label:'Instrument relief'},
 pageEmotionsWheel:{setting:'paperTone',label:'Wheel and paper tint'},
 pageNeeds:{setting:'needInk',label:'Need artwork strength'},
 pageNeedDetail:{setting:'paperTone',label:'Evidence paper tint'},
 pageFauxFeelings:{setting:'weight',label:'Word weight'},
 pageFauxFeelingDetail:{setting:'paperTone',label:'Reading paper tint'},
 pageInventory:{setting:'doorthick',label:'Card thickness'},
 pageHistory:{setting:'doorscreenrelief',label:'Display recess depth'},
 pageFeed:{setting:'doorshadow',label:'Card shadow strength'},
 pageDesignLab:{setting:'weight',label:'Preview word weight'},
 pageNotFound:{setting:'paperTone',label:'Reading paper tint'},
} as const satisfies Record<PageKey,{setting:string;label:string}>;
export type PageTuningKey=`${PageKey}Tuning`;
export function tuningKey(page:PageKey):PageTuningKey {return `${page}Tuning`;}
export const pageTuningRanges=Object.fromEntries<readonly [string,number,number,string,number]>(pageKeys.map(page=>[tuningKey(page),[pageAppearance[page].label+' '+pageTuning[page].label.toLowerCase(),-1,100,'%',1]])) as Record<PageTuningKey,readonly [string,number,number,string,number]>;
export const pageTuningDefaults=Object.fromEntries(pageKeys.map(page=>[tuningKey(page),-1])) as Record<PageTuningKey,number>;
