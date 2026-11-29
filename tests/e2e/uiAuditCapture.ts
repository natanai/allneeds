import type { Page, TestInfo } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

type Entry = Record<string, unknown>;
type Snapshot = { scenario: string; route: string; preset: string; arrangement: string; pageMaterial:string; workflowStage:string; viewport: string; elements: Entry[] };

/** Opt-in, synthetic browser-test evidence. No user-entered text, values,
 * record ids, URLs with query strings, or real profile data are recorded. */
export async function attachUiAudit(page: Page, info: TestInfo) {
  if (!process.env.ALLNEEDS_UI_AUDIT) return async () => {};
  const snapshots = new Map<string, Snapshot>();
  const routeMatrix = process.env.ALLNEEDS_UI_ROUTE_MATRIX === '1';
  await page.exposeBinding('__recordUiAudit', (_source, snap: Snapshot) => {
    snapshots.set(routeMatrix ? [snap.route,snap.preset,snap.viewport,snap.arrangement,snap.pageMaterial,snap.workflowStage,snap.scenario].join('|') : JSON.stringify(snap), snap);
  });
  await page.addInitScript((routeMatrix) => {
    type AuditWindow = Window & { __recordUiAudit?: (snapshot: unknown) => Promise<void>; __flushUiAudit?: (scenario?:string) => Promise<void> };
    const win = window as AuditWindow;
    const collect = async (scenario='') => {
      const root = document.body;
      if (!root || document.documentElement.dataset.appState !== 'ready') return;
      const elements = new Map<string, Record<string, unknown>>();
      for (const el of root.querySelectorAll('*')) {
        const style = getComputedStyle(el);
        const visible = !!el.getClientRects().length && style.visibility !== 'hidden' && style.display !== 'none';
        const entry = {
          tag: el.localName, source: el.getAttribute('data-ui-source'), callsite: el.getAttribute('data-ui-callsite'), owner: el.getAttribute('data-ui-owner'), material: el.getAttribute('data-material-role'),
          pageMaterial:el.getAttribute('data-page-material'), pagePart:el.getAttribute('data-page-part'), pageKey:el.getAttribute('data-page-key'), workflowStage:el.getAttribute('data-workflow-stage'),
          group: el.getAttribute('data-material-controls'), role: el.getAttribute('role'),
          classes: [...el.classList].sort().join(' '),
          selected: el.getAttribute('aria-selected') ?? el.getAttribute('aria-pressed') ?? el.getAttribute('aria-checked'),
          expanded: el.getAttribute('aria-expanded'), disabled: el.hasAttribute('disabled'), visible,
          paint: visible ? [style.backgroundColor, style.backgroundImage, style.color, style.borderRadius, style.borderTopWidth, style.boxShadow, style.fontFamily, style.fontSize] : null,
        };
        const key = JSON.stringify(entry);
        const previous = elements.get(key);
        if (previous) previous.count = Number(previous.count) + 1;
        else elements.set(key,{...entry,count:1});
      }
      let preset='Default';
      try {
        const stored=JSON.parse(localStorage.getItem('nvcApp.theme')??'{}').preset;
        if(stored) preset=['Default','Classic','Refrigerator','Pixel Art','Matrix','Blueprint','Win95'].includes(stored)?stored:'custom';
      } catch {}
      await win.__recordUiAudit?.({scenario,route:location.pathname,preset,arrangement:document.documentElement.dataset.themeSurfaces??'original',pageMaterial:[...root.querySelectorAll('[data-page-material]')].map(el=>el.getAttribute('data-page-material')).join('/'),workflowStage:root.querySelector('[data-workflow-stage]')?.getAttribute('data-workflow-stage')??'entry',viewport:innerWidth+'x'+innerHeight,elements:[...elements.values()]});
    };
    win.__flushUiAudit = collect;
    if (routeMatrix) return; // Explicit stable route captures, not transitional animation frames.
    let timer: ReturnType<typeof setTimeout>;
    const queue = () => { clearTimeout(timer); timer=setTimeout(()=>{void collect().catch(()=>{});},150); };
    const observer = new MutationObserver(queue);
    observer.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['class','data-app-state','data-material-role','data-page-material','data-page-part','data-workflow-stage','data-ui-owner','data-theme-surfaces','aria-selected','aria-pressed','aria-checked','aria-expanded','disabled','open','hidden']});
    window.addEventListener('load',queue);
  }, routeMatrix);
  return async () => {
    if (!page.isClosed()) await page.evaluate(async()=>{await (window as Window & {__flushUiAudit?:(scenario?:string)=>Promise<void>}).__flushUiAudit?.();}).catch(()=>{});
    await mkdir(dirname(info.outputPath('ui-audit.json')), { recursive: true });
    await writeFile(info.outputPath('ui-audit.json'),JSON.stringify({test:info.titlePath,snapshots:[...snapshots.values()]},null,2)+'\n');
  };
}
