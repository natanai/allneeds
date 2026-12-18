export const OFFLINE_CACHE_EVENT = 'allneeds:offline-cache';
export type OfflineCacheState = 'development' | 'unsupported' | 'registering' | 'ready' | 'error';

function publish(state: OfflineCacheState) {
  document.documentElement.dataset.offlineCache = state;
  window.dispatchEvent(new CustomEvent(OFFLINE_CACHE_EVENT, { detail: state }));
}

export function readOfflineCacheState(): OfflineCacheState {
  const value = document.documentElement.dataset.offlineCache;
  if (value === 'development' || value === 'unsupported' || value === 'registering'
    || value === 'ready' || value === 'error') return value;
  return import.meta.env.DEV ? 'development' : 'registering';
}

export async function registerServiceWorker() {
  if (import.meta.env.DEV) {
    publish('development');
    return;
  }
  if (!('serviceWorker' in navigator)) {
    publish('unsupported');
    return;
  }

  publish('registering');

  const base = import.meta.env.BASE_URL.endsWith('/')
    ? import.meta.env.BASE_URL
    : `${import.meta.env.BASE_URL}/`;
  const alreadyControlled = Boolean(navigator.serviceWorker.controller);
  const installation = navigator.serviceWorker.register(`${base}service-worker.js`, {
      scope: base,
      updateViaCache: 'none',
    })
    .then(async (registration) => {
      if (!registration) {
        publish('unsupported');
        return;
      }
      if (!navigator.serviceWorker.controller) {
        await new Promise<void>((resolve) => {
          const ready = () => {
            window.clearTimeout(timeout);
            navigator.serviceWorker.removeEventListener('controllerchange', ready);
            resolve();
          };
          const timeout = window.setTimeout(ready, 10_000);
          navigator.serviceWorker.addEventListener('controllerchange', ready, { once: true });
        });
      }
      publish(navigator.serviceWorker.controller ? 'ready' : 'error');
    })
    .catch(() => {
      publish('error');
      // The application remains fully usable if private mode or policy blocks caching.
    });
  // Returning clients can use their current cache during an update check.
  if (!alreadyControlled) await installation;
}
