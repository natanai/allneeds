import { useEffect, useState } from 'react';
import { Surface, WindowCaption, SectionHeading, PrintedNote, FieldCaption, Readout } from '../ui';

import { readUxMetrics, UX_METRICS_EVENT } from './uxMetrics';
import type { UxMetrics } from './uxMetrics';
import {
  OFFLINE_CACHE_EVENT,
  readOfflineCacheState,
} from './registerServiceWorker';
import type { OfflineCacheState } from './registerServiceWorker';
import styles from './UxDiagnostics.module.css';

function display(value: number | null, suffix = '') {
  return value === null ? 'Waiting…' : `${value}${suffix}`;
}

export function UxDiagnostics() {
  const [enabled] = useState(
    () => new URLSearchParams(window.location.search).get('diagnostics') === '1',
  );
  const [metrics, setMetrics] = useState(readUxMetrics);
  const [offlineCache, setOfflineCache] = useState(readOfflineCacheState);

  useEffect(() => {
    if (!enabled) return undefined;
    const update = (event: Event) => {
      setMetrics((event as CustomEvent<UxMetrics>).detail ?? readUxMetrics());
    };
    const updateOfflineCache = (event: Event) => {
      setOfflineCache((event as CustomEvent<OfflineCacheState>).detail ?? readOfflineCacheState());
    };
    window.addEventListener(UX_METRICS_EVENT, update);
    window.addEventListener(OFFLINE_CACHE_EVENT, updateOfflineCache);
    return () => {
      window.removeEventListener(UX_METRICS_EVENT, update);
      window.removeEventListener(OFFLINE_CACHE_EVENT, updateOfflineCache);
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <Surface as="aside" material="paper" className={styles.panel} aria-label="Local UX metrics">
      <WindowCaption><SectionHeading purpose="group">Local UX metrics</SectionHeading><PrintedNote as="span" size="caption">Never transmitted</PrintedNote></WindowCaption>
      <dl>
        <div><dt><FieldCaption>App ready</FieldCaption></dt><dd><Readout>{display(metrics.appReadyMs, ' ms')}</Readout></dd></div>
        <div><dt><FieldCaption>LCP</FieldCaption></dt><dd><Readout>{display(metrics.largestContentfulPaintMs, ' ms')}</Readout></dd></div>
        <div><dt><FieldCaption>Current-view CLS</FieldCaption></dt><dd><Readout>{metrics.cumulativeLayoutShift}</Readout></dd></div>
        <div><dt><FieldCaption>Max interaction</FieldCaption></dt><dd><Readout>{display(metrics.maxInteractionDurationMs, ' ms')}</Readout></dd></div>
        <div><dt><FieldCaption>Last route</FieldCaption></dt><dd><Readout>{display(metrics.lastRouteResponseMs, ' ms')}</Readout></dd></div>
        <div><dt><FieldCaption>Max route</FieldCaption></dt><dd><Readout>{display(metrics.maxRouteResponseMs, ' ms')}</Readout></dd></div>
        <div><dt><FieldCaption>Offline cache</FieldCaption></dt><dd><Readout>{offlineCache}</Readout></dd></div>
      </dl>
    </Surface>
  );
}
