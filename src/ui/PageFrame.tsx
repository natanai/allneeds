import { createContext, createElement, useContext, useEffect, useState, useMemo, type ComponentPropsWithRef, type CSSProperties, type ReactNode } from 'react';
import { readTheme, surfaceColor, contrastForeground, pageTuningStyle, THEME_CHANGED_EVENT, THEME_KEY, type ThemeState } from '../features/customizer/customizerSettings';
import { housingKey, displayKey, isSharedToolPage, type PageDisplay, type PageKey, type PageMaterial } from '../features/customizer/pageAppearance';
import { Action, LineIcon, type SurfaceRole } from './primitives';
import roles from './roles.json';

type PageContext = { page:PageKey; material:PageMaterial; display:PageDisplay; tuning:Record<string,string>; pigment:string; housingInk:string; openCustomizer:()=>void };
const Context=createContext<PageContext>({page:'pageNotFound',material:'inherit',display:'recess',tuning:{},pigment:'var(--shortcut-feelings)',housingInk:'var(--palette-text)',openCustomizer:()=>{}});
export function usePageAppearanceTheme() {
  const [theme,setTheme]=useState(readTheme);
  useEffect(()=>{
    const change=(event:Event)=>setTheme(event instanceof CustomEvent && event.detail?.options ? event.detail as ThemeState : readTheme());
    const storage=(event:StorageEvent)=>{if(!event.key||event.key===THEME_KEY)setTheme(readTheme());};
    window.addEventListener(THEME_CHANGED_EVENT,change);
    window.addEventListener('storage',storage);
    return ()=>{window.removeEventListener(THEME_CHANGED_EVENT,change);window.removeEventListener('storage',storage);};
  },[]);
  return theme;
}
export function PageAppearanceProvider({page,theme,openCustomizer,children}:{page:PageKey;theme:ThemeState;openCustomizer:()=>void;children:ReactNode}) {
  const pigment=surfaceColor(housingKey(page),theme.options,theme.values);
  const tuning=useMemo(()=>pageTuningStyle(page,theme),[page,theme]);
  return <Context.Provider value={{page,material:theme.options[page],display:theme.options[displayKey(page)],tuning,pigment,housingInk:contrastForeground(pigment,theme.values.text),openCustomizer}}>{children}</Context.Provider>;
}
/** Same physical page face, wherever the route actually starts. The immersive
 * check-in uses its actual fixed article instead of framing an invisible ancestor. */
export function PageFrame<T extends 'div'|'article' = 'div'>({as,unframed=false,immersive=false,fallbackMaterial,style,...props}:Omit<ComponentPropsWithRef<T>,'as'> & {as?:T;unframed?:boolean;immersive?:boolean;fallbackMaterial?:SurfaceRole}) {
  const {page,material,display,tuning,pigment,housingInk}=useContext(Context);
  const face=unframed?'inherit':material;
  const structured = face==='device' && (as??'div')==='div' && isSharedToolPage(page) && page!=='pageCheckIn';
  const {children,...elementProps}=props;
  return createElement(as??'div',{...elementProps,style:{...tuning,...style,'--page-housing-pigment':pigment,'--page-housing-ink':housingInk} as CSSProperties,
    'data-page-material':face,'data-device-structured':structured?'true':(props as Record<string,unknown>)['data-device-structured'],'data-device-display-kind':face==='device'?display:undefined,'data-molded-housing':face==='device'?'workspace':undefined,'data-page-immersive':immersive?'true':undefined,'data-ui-owner':'PageFrame','data-ui-role':'pageFrame',
    'data-material-role':face==='paper' ? roles.surface.paper : face==='inherit' && fallbackMaterial ? roles.surface[fallbackMaterial] : undefined},structured?<PageFrameDisplay>{children}</PageFrameDisplay>:children);
}
/** The same popup remains reachable from an immersive phone screen. */
export function PageCustomizerAction({className}: {className?:string}) {
  const {openCustomizer}=useContext(Context);
  return <Action material="key" size="icon" className={className} aria-label="Customize this page" aria-haspopup="dialog" data-page-customizer="" onClick={openCustomizer}><LineIcon name="add" /></Action>;
}

/** The controls belong to the physical frame, not the screen's content. */
export function PageFrameBar<T extends 'header'|'footer'|'div' = 'div'>({as, ...props}:Omit<ComponentPropsWithRef<T>,'as'> & {as?:T}) {
  return createElement(as??'div',{...props,'data-page-part':'controls','data-ui-owner':'PageFrameBar','data-ui-role':'pageControls'});
}

/** The route composition and selected face share one owner. */
export function PageShell({surface,layout='standard',style,...props}:ComponentPropsWithRef<'main'> & {surface:'home'|'objects'|'cards'|'reading';layout?:'standard'|'edge'|'history'}) {
  const {page,material,tuning}=useContext(Context);
  return <main {...props} style={{...tuning,...style} as CSSProperties} data-ui-owner="PageShell" data-ui-role="pageComposition" data-page-key={page} data-page-surface={surface} data-page-shell-layout={layout} data-page-frame-active={material!=='inherit'?'true':undefined} />;
}

/** A distinct recessed content region inside a full-size molded instrument. */
export function PageFrameDisplay<T extends 'div'|'section'='div'>({as,...props}:Omit<ComponentPropsWithRef<T>,'as'> & {as?:T}) {
  return createElement(as??'div',{...props,'data-page-part':'display','data-ui-owner':'PageFrameDisplay','data-ui-role':'deviceDisplay'});
}
