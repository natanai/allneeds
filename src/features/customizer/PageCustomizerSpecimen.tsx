import { assetPath } from '../../data/catalog';
import { Surface, PrintedNote, SectionHeading, Readout, MagnetSpecimen, WheelMark, StrategyCard, StrategyCardTitle, EInkDisplay, PlotSurface, PlotSeries, PlotStroke, PlotRule, LineIcon, ActionSample, MagnetBoardSample } from '../../ui';
import { ShortcutFace, shortcutDestinations } from '../../components/materials/ShortcutVisual';
import { PageAppearanceProvider, PageFrame } from '../../ui/PageFrame';
import { pageAppearance, type PageKey } from './pageAppearance';
import type { AppearanceOptions } from './appearanceOptions';
import type { ThemeValues } from './customizerSettings';
import styles from './CustomizerPanel.module.css';

type Profile={layout:'home'|'writing'|'words'|'measure'|'wheel'|'history'|'card'|'reference';icon:Parameters<typeof LineIcon>[0]['name'];word:string};
export const pageCustomizerProfiles={
 pageHome:{layout:'home',icon:'home',word:'Home'},
 pageObservations:{layout:'writing',icon:'edit',word:'What did you notice?'},
 pageCheckIn:{layout:'measure',icon:'pulse',word:'What happened?'},
 pageFeelings:{layout:'words',icon:'pulse',word:'hopeful'},
 pageFeelingDetail:{layout:'reference',icon:'pulse',word:'curious'},
 pageBodyCues:{layout:'measure',icon:'body',word:'Body clues'},
 pageEmotionsWheel:{layout:'wheel',icon:'shape',word:'Emotions wheel'},
 pageNeeds:{layout:'words',icon:'list',word:'belonging'},
 pageNeedDetail:{layout:'reference',icon:'info',word:'connection'},
 pageFauxFeelings:{layout:'words',icon:'list',word:'ignored'},
 pageFauxFeelingDetail:{layout:'reference',icon:'info',word:'misunderstood'},
 pageInventory:{layout:'card',icon:'list',word:'Saved strategy'},
 pageHistory:{layout:'history',icon:'shape',word:'History'},
 pageFeed:{layout:'card',icon:'public',word:'Shared strategy'},
 pageDesignLab:{layout:'words',icon:'corners',word:'safety'},
 pageNotFound:{layout:'reference',icon:'search',word:'Page not found'},
} as const satisfies Record<PageKey,Profile>;

/** The real PageFrame is the specimen for material selection. The content is
 * a single representative component from the same material library. */
export function PageCustomizerSpecimen({page,options,values,roundness}:{page:PageKey;options:AppearanceOptions;values:ThemeValues;roundness:number}) {
 const profile:Profile=pageCustomizerProfiles[page];
 const theme={options,values,roundness,preset:'',updatedAt:0,savedPresets:[]};
 const destination=shortcutDestinations.find(item=>pageAppearance[page].doorway===('door'+(item.tone==='feelings'?'feeling':item.tone==='needs'?'need':'observation')))??shortcutDestinations[0];
 return <div aria-label={'Preview of '+pageAppearance[page].label} data-customizer-specimen className={styles.specimen}>
  <PageAppearanceProvider page={page} theme={theme} openCustomizer={()=>{}}>
   <PageFrame className={styles.specimen} fallbackMaterial={profile.layout==='words'?'collection':'paper'}>
    {profile.layout==='home'?<div className={styles.previewDevice}><ShortcutFace destination={destination}/></div>
    :profile.layout==='words'?<MagnetBoardSample label="Word stock preview" className={styles.previewWords}><MagnetSpecimen item={{id:'preview-'+page,label:profile.word,tone:'selection',kind:page==='pageNeeds'||page==='pageDesignLab'?'need':page==='pageFeelings'?'feeling':'default',needSlug:page==='pageNeeds'?'belonging':page==='pageDesignLab'?'safety':undefined,iconUrl:page==='pageFeelings'?assetPath('icons/feelings/hopeful.svg'):undefined}}/></MagnetBoardSample>
    :profile.layout==='card'?<StrategyCard><StrategyCardTitle>{profile.word}</StrategyCardTitle><PrintedNote size="caption">Make time for connection.</PrintedNote></StrategyCard>
    :profile.layout==='wheel'?<WheelMark className={styles.previewWheel}/>
    :profile.layout==='history'?<EInkDisplay><PlotSurface viewBox="0 0 120 42" aria-hidden="true" className={styles.previewChart}><PlotRule x1={5} y1={34} x2={115} y2={34}/><PlotSeries index={0}><PlotStroke d="M5 30L30 21L55 27L80 12L115 7"/></PlotSeries></PlotSurface></EInkDisplay>
    :profile.layout==='measure'?<><Readout>{profile.word}</Readout><ActionSample material="key">continue</ActionSample></>
    :profile.layout==='writing'?<Surface material="paper"><PrintedNote>{profile.word}</PrintedNote></Surface>
    :<><SectionHeading>{profile.word}</SectionHeading><PrintedNote size="caption">Reading surface</PrintedNote></>}
   </PageFrame>
  </PageAppearanceProvider>
 </div>;
}
