import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
const registry=JSON.parse(readFileSync('src/ui/roles.json','utf8')) as {paintOwners:string[];sharedOwners:Record<string,string>};

export type PaintChange={target:string;source:string|null;callsite:string|null;pseudo:string;property:string;before:string;after:string};
export type PaintContribution={origin:string|null;selector:string;kind:'rule'|'inline'|'attribute';properties:string[];changes:PaintChange[]};
export type PaintReport={route:string;targetCount:number;surfaceCount:number;rulesExamined:number;sharedRules:number;unmappedRules:number;unreadableSheets:number;unstableTargets:number;contributions:PaintContribution[]};

/**
 * Counterfactual CSSOM audit. Remove one authored paint block at a time,
 * observe the browser's actual cascade (including inheritance and pseudos),
 * then restore exactly the original CSS text. Never infer winners from
 * selector specificity or from the presence of a shared component marker.
 * This detects causal effects, not same-value redundant declarations.
 * The source audit must independently reject those. Transitions/animations
 * are frozen during this probe and require their own behavioral test.
 */
export async function probePaint(page:Page,targetSelector='*'):Promise<PaintReport> {
  return page.evaluate(({targetSelector,paintOwners,sharedOwners})=>{
    const paint=/^(?:background(?:-.+)?|color|border(?:-.+)?|box-shadow|text-shadow|filter|backdrop-filter|opacity|font(?:-.+)?|letter-spacing|text-transform|outline(?:-.+)?|fill(?:-.+)?|stroke(?:-.+)?|accent-color|appearance|mask(?:-.+)?|-webkit-mask(?:-.+)?|text-decoration(?:-.+)?|text-emphasis(?:-.+)?|clip-path|mix-blend-mode|visibility|content)$/;
    const properties=['background-color','background-image','color','border-top-color','border-right-color','border-bottom-color','border-left-color','border-top-width','border-right-width','border-bottom-width','border-left-width','border-top-style','border-right-style','border-bottom-style','border-left-style','border-top-left-radius','border-top-right-radius','border-bottom-left-radius','border-bottom-right-radius','box-shadow','text-shadow','filter','backdrop-filter','opacity','font-family','font-size','font-weight','font-style','letter-spacing','text-transform','outline-color','outline-width','outline-style','fill','stroke','stroke-width','fill-opacity','stroke-opacity','stroke-dasharray','accent-color','appearance','mask-image','clip-path','mix-blend-mode','visibility','content','text-decoration-line','text-decoration-color','text-decoration-thickness'];
    const marker='--allneeds-audit-origin';
    const pathOf=(origin:string|null)=>origin?.replace(/:\d+(?::\d+)?$/,'')??null;
    const isShared=(origin:string|null,owners:string[])=>{const path=pathOf(origin);return !!path&&owners.includes(path);};
    const cssProps=(style:CSSStyleDeclaration)=>Array.from(style).filter(p=>p!==marker&&(paint.test(p)||p.startsWith('--')));
    const label=(el:Element)=>el.localName+(el.getAttribute('data-ui-owner')?':'+el.getAttribute('data-ui-owner'):'')+(el.getAttribute('data-ui-role')?':'+el.getAttribute('data-ui-role'):'');
    // Freeze only motion; never set any material color, font, border or shadow.
    const freeze=document.createElement('style');
    freeze.textContent='*,*::before,*::after,*::marker{transition:none!important;animation:none!important}';
    document.head.append(freeze);
    const targets=[...document.querySelectorAll(targetSelector)];
    const surfaces=targets.flatMap(el=>[{el,pseudo:''},{el,pseudo:'::before'},{el,pseudo:'::after'},...(el.matches('input,textarea')?[{el,pseudo:'::placeholder'}]:[]),...(el.matches('li')?[{el,pseudo:'::marker'}]:[])]);
    const sample=()=>surfaces.map(({el,pseudo})=>{const style=getComputedStyle(el,pseudo||null);return properties.map(p=>style.getPropertyValue(p));});
    const baseline=sample();
    const contributions:PaintContribution[]=[];
    let rulesExamined=0,sharedRules=0,unmappedRules=0,unreadableSheets=0,unstableTargets=0;
    const compare=(next:string[][])=>{const changes:PaintChange[]=[];next.forEach((row,i)=>row.forEach((value,j)=>{
      if(value===baseline[i][j])return;
      // A nonexistent ::before/::after is not painted. Include a newly
      // generated or removed pseudo, but do not count invisible pseudo ink.
      const pseudo=surfaces[i].pseudo;
      if(pseudo==='::before'||pseudo==='::after'){
        const content=properties.indexOf('content');
        const absent=(v:string)=>v==='none'||v==='normal';
        if(absent(row[content])&&absent(baseline[i][content]))return;
      }
      const {el}=surfaces[i];
      changes.push({target:label(el),source:el.getAttribute('data-ui-source'),callsite:el.getAttribute('data-ui-callsite'),pseudo,property:properties[j],before:baseline[i][j],after:value});
    }));return changes;};
    const check=(origin:string|null,selector:string,kind:PaintContribution['kind'],props:string[],remove:()=>void,restore:()=>void)=>{
      if(!props.length)return;
      try {remove();const changes=compare(sample());if(changes.length)contributions.push({origin,selector,kind,properties:props,changes});}
      finally {restore();}
    };
    try {
      const visit=(rules:CSSRuleList)=>{
        for(const rule of Array.from(rules)){
          if(rule instanceof CSSStyleRule){
            const raw=rule.style.getPropertyValue(marker).trim();
            let origin:string|null=null;
            try {if(raw)origin=JSON.parse(raw);}catch{}
            if(isShared(origin,paintOwners)){sharedRules++;continue;}
            const props=cssProps(rule.style);
            if(!props.length)continue;
            rulesExamined++;
            if(!origin)unmappedRules++;
            const original=rule.style.cssText;
            check(origin,rule.selectorText,'rule',props,()=>props.forEach(p=>rule.style.removeProperty(p)),()=>{rule.style.cssText=original;});
          }else if('cssRules' in rule)visit((rule as CSSGroupingRule).cssRules);
        }
      };
      for(const sheet of Array.from(document.styleSheets)){
        if(sheet.ownerNode===freeze)continue;
        try {visit(sheet.cssRules);}catch{unreadableSheets++;}
      }
      // Check inline styles and SVG presentation attributes, including ancestors
      // of selected targets, because inheritance can create a hidden override.
      const candidates=new Set<Element>();
      for(const target of targets)for(let el:Element|null=target;el;el=el.parentElement)candidates.add(el);
      for(const el of candidates){
        const source=el.getAttribute('data-ui-source');
        const callsite=el.getAttribute('data-ui-callsite');
        const origin=callsite&&!isShared(callsite,sharedOwners)?callsite:source;
        if(isShared(origin,sharedOwners))continue; // known shared internals are a separate audit scope
        if(el instanceof HTMLElement||el instanceof SVGElement){
          const props=cssProps(el.style),original=el.style.cssText;
          check(origin,label(el),'inline',props,()=>props.forEach(p=>el.style.removeProperty(p)),()=>{el.style.cssText=original;});
        }
        const attributes=el.getAttributeNames().filter(p=>paint.test(p)&&p!=='style');
        const original=attributes.map(p=>[p,el.getAttribute(p)!] as const);
        check(origin,label(el),'attribute',attributes,()=>attributes.forEach(p=>el.removeAttribute(p)),()=>original.forEach(([p,v])=>el.setAttribute(p,v)));
      }
      unstableTargets=compare(sample()).length;
      return {route:location.pathname,targetCount:targets.length,surfaceCount:surfaces.length,rulesExamined,sharedRules,unmappedRules,unreadableSheets,unstableTargets,contributions};
    } finally {freeze.remove();}
  },{targetSelector,paintOwners:registry.paintOwners,sharedOwners:Object.keys(registry.sharedOwners)});
}
export function assertNoUnauthorizedPaint(report:PaintReport) {
  if(!report.targetCount||report.unmappedRules||report.unreadableSheets||report.unstableTargets||report.contributions.length)
    throw new Error('Paint provenance incomplete or unauthorized: '+JSON.stringify({targets:report.targetCount,unmapped:report.unmappedRules,unreadable:report.unreadableSheets,unstable:report.unstableTargets,contributions:report.contributions.length}));
}
