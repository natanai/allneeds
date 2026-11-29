import { createContext, createElement, useContext, useEffect, useState, type ComponentPropsWithRef, type CSSProperties, type ReactNode } from 'react';
import { readTheme, surfaceColor, THEME_CHANGED_EVENT, THEME_KEY, type ThemeState } from '../features/customizer/customizerSettings';
import { housingKey, type PageKey, type PageMaterial } from '../features/customizer/pageAppearance';
import { Action, type SurfaceRole } from './primitives';
import roles from './roles.json';

type PageContext = { material:PageMaterial; pigment:string; openCustomizer:()=>void };
const Context=createContext<PageContext>({material:'inherit',pigment:'var(--shortcut-feelings)',openCustomizer:()=>{}});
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
  return <Context.Provider value={{material:theme.options[page],pigment:surfaceColor(housingKey(page),theme.options,theme.values),openCustomizer}}>{children}</Context.Provider>;
}
/** Same physical page face, wherever the route actually starts. The immersive
 * check-in uses its actual fixed article instead of framing an invisible ancestor. */
export function PageFrame<T extends 'div'|'article' = 'div'>({as,unframed=false,fallbackMaterial,style,...props}:Omit<ComponentPropsWithRef<T>,'as'> & {as?:T;unframed?:boolean;fallbackMaterial?:SurfaceRole}) {
  const {material,pigment}=useContext(Context);
  const face=unframed?'inherit':material;
  return createElement(as??'div',{...props,style:{...style,'--page-housing-pigment':pigment} as CSSProperties,
    'data-page-material':face,'data-ui-owner':'PageFrame','data-ui-role':'pageFrame',
    'data-material-role':face==='inherit' && fallbackMaterial ? roles.surface[fallbackMaterial] : undefined});
}
/** The same popup remains reachable from an immersive phone screen. */
export function PageCustomizerAction({className}: {className?:string}) {
  const {openCustomizer}=useContext(Context);
  return <Action material="key" size="icon" className={className} aria-label="Customize this page" aria-haspopup="dialog" data-page-customizer="" onClick={openCustomizer}>+</Action>;
}
