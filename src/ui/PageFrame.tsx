import { createContext, createElement, useContext, useEffect, useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import { routeMaterials, type PageKey } from '../app/routeMaterials';
import { readTheme, THEME_CHANGED_EVENT, THEME_KEY, type ThemeState } from '../features/customizer/customizerSettings';
import { Action, LineIcon, type SurfaceRole } from './primitives';
import roles from './roles.json';

type FrameContext = {
  page: PageKey;
  instrument: boolean;
  display: ThemeState['options']['display'];
  openCustomizer: () => void;
};
const Context = createContext<FrameContext>({ page: 'pageNotFound', instrument: false, display: 'recess', openCustomizer: () => {} });

export function usePageAppearanceTheme() {
  const [theme, setTheme] = useState(readTheme);
  useEffect(() => {
    const change = (event: Event) => setTheme(event instanceof CustomEvent && event.detail?.options ? event.detail as ThemeState : readTheme());
    const storage = (event: StorageEvent) => { if (!event.key || event.key === THEME_KEY) setTheme(readTheme()); };
    window.addEventListener(THEME_CHANGED_EVENT, change);
    window.addEventListener('storage', storage);
    return () => { window.removeEventListener(THEME_CHANGED_EVENT, change); window.removeEventListener('storage', storage); };
  }, []);
  return theme;
}

export function PageAppearanceProvider({ page, theme, openCustomizer, children }: { page: PageKey; theme: ThemeState; openCustomizer: () => void; children: ReactNode }) {
  const instrument = theme.options.surfaces === 'adaptive' && routeMaterials[page].tool !== null;
  return <Context.Provider value={{ page, instrument, display: theme.options.display, openCustomizer }}>{children}</Context.Provider>;
}

export function PageFrame<T extends 'div' | 'article' = 'div'>({ as, unframed, immersive, fallbackMaterial, style, children, ...props }:
  Omit<ComponentPropsWithRef<T>, 'as'> & { as?: T; unframed?: boolean; immersive?: boolean; fallbackMaterial?: SurfaceRole }) {
  const { page, instrument, display } = useContext(Context);
  const molded = instrument && !unframed;
  // The immersive check-in supplies its own screen between two rows of physical keys.
  return createElement(as ?? 'div', {
    ...props, style, 'data-device-tone': molded ? routeMaterials[page].tool : undefined,
    'data-ui-owner': 'PageFrame', 'data-ui-role': 'pageFrame', 'data-page-material': molded ? 'device' : 'inherit',
    'data-device-structured': molded ? 'true' : undefined, 'data-device-display-kind': molded ? display : undefined,
    'data-molded-housing': molded ? 'workspace' : undefined, 'data-page-immersive': immersive ? 'true' : undefined,
    'data-material-role': !molded && fallbackMaterial ? roles.surface[fallbackMaterial] : undefined,
  }, molded && !immersive ? <PageFrameDisplay>{children}</PageFrameDisplay> : children);
}

export function PageCustomizerAction({ className }: { className?: string }) {
  const { openCustomizer } = useContext(Context);
  return <Action material="key" size="icon" className={className} aria-label="Open customizer" aria-haspopup="dialog" data-page-customizer="" onClick={openCustomizer}><LineIcon name="add" /></Action>;
}

export function PageFrameBar<T extends 'header' | 'footer' | 'div' = 'div'>({ as, ...props }: Omit<ComponentPropsWithRef<T>, 'as'> & { as?: T }) {
  return createElement(as ?? 'div', { ...props, 'data-page-part': 'controls', 'data-ui-owner': 'PageFrameBar', 'data-ui-role': 'pageControls' });
}

export function PageShell({ surface, layout = 'standard', ...props }: ComponentPropsWithRef<'main'> & { surface: 'home' | 'objects' | 'cards' | 'reading'; layout?: 'standard' | 'edge' | 'history' }) {
  const { page, instrument } = useContext(Context);
  return <main {...props} data-ui-owner="PageShell" data-ui-role="pageComposition" data-page-key={page} data-page-surface={surface}
    data-page-shell-layout={layout} data-page-frame-active={instrument ? 'true' : undefined} />;
}

export function PageFrameDisplay<T extends 'div' | 'section' = 'div'>({ as, ...props }: Omit<ComponentPropsWithRef<T>, 'as'> & { as?: T }) {
  return createElement(as ?? 'div', { ...props, 'data-page-part': 'display', 'data-ui-owner': 'PageFrameDisplay', 'data-ui-role': 'deviceDisplay' });
}
