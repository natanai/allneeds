import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Route, Routes, useLocation, useNavigate, useNavigationType, type Location, type NavigationType } from 'react-router';
import { markRouteReady } from './uxMetrics';
import { routePresentation } from './routePresentation';

import { AlexithymiaSupportPage } from '../features/alexithymia/AlexithymiaSupportPage';
import { BodyCuesPage } from '../features/bodyCues/BodyCuesPage';
import { NeedMagnetAuditPage } from '../features/designLab/NeedMagnetAuditPage';
import { EmotionsWheelPage } from '../features/emotionsWheel/EmotionsWheelPage';
import { FauxFeelingDetailPage } from '../features/fauxFeelings/FauxFeelingDetailPage';
import { FauxFeelingsPage } from '../features/fauxFeelings/FauxFeelingsPage';
import { FeedPage } from '../features/feed/FeedPage';
import { FeelingDetailPage } from '../features/feelings/FeelingDetailPage';
import { FeelingsPage } from '../features/feelings/FeelingsPage';
import { HomePage } from '../features/home/HomePage';
import { InventoryPage } from '../features/inventory/InventoryPage';
import { JournalPage } from '../features/journal/JournalPage';
import { NeedDetailPage } from '../features/needs/NeedDetailPage';
import { NeedsPage } from '../features/needs/NeedsPage';
import { ObservationsPage } from '../features/observations/ObservationsPage';
import { PlaceholderPage } from '../features/shared/PlaceholderPage';
import { CustomizerPanel } from '../features/customizer/CustomizerPanel';
import { AppShell } from './AppShell';

type Background = { location: Location; navigationType: NavigationType };
const home: Location = { pathname: '/', search: '', hash: '', state: null, key: 'default' };

export function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const open = location.pathname.replace(/\/$/, '') === '/inventory';
  const previous = useRef<Background>({ location: open ? home : location, navigationType });
  const openings = useRef(new Map<string, Background>());
  // Keep the case mounted until the flap settles, including on browser Back.
  const [retainedInventory, setRetainedInventory] = useState<Location | null>(null);
  const inventoryLocation = open ? location : retainedInventory;
  const finishFold = useCallback(() => setRetainedInventory(null), []);
  const closeRequested = useRef(false);
  const launch = useRef<HTMLAnchorElement | null>(null);
  const returnPage = useRef<Location | null>(null);
  const [editorFor, setEditorFor] = useState<'site'|'satchel'|null>(null);
  const showSiteEditor = useCallback(() => setEditorFor('site'), []);
  const closeEditor = useCallback(() => setEditorFor(null), []);
  const editor = editorFor === (open ? 'satchel' : 'site') ? <CustomizerPanel onClose={closeEditor} modal={open} /> : null;
  // Keep the originating route mounted, including its scroll and local tool state.
  const page = previous.current.location.key === location.key ? previous.current : { location, navigationType };
  const background = open ? openings.current.get(location.key) ?? previous.current : page;

  useLayoutEffect(() => {
    if (open) {
      setRetainedInventory(location);
      closeRequested.current = false;
      if (!openings.current.has(location.key)) {
        openings.current.set(location.key, background);
        if (openings.current.size > 40) openings.current.delete(openings.current.keys().next().value!);
      }
      if (!returnPage.current) closeEditor();
      returnPage.current = background.location;
      markRouteReady();
      document.title = routePresentation('/inventory', location.search).documentTitle;
    } else {
      previous.current = background;
      if (inventoryLocation) return;
      if (returnPage.current) {
        closeEditor();
        document.title = routePresentation(location.pathname, location.search).documentTitle;
        const trigger = launch.current;
        const samePage = returnPage.current.pathname === location.pathname && returnPage.current.search === location.search;
        const target = samePage ? (trigger?.isConnected ? trigger
          : document.querySelector<HTMLElement>('[data-magnet-id="nav-inventory"]')
            ?? document.querySelector<HTMLElement>('[data-magnet-id="nav-menu"]')) : null;
        window.requestAnimationFrame(() => {
          if (target?.isConnected && !target.closest('[inert]')) target.focus({ preventScroll: true });
        });
      }
      launch.current = null;
      returnPage.current = null;
    }
  }, [background, location, inventoryLocation, open, closeEditor]);

  useEffect(() => {
    if (open) return;
    // Capture the source even when a link lives in a portaled menu or journal.
    function recordLaunch(event: MouseEvent) {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (link?.origin === window.location.origin && link.pathname.replace(/\/$/, '').endsWith('/inventory')) {
        launch.current = link;
      }
    }
    document.addEventListener('click', recordLaunch, true);
    return () => document.removeEventListener('click', recordLaunch, true);
  }, [open]);

  return <>
    <div inert={!!inventoryLocation} aria-hidden={inventoryLocation ? true : undefined}>
      <Routes location={background.location}>
        <Route element={<AppShell navigationType={background.navigationType} editor={open ? null : editor} openCustomizer={showSiteEditor} closeCustomizer={closeEditor} />}>
          <Route index element={<HomePage />} />
          <Route path="feelings" element={<FeelingsPage />} />
          <Route path="feelings/body-cues" element={<BodyCuesPage />} />
          <Route path="feelings/emotions-wheel" element={<EmotionsWheelPage />} />
          <Route path="feelings/:slug" element={<FeelingDetailPage />} />
          <Route path="needs" element={<NeedsPage />} />
          <Route path="needs/:slug" element={<NeedDetailPage />} />
          <Route path="faux-feelings" element={<FauxFeelingsPage />} />
          <Route path="faux-feelings/:slug" element={<FauxFeelingDetailPage />} />
          <Route path="observations" element={<ObservationsPage />} />
          <Route path="inventory/journal" element={<JournalPage />} />
          <Route path="feed" element={<FeedPage />} />
          <Route path="alexithymia-support" element={<AlexithymiaSupportPage />} />
          <Route path="design-lab/need-magnets" element={<NeedMagnetAuditPage />} />
          <Route
            path="*"
            element={
              <PlaceholderPage
                eyebrow="Not found"
                title="That page could not be found"
                description="Check the address, or use the navigation to return to the allneeds.app tools and reference pages."
              />
            }
          />
        </Route>
      </Routes>
    </div>
    {inventoryLocation && <Routes location={inventoryLocation}><Route path="inventory" element={<InventoryPage
      editor={open ? editor : null} onCustomize={() => setEditorFor('satchel')}
      animateOpening={navigationType === 'PUSH' || openings.current.has(inventoryLocation.key)}
      closing={!open} onFolded={finishFold}
      onClose={() => {
        if (!open || closeRequested.current) return;
        closeRequested.current = true;
        if ((window.history.state?.idx ?? 0) > 0) void navigate(-1);
        else void navigate('/', { replace: true });
      }} />} /></Routes>}
  </>;
}
