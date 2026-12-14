import { useInventory } from '../features/inventory/useInventory';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { Outlet, useLocation, useNavigate, type NavigationType } from 'react-router';

import { assetPath } from '../data/catalog';
import { FeatureMark, shortcutDestinations } from '../components/materials/ShortcutVisual';
import { MagnetBoard } from '../components/magnets/MagnetBoard';
import type { MagnetBoardItem } from '../components/magnets/MagnetBoard';
import { pageKeyForPath, routeMaterials } from './routeMaterials';
import { LineIcon, WindowCaption } from '../ui/primitives';
import { PageFrameProvider, PageFrame, PageShell, useSiteTheme } from '../ui/PageFrame';
import { ProfileReview } from '../features/account/ProfileReview';
import { JournalAutoBackup } from '../features/account/JournalAutoBackup';
import { REQUEST_ACCOUNT_MENU_EVENT, useProfileReview } from '../features/account/blueskyAccount';
import { CheckInNavigationProvider, checkInResumeState, useCheckInReturnContext } from '../features/alexithymia/checkInNavigation';
import { AppMenu } from '../features/menu/AppMenu';
import { UxDiagnostics } from './UxDiagnostics';
import { markAppShellVisualReady } from './bootReadiness';
import { markRouteReady } from './uxMetrics';
import { routePresentation, titleFromSegment } from './routePresentation';
import {
  NAV_SETTINGS_CHANGED_EVENT,
  NAV_SETTINGS_KEY,
  readNavSettings,
  type NavItemId,
} from '../features/customizer/customizerSettings';
import { SatchelMark, satchelOpenPreviewMs, leatherSatchelOpenPreviewMs } from '../components/materials/SatchelMark';
import { satchelSheetEnterMs } from '../components/materials/satchelTiming';
import { JournalMark } from '../ui/NavigationChrome';
import { readMagnetPlayPreference } from '../persistence/magnetLayoutStore';
import { BreadcrumbTrail, SkipLink, FloatingCustomizerAction, TaskDock, DockAction } from '../ui/NavigationChrome';
import styles from './AppShell.module.css';

const routeScrollPositions = new Map<string, number>();

function ScrollAndFocusManager({ navigationType }: { navigationType: NavigationType }) {
  const location = useLocation();

  useEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => {
      window.history.scrollRestoration = previous;
    };
  }, []);

  useLayoutEffect(() => {
    document.title = routePresentation(location.pathname, location.search).documentTitle;
    const top = navigationType === 'POP'
      ? routeScrollPositions.get(location.key) ?? 0
      : 0;
    let restoreFrame = 0;
    let restoreCancelled = false;
    const restoreDeadline = performance.now() + 3_000;
    const stopWatchingForInput = () => {
      window.removeEventListener('wheel', cancelRestore, true);
      window.removeEventListener('touchstart', cancelRestore, true);
      window.removeEventListener('pointerdown', cancelRestore, true);
      window.removeEventListener('keydown', cancelRestore, true);
    };
    function cancelRestore() {
      restoreCancelled = true;
      window.cancelAnimationFrame(restoreFrame);
      stopWatchingForInput();
    }
    const restore = () => {
      if (restoreCancelled) return;
      window.scrollTo({ top, left: 0, behavior: 'auto' });
      if (navigationType === 'POP'
        && Math.abs(window.scrollY - top) > 1
        && performance.now() < restoreDeadline) {
        restoreFrame = window.requestAnimationFrame(restore);
      } else {
        stopWatchingForInput();
      }
    };
    if (navigationType === 'POP' && top > 0) {
      window.addEventListener('wheel', cancelRestore, { capture: true, passive: true });
      window.addEventListener('touchstart', cancelRestore, { capture: true, passive: true });
      window.addEventListener('pointerdown', cancelRestore, true);
      window.addEventListener('keydown', cancelRestore, true);
    }
    restore();
    markRouteReady();
    // A query change can finish after a dialog has opened. Its focus owner
    // must not be replaced by the route's background landmark.
    if (navigationType !== 'POP'
      && !document.querySelector('[role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]')) {
      document.getElementById('main-content')?.focus({ preventScroll: true });
    }

    return () => {
      cancelRestore();
      routeScrollPositions.set(location.key, window.scrollY);
      if (routeScrollPositions.size > 80) {
        const oldest = routeScrollPositions.keys().next().value;
        if (oldest) routeScrollPositions.delete(oldest);
      }
    };
  }, [location.key, location.pathname, location.search, navigationType]);

  return null;
}

function Breadcrumbs() {
  const { pathname } = useLocation();
  const segments = pathname.split('/').filter(Boolean);
  if (!segments.length) return null;

  const crumbs = pathname === '/feed'
    ? [{ label: 'Inventory', to: '/inventory' }, { label: 'Shared strategies', to: '/feed' }]
    : segments.map((segment, index) => ({
      label: titleFromSegment(segment),
      to: `/${segments.slice(0, index + 1).join('/')}`,
    }));

  return <BreadcrumbTrail className={`${styles.breadcrumbs} ${pathname === '/observations' || pathname === '/inventory' ? styles.mobileHiddenBreadcrumb : ''}`} items={[{to:'/',label:'Home'},...crumbs.map(crumb=>({...crumb,icon:crumb.to==='/inventory/journal'?<JournalMark className={styles.breadcrumbIcon}/>:undefined}))]} />;
}

type ShellProps = { inventoryOpen?: boolean; navigationType: NavigationType; editor: ReactNode; openCustomizer: () => void; closeCustomizer: () => void };

export function AppShell({ inventoryOpen, navigationType, editor, openCustomizer, closeCustomizer }: ShellProps) {
  return <CheckInNavigationProvider>
    <AppShellContent inventoryOpen={inventoryOpen} navigationType={navigationType} editor={editor} openCustomizer={openCustomizer} closeCustomizer={closeCustomizer} />
  </CheckInNavigationProvider>;
}

function AppShellContent({ inventoryOpen = false, navigationType, editor, openCustomizer, closeCustomizer }: ShellProps) {
  const { pathname, search, key: routeKey } = useLocation();
  const navigate = useNavigate();
  const siteTheme = useSiteTheme();
  const [satchelOpening, setSatchelOpening] = useState(false);
  const satchelTimer = useRef<number | null>(null);
  useLayoutEffect(() => {
    setSatchelOpening(false);
    return () => {
      if (satchelTimer.current !== null) window.clearTimeout(satchelTimer.current);
      satchelTimer.current = null;
    };
  }, [routeKey, inventoryOpen]);
  const openSatchel = useCallback((event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey ||
        (event.currentTarget.target && event.currentTarget.target !== '_self') ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    event.preventDefault();
    if (satchelTimer.current !== null) return;
    setSatchelOpening(true);
    satchelTimer.current = window.setTimeout(() => {
      satchelTimer.current = null;
      void navigate('/inventory');
    }, Math.max(satchelOpenPreviewMs / 2, (siteTheme.options.storage === 'leather' ? leatherSatchelOpenPreviewMs : satchelOpenPreviewMs) - satchelSheetEnterMs));
  }, [navigate, siteTheme.options.storage]);
  const suspendedCheckIn = checkInResumeState(useCheckInReturnContext());
  const presentation = routePresentation(pathname, search);
  const pageKey = pageKeyForPath(pathname);
  const fullBleedMobile = pathname === '/observations'
    || pathname === '/inventory'
    || pathname === '/feed'
    || pathname === '/feelings/body-cues'
    || pathname === '/alexithymia-support';
  const journalMobile = pathname === '/inventory/journal';
  const journalComposerActive = pathname === '/inventory/journal'
    && (new URLSearchParams(search).get('compose') === 'new' || new URLSearchParams(search).has('entry'));
  const [navPlayMode, setNavPlayMode] = useState(() => readMagnetPlayPreference('site-nav'));
  const customizerOpen = Boolean(editor);
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountRequested, setAccountRequested] = useState(false);
  const [accountMenu, setAccountMenu] = useState(false);
  useEffect(() => {
    const request = () => setAccountRequested(true);
    window.addEventListener(REQUEST_ACCOUNT_MENU_EVENT, request);
    return () => window.removeEventListener(REQUEST_ACCOUNT_MENU_EVENT, request);
  }, []);
  const profileReview = useProfileReview();
  const inventory = useInventory();
  const inventoryCount = inventory.length;
  const [navSettings, setNavSettings] = useState(readNavSettings);
  const navBoardWrapperRef = useRef<HTMLDivElement>(null);
  const closeMenu = useCallback(() => { setMenuOpen(false); setAccountMenu(false); }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (accountRequested && !inventoryOpen) {
      setAccountRequested(false); setAccountMenu(true); setMenuOpen(true);
    }
  }, [accountRequested, inventoryOpen, pathname]);

  useEffect(() => {
    if (profileReview) { setMenuOpen(false); closeCustomizer(); }
  }, [closeCustomizer, profileReview]);

  useEffect(() => {
    const update = () => setNavSettings((current) => {
      const next = readNavSettings();
      return (Object.keys(next) as NavItemId[]).every((id) => next[id] === current[id]) ? current : next;
    });
    const onStorage = (event: StorageEvent) => { if (event.key === NAV_SETTINGS_KEY || event.key === null) update(); };
    window.addEventListener(NAV_SETTINGS_CHANGED_EVENT, update);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(NAV_SETTINGS_CHANGED_EVENT, update);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useLayoutEffect(() => {
    const wrapper = navBoardWrapperRef.current;
    if (!wrapper) return;
    const markWhenReady = () => {
      if (!wrapper.querySelector('[data-ready="true"]')) return false;
      markAppShellVisualReady();
      return true;
    };
    if (markWhenReady()) return;

    const observer = new MutationObserver(() => {
      if (markWhenReady()) observer.disconnect();
    });
    observer.observe(wrapper, {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-ready'],
    });
    return () => observer.disconnect();
  }, []);

  const navItems = useMemo<MagnetBoardItem[]>(() => {
    const items: Array<MagnetBoardItem & { setting?: NavItemId }> = [
      {
        id: 'nav-menu',
        label: 'Menu',
        onActivate: () => setMenuOpen((current) => !current),
        tone: 'attention',
        kind: 'nav',
        ariaLabel: 'Open menu',
        ariaExpanded: false,
        ariaHasPopup: 'dialog',
        ariaControls: 'app-menu',
        icon: (
          <LineIcon name="menu" />
        ),
      },
      {
        id: 'nav-home',
        setting: 'home',
        label: 'Home',
        to: '/',
        tone: 'action',
        kind: 'nav',
        ariaLabel: 'Home',
        icon: (
          <LineIcon name="home" />
        ),
      },
      {
        id: 'nav-customizer',
        label: '+',
        onActivate: openCustomizer,
        kind: 'nav',
        ariaLabel: 'Customizer',
      },
      {
        id: 'nav-journal',
        setting: 'journal',
        label: 'Journal',
        to: '/inventory/journal?start=new',
        tone: 'action',
        kind: 'nav',
        icon: <JournalMark />,
      },
      {
        id: 'nav-check-in',
        setting: 'checkIn',
        label: 'Check-In',
        to: '/alexithymia-support',
        tone: 'action',
        kind: 'nav',
        ariaLabel: suspendedCheckIn ? 'Return to check-in' : 'Feeling check-in',
        pending: Boolean(suspendedCheckIn),
        state: suspendedCheckIn,
        // Reuse the exact homepage Feelings doorway SVG, not a separate glyph.
        icon: <FeatureMark iconUrl={shortcutDestinations[1].icon} variant="navigation" />,
      },
      {
        id: 'nav-observations',
        setting: 'observations',
        label: 'Observations',
        to: '/observations',
        kind: 'nav',
      },
      {
        id: 'nav-faux-feelings',
        setting: 'fauxFeelings',
        label: 'Faux feelings',
        to: '/faux-feelings',
        kind: 'nav',
      },
      {
        id: 'nav-feelings',
        setting: 'feelings',
        label: 'Feelings',
        to: '/feelings',
        kind: 'nav',
      },
      {
        id: 'nav-needs',
        setting: 'needs',
        label: 'Needs',
        to: '/needs',
        kind: 'nav',
      },
      {
        id: 'nav-body-cues',
        setting: 'bodyCues',
        label: 'Body cues',
        to: '/feelings/body-cues',
        kind: 'nav',
      },
      {
        id: 'nav-journal-dashboard',
        setting: 'journalDashboard',
        label: 'History',
        to: '/inventory/journal',
        tone: 'action',
        kind: 'nav',
        icon: <JournalMark history />,
      },
      {
        id: 'nav-inventory',
        setting: 'inventory',
        label: 'Inventory',
        to: '/inventory',
        kind: 'nav',
        graphic: <SatchelMark inventory={inventory} open={inventoryOpen || satchelOpening} animateDeposits />,
        onGraphicLinkActivate: openSatchel,
        ariaHasPopup: 'dialog',
        ariaLabel: `Inventory, ${inventoryCount} ${inventoryCount === 1 ? 'strategy' : 'strategies'}`,
      },
    ];
    return items.filter((item) => !item.setting || navSettings[item.setting] || (item.id === 'nav-check-in' && suspendedCheckIn));
  }, [inventory, inventoryCount, inventoryOpen, satchelOpening, openSatchel, navSettings, openCustomizer, suspendedCheckIn]);

  navItems.forEach((item) => {
    item.active = false;
    switch (item.id) {
      case 'nav-menu':
        item.ariaLabel = menuOpen ? 'Close menu' : 'Open menu';
        item.ariaExpanded = menuOpen;
        break;
      case 'nav-home':
        item.active = pathname === '/';
        break;
      case 'nav-journal':
        item.active = journalComposerActive;
        break;
      case 'nav-check-in':
        item.active = pathname === '/alexithymia-support';
        break;
      case 'nav-inventory':
        item.active = pathname === '/inventory' || pathname === '/feed';
        break;
      case 'nav-observations':
        item.active = pathname.startsWith('/observations');
        break;
      case 'nav-faux-feelings':
        item.active = pathname.startsWith('/faux-feelings');
        break;
      case 'nav-feelings':
        item.active = pathname.startsWith('/feelings');
        break;
      case 'nav-needs':
        item.active = pathname.startsWith('/needs');
        break;
      case 'nav-body-cues':
        item.active = pathname === '/feelings/body-cues';
        break;
      case 'nav-journal-dashboard':
        item.active = pathname === '/inventory/journal' && !journalComposerActive;
        break;
      default:
        break;
    }
  });

  return (
    <div className={`${styles.app} ${fullBleedMobile ? styles.compactMobileFlow : ''} ${journalMobile ? styles.historyShell : ''}`}>
      <ScrollAndFocusManager navigationType={navigationType} />
      <JournalAutoBackup />
      <SkipLink target="#main-content" />

      <nav className={styles.nav} data-primary-navigation aria-label="Primary">
        <WindowCaption variant="navigation" className={styles.windowCaption} aria-hidden="true">
          <img src={assetPath('icons/favicon-16x16.png')} width="16" height="16" alt="" />
          {presentation.documentTitle}
        </WindowCaption>
        <div ref={navBoardWrapperRef} className={styles.navBoardWrapper}>
          <MagnetBoard
            items={navItems}
            playMode={navPlayMode}
            onPlayModeChange={setNavPlayMode}
            storageKey="site-nav"
            variant="nav"
            ariaLabel="Primary navigation magnets"
          />
        </div>
      </nav>

      <Breadcrumbs />

      <PageFrameProvider page={pageKey} theme={siteTheme} openCustomizer={openCustomizer}>
      <PageShell
        id="main-content"
        data-enamel-surface={pathname === '/' ? 'home' : 'page'}
        surface={routeMaterials[pageKey].composition}
        layout={journalMobile?'history':fullBleedMobile?'edge':'standard'}
        className={`${styles.main} ${pathname === '/' ? styles.homeMain : ''} ${fullBleedMobile ? styles.fullBleedMobile : ''} ${journalMobile ? styles.journalMobile : ''}`}
        tabIndex={-1}
        aria-label={presentation.label}
      >
          <PageFrame key={pathname} unframed={pageKey === 'pageCheckIn'} className={styles.pageStage}>
            <Outlet />
          </PageFrame>
      </PageShell>
      </PageFrameProvider>

      <FloatingCustomizerAction hidden={menuOpen || customizerOpen} expanded={customizerOpen} onClick={openCustomizer} />
      <TaskDock>
        <DockAction aria-expanded={menuOpen} aria-controls="app-menu" onClick={() => setMenuOpen(true)}>
          <img src={assetPath('icons/favicon-16x16.png')} width="16" height="16" alt="" /> Start
        </DockAction>
        <DockAction active aria-label={`Focus ${presentation.label}`} onClick={() => {
          const main = document.getElementById('main-content');
          main?.focus({ preventScroll: true });
          main?.scrollIntoView({ block: 'start' });
        }}>{presentation.documentTitle}</DockAction>
      </TaskDock>
      <AppMenu
        open={menuOpen}
        initialView={accountMenu ? 'account-data' : 'root'}
        pathname={pathname}
        inventoryCount={inventoryCount}
        onClose={closeMenu}
        onOpenCustomizer={openCustomizer}
      />
      {editor}
      <UxDiagnostics />
      <ProfileReview />
    </div>
  );
}
