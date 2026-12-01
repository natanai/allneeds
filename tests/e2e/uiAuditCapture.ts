import type { Page, TestInfo } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { readFileSync } from 'node:fs';
const registeredOwners=Object.keys((JSON.parse(readFileSync('src/ui/roles.json','utf8')) as {sharedOwners:Record<string,string>}).sharedOwners);

type Entry = Record<string, unknown>;
export function classifyRenderedOwner(row:Entry){
  const source=typeof row.source==='string'?row.source.replace(/:\d+:\d+$/,''):null;
  const shared=source!==null&&registeredOwners.includes(source);
  return row.owner
    ? !source||!row.renderer||!row.traceKind?'untraced-marker'
      : !shared?'marker-on-unregistered-source'
      : row.renderer!==row.owner?'marker-renderer-mismatch'
      : row.traceKind==='marked-dynamic-jsx'?'dynamic-marker-review':'traced-owner'
    : shared?'shared-internal':source?'feature-source':'untraced-element';
}

export type OccurrenceInventory={ownershipSummary?:Record<string,number>;schemaVersion:number;paintProperties:string[];styles:string[][];occurrences:Entry[];elementCount:number;visibleCount:number;pseudoCount:number;pseudoReadFailures:number};
type Snapshot = { occurrenceInventory?:OccurrenceInventory; scenario: string; route: string; preset: string; arrangement: string; pageMaterial:string; workflowStage:string; viewport: string; elements: Entry[] };

/** Opt-in, synthetic browser-test evidence. No user-entered text, values,
 * record ids, URLs with query strings, or real profile data are recorded. */
export async function attachUiAudit(page: Page, info: TestInfo) {
  if (!process.env.ALLNEEDS_UI_AUDIT) return async () => {};
  const snapshots = new Map<string, Snapshot>();
  const routeMatrix = process.env.ALLNEEDS_UI_ROUTE_MATRIX === '1';
  await page.exposeBinding('__recordUiAudit', (_source, snap: Snapshot) => {
    // Source attribution is independent of the owner label. A shared-looking
    // marker on a feature element, or on the wrong function in a shared file,
    // is recorded as a mismatch, not counted as ownership.
    if(snap.occurrenceInventory){
      const summary:Record<string,number>={};
      for(const row of snap.occurrenceInventory.occurrences){
        const status=classifyRenderedOwner(row);
        row.ownershipStatus=status;
        summary[status]=(summary[status]??0)+1;
      }
      snap.occurrenceInventory.ownershipSummary=summary;
    }
    snapshots.set(routeMatrix ? [snap.route,snap.preset,snap.viewport,snap.arrangement,snap.pageMaterial,snap.workflowStage,snap.scenario].join('|') : JSON.stringify(snap), snap);
  });
  await page.addInitScript((routeMatrix) => {
    type AuditWindow = Window & { __recordUiAudit?: (snapshot: unknown) => Promise<void>; __flushUiAudit?: (scenario?:string) => Promise<OccurrenceInventory|undefined> };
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
      // Stable explicit route/state captures retain every occurrence rather
      // than only the count of visually identical component signatures.
      // Keep the old compact summary for automatic transitional snapshots.
      let occurrenceInventory:OccurrenceInventory|undefined;
      if(routeMatrix||scenario){
        const paintProperties=['display','visibility','opacity','background-color','background-image','color','border-top-color','border-right-color','border-bottom-color','border-left-color','border-top-width','border-right-width','border-bottom-width','border-left-width','border-top-style','border-right-style','border-bottom-style','border-left-style','border-top-left-radius','border-top-right-radius','border-bottom-left-radius','border-bottom-right-radius','box-shadow','text-shadow','font-family','font-size','font-weight','font-style','line-height','letter-spacing','text-transform','text-decoration-line','text-decoration-color','outline-color','outline-width','outline-style','outline-offset','fill','stroke','stroke-width','fill-opacity','stroke-opacity','stroke-dasharray','filter','backdrop-filter','clip-path','mask-image','accent-color','appearance','mix-blend-mode','transform','pointer-events','overflow-x','overflow-y'];
        const styles:string[][]=[];
        const styleIds=new Map<string,number>();
        const intern=(css:CSSStyleDeclaration)=>{
          const values=paintProperties.map(property=>css.getPropertyValue(property));
          const key=JSON.stringify(values);
          const existing=styleIds.get(key);
          if(existing!==undefined)return existing;
          const id=styles.length;styles.push(values);styleIds.set(key,id);return id;
        };
        const nodes=[document.documentElement,root,...root.querySelectorAll('*')];
        const ids=new Map(nodes.map((el,i)=>[el,i]));
        let visibleCount=0,pseudoCount=0,pseudoReadFailures=0;
        const pathOf=(el:Element)=>{
          const parts:string[]=[];
          for(let node:Element|null=el;node;node=node.parentElement){
            const siblings=node.parentElement?.children;
            const index=siblings?Array.prototype.indexOf.call(siblings,node)+1:1;
            parts.push(node.localName+':nth-child('+index+')');
          }
          return parts.reverse().join('>');
        };
        const occurrences=nodes.map((el,ordinal)=>{
          const css=getComputedStyle(el);
          const rendered=!!el.getClientRects().length&&css.visibility!=='hidden'&&css.visibility!=='collapse'&&css.display!=='none';
          if(rendered)visibleCount++;
          const owner=el.closest('[data-ui-owner]');
          const pageFrame=el.closest('[data-page-material]');
          const material=el.closest('[data-material-role]');
          const pseudos:Entry[]=[];
          if(rendered){
            const candidates=['::before','::after',...(el.matches('input[placeholder],textarea[placeholder]')?['::placeholder']:[]),...(el.matches('li')||css.display==='list-item'?['::marker']:[])];
            for(const pseudo of candidates){
              try{
                const style=getComputedStyle(el,pseudo);
                // CSS content can contain user text; record presence only.
                if((pseudo==='::before'||pseudo==='::after')&&(style.content==='none'||style.content==='normal'||style.display==='none'))continue;
                pseudos.push({pseudo,style:intern(style),contentPresent:style.content!=='none'&&style.content!=='normal'});
                pseudoCount++;
              }catch{pseudoReadFailures++;}
            }
          }
          const box=rendered?el.getBoundingClientRect():null;
          const round=(n:number)=>Math.round(n*100)/100;
          return {
            ordinal,domPath:pathOf(el),parent:el.parentElement?ids.get(el.parentElement)??null:null,
            tag:el.localName,source:el.getAttribute('data-ui-source'),callsite:el.getAttribute('data-ui-callsite'),
            owner:el.getAttribute('data-ui-owner'),uiRole:el.getAttribute('data-ui-role'),renderer:el.getAttribute('data-ui-renderer'),traceKind:el.getAttribute('data-ui-trace-kind'),nearestOwner:owner?ids.get(owner)??null:null,
            material:el.getAttribute('data-material-role'),nearestMaterial:material?ids.get(material)??null:null,
            pageFrame:pageFrame?ids.get(pageFrame)??null:null,pageMaterial:pageFrame?.getAttribute('data-page-material')??null,
            ariaRole:el.getAttribute('role'),selected:el.getAttribute('aria-selected'),pressed:el.getAttribute('aria-pressed'),checked:el.getAttribute('aria-checked'),
            expanded:el.getAttribute('aria-expanded'),disabled:el.matches(':disabled,[aria-disabled="true"]'),open:el.hasAttribute('open'),
            focused:el===document.activeElement,focusVisible:el.matches(':focus-visible'),hovered:el.matches(':hover'),active:el.matches(':active'),
            rendered,displayContents:css.display==='contents',style:rendered?intern(css):null,
            box:box?[round(box.x),round(box.y),round(box.width),round(box.height)]:null,pseudos,
          };
        });
        occurrenceInventory={schemaVersion:1,paintProperties,styles,occurrences,elementCount:nodes.length,visibleCount,pseudoCount,pseudoReadFailures};
      }
      let preset='Default';
      try {
        const stored=JSON.parse(localStorage.getItem('nvcApp.theme')??'{}').preset;
        if(stored) preset=['Default','Classic','Refrigerator','Pixel Art','Matrix','Blueprint','Win95'].includes(stored)?stored:'custom';
      } catch {}
      await win.__recordUiAudit?.({scenario,route:location.pathname,preset,arrangement:document.documentElement.dataset.themeSurfaces??'original',pageMaterial:[...root.querySelectorAll('[data-page-material]')].map(el=>el.getAttribute('data-page-material')).join('/'),workflowStage:root.querySelector('[data-workflow-stage]')?.getAttribute('data-workflow-stage')??'entry',viewport:innerWidth+'x'+innerHeight,elements:[...elements.values()],occurrenceInventory});
      return occurrenceInventory;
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
