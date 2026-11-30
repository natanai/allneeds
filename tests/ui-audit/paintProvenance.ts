import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
const registry=JSON.parse(readFileSync('src/ui/roles.json','utf8')) as {paintOwners:string[];sharedOwners:Record<string,string>};

export type PaintChange={target:string;targetOrdinal:number;domPath:string;role:string|null;material:string|null;pageMaterial:string|null;source:string|null;callsite:string|null;pseudo:string;property:string;before:string;after:string};
export type PaintContribution={origin:string|null;ownership:'shared'|'local'|'unmapped';selector:string;kind:'rule'|'inline'|'attribute';properties:string[];changes:PaintChange[];declarationEffects:{property:string;changes:PaintChange[]}[]};
export type PaintPerturbation={origin:string|null;ownership:'shared'|'local'|'unmapped';selector:string;kind:'rule'|'inline';property:string;original:string;priority:string;removalEffects:PaintChange[];alternatives:{value:string;changes:PaintChange[]}[]};
export type PaintTarget={targetOrdinal:number;domPath:string;tag:string;owner:string|null;role:string|null;source:string|null;callsite:string|null};
export type PaintReport={route:string;targets:PaintTarget[];targetCount:number;surfaceCount:number;rulesExamined:number;rulesPerturbed:number;sharedRules:number;sharedRulesProbed:number;sharedScopeRequested:boolean;unmappedRules:number;unreadableSheets:number;unstableTargets:number;contributions:PaintContribution[];perturbationRequested:boolean;perturbationAttempts:number;perturbationSkipped:number;perturbations:PaintPerturbation[]};

/**
 * Counterfactual CSSOM audit. Remove one authored paint block at a time,
 * observe the browser's actual cascade (including inheritance and pseudos),
 * then restore exactly the original CSS text. Never infer winners from
 * selector specificity or from the presence of a shared component marker.
 * This detects causal effects, not same-value redundant declarations.
 * The source audit must independently reject those. Transitions/animations
 * are frozen during this probe and require their own behavioral test.
 */
export async function probePaint(page:Page,targetSelector='*',options:{declarations?:boolean;perturbDirectPaint?:boolean;includeShared?:boolean}={}):Promise<PaintReport> {
  return page.evaluate(({targetSelector,paintOwners,sharedOwners,declarations,perturbDirectPaint,includeShared})=>{
    const paint=/^(?:background(?:-.+)?|color|border(?:-.+)?|box-shadow|text-shadow|filter|backdrop-filter|opacity|font(?:-.+)?|letter-spacing|text-transform|outline(?:-.+)?|fill(?:-.+)?|stroke(?:-.+)?|accent-color|appearance|mask(?:-.+)?|-webkit-mask(?:-.+)?|text-decoration(?:-.+)?|text-emphasis(?:-.+)?|clip-path|mix-blend-mode|visibility|content)$/;
    const properties=['background-color','background-image','color','border-top-color','border-right-color','border-bottom-color','border-left-color','border-top-width','border-right-width','border-bottom-width','border-left-width','border-top-style','border-right-style','border-bottom-style','border-left-style','border-top-left-radius','border-top-right-radius','border-bottom-left-radius','border-bottom-right-radius','box-shadow','text-shadow','filter','backdrop-filter','opacity','font-family','font-size','font-weight','font-style','line-height','letter-spacing','text-transform','outline-color','outline-width','outline-style','fill','stroke','stroke-width','fill-opacity','stroke-opacity','stroke-dasharray','accent-color','appearance','mask-image','clip-path','mix-blend-mode','visibility','content','text-decoration-line','text-decoration-color','text-decoration-thickness'];
    // Only direct, unambiguous longhands with valid contrasting values.
    // Never substitute custom variables, shorthands, or CSS-wide keywords:
    // their dependency graphs and fallback semantics need separate proofs.
    const alternativesFor=(p:string):string[]|undefined=>{
      if(/^(?:background-color|color|border-(?:top|right|bottom|left)-color|outline-color|text-decoration-color|fill|stroke)$/.test(p))return ['rgb(17, 113, 231)','rgb(237, 67, 119)'];
      if(p==='font-family')return ['monospace','serif'];
      if(p==='font-weight')return ['300','800'];
      if(p==='font-style')return ['normal','italic'];
      if(p==='opacity')return ['0.23','0.79'];
      if(p==='box-shadow'||p==='text-shadow')return ['1px 2px 3px rgb(17, 113, 231)','3px 1px 2px rgb(237, 67, 119)'];
      if(p==='letter-spacing')return ['1.7px','3.1px'];
      return undefined;
    };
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
    const targetOrdinal=new Map(targets.map((el,index)=>[el,index]));
    // A snapshot-local structural address distinguishes repeated component
    // occurrences without collecting user content, text or element IDs.
    const domPath=(el:Element)=>{
      const parts:string[]=[];
      for(let node:Element|null=el;node;node=node.parentElement){
        const siblings=node.parentElement?.children;
        const index=siblings?Array.prototype.indexOf.call(siblings,node)+1:1;
        parts.push(node.localName+':nth-child('+index+')');
      }
      return parts.reverse().join('>');
    };
    const targetIdentity=new Map(targets.map(el=>[el,{targetOrdinal:targetOrdinal.get(el)!,domPath:domPath(el),role:el.getAttribute('data-ui-role'),material:el.getAttribute('data-material-role'),pageMaterial:el.closest('[data-page-material]')?.getAttribute('data-page-material')??null}]));
    const surfaces=targets.flatMap(el=>[{el,pseudo:''},{el,pseudo:'::before'},{el,pseudo:'::after'},...(el.matches('input,textarea')?[{el,pseudo:'::placeholder'}]:[]),...(el.matches('li')?[{el,pseudo:'::marker'}]:[])]);
    const allIndices=surfaces.map((_,i)=>i);
    const sample=(indices=allIndices)=>indices.map(i=>{const {el,pseudo}=surfaces[i];const style=getComputedStyle(el,pseudo||null);return properties.map(p=>style.getPropertyValue(p));});
    const baseline=sample();
    const contributions:PaintContribution[]=[];
    const perturbations:PaintPerturbation[]=[];
    let perturbationAttempts=0,perturbationSkipped=0;
    let rulesExamined=0,rulesPerturbed=0,sharedRules=0,sharedRulesProbed=0,unmappedRules=0,unreadableSheets=0,unstableTargets=0;
    const compare=(next:string[][],indices=allIndices)=>{const changes:PaintChange[]=[];next.forEach((row,localIndex)=>row.forEach((value,j)=>{
      const i=indices[localIndex];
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
      changes.push({target:label(el),...targetIdentity.get(el)!,source:el.getAttribute('data-ui-source'),callsite:el.getAttribute('data-ui-callsite'),pseudo,property:properties[j],before:baseline[i][j],after:value});
    }));return changes;};
    const check=(origin:string|null,selector:string,kind:PaintContribution['kind'],props:string[],remove:(props:string[])=>void,restore:()=>void,indices=allIndices,style?:CSSStyleDeclaration)=>{
      if(!props.length||!indices.length)return;
      const ownership=origin===null?'unmapped':isShared(origin,kind==='rule'?paintOwners:sharedOwners)?'shared':'local';
      if(kind==='rule'){rulesPerturbed++;if(ownership==='shared')sharedRulesProbed++;}
      let changes:PaintChange[]=[];
      try {remove(props);changes=compare(sample(indices),indices);}
      finally {restore();}
      // Removal cannot distinguish a winning declaration from an identical
      // fallback. Preserve its authored priority and perturb only its value;
      // record the browser's response, including a no-effect removal.
      // A variable/keyword value or overlapping shorthand is intentionally
      // not certified by this experiment. It is evidence, not a cascade solver.
      if(perturbDirectPaint&&style&&kind!=='attribute')for(const property of props){
        const alternatives=alternativesFor(property);
        const original=style.getPropertyValue(property);
        const priority=style.getPropertyPriority(property);
        if(!alternatives||!original||/\b(?:var|env|attr)\s*\(|^(?:inherit|initial|unset|revert(?:-layer)?)$/i.test(original.trim())){
          perturbationSkipped++;continue;
        }
        perturbationAttempts++;
        let removalEffects:PaintChange[]=[];
        try {remove([property]);removalEffects=compare(sample(indices),indices);}
        finally {restore();}
        const effects:PaintPerturbation['alternatives']=[];
        for(const value of alternatives){
          try {style.setProperty(property,value,priority);effects.push({value,changes:compare(sample(indices),indices)});}
          finally {restore();}
        }
        if(effects.some(effect=>effect.changes.length))perturbations.push({origin,ownership,selector,kind,property,original,priority,removalEffects,alternatives:effects});
      }
      if(!changes.length)return;
      const declarationEffects:PaintContribution['declarationEffects']=[];
      if(declarations)for(const property of props){
        try {remove([property]);const effect=compare(sample(indices),indices);if(effect.length)declarationEffects.push({property,changes:effect});}
        finally {restore();}
      }
      contributions.push({origin,ownership,selector,kind,properties:props,changes,declarationEffects});
    };
    // A rule's direct or inherited paint can affect the matched element and
    // descendants. For the pilot, avoid re-reading unrelated target subtrees.
    // Unknown/unsupported selectors fall back to all targets. This is an
    // optimization for authored paint, not proof of indirect layout effects.
    const affectedBy=(selector:string)=>{
      try{
        const base=selector.replace(/::(?:before|after|marker|placeholder)\b/g,'');
        if(base.includes('::')||base.includes('&'))return allIndices;
        const matches=[...document.querySelectorAll(base)];
        if(!matches.length)return [];
        return allIndices.filter(i=>matches.some(el=>el.contains(surfaces[i].el)));
      }catch{return allIndices;}
    };
    try {
      const visit=(rules:CSSRuleList)=>{
        for(const rule of Array.from(rules)){
          if(rule instanceof CSSStyleRule){
            const raw=rule.style.getPropertyValue(marker).trim();
            let origin:string|null=null;
            try {if(raw)origin=JSON.parse(raw);}catch{}
            if(isShared(origin,paintOwners)){sharedRules++;if(!includeShared)continue;}
            const props=cssProps(rule.style);
            if(!props.length)continue;
            rulesExamined++;
            if(!origin)unmappedRules++;
            const original=rule.style.cssText;
            check(origin,rule.selectorText,'rule',props,selected=>selected.forEach(p=>rule.style.removeProperty(p)),()=>{rule.style.cssText=original;},affectedBy(rule.selectorText),rule.style);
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
        if(isShared(origin,sharedOwners)&&!includeShared)continue; // explicitly unexamined when not requested
        if(el instanceof HTMLElement||el instanceof SVGElement){
          const props=cssProps(el.style),original=el.style.cssText;
          check(origin,label(el),'inline',props,selected=>selected.forEach(p=>el.style.removeProperty(p)),()=>{el.style.cssText=original;},allIndices.filter(i=>el.contains(surfaces[i].el)),el.style);
        }
        const attributes=el.getAttributeNames().filter(p=>paint.test(p)&&p!=='style');
        const original=attributes.map(p=>[p,el.getAttribute(p)!] as const);
        check(origin,label(el),'attribute',attributes,selected=>selected.forEach(p=>el.removeAttribute(p)),()=>original.forEach(([p,v])=>el.setAttribute(p,v)),allIndices.filter(i=>el.contains(surfaces[i].el)));
      }
      unstableTargets=compare(sample()).length;
      return {route:location.pathname,targets:targets.map(el=>({targetOrdinal:targetOrdinal.get(el)!,domPath:domPath(el),tag:el.localName,owner:el.getAttribute('data-ui-owner'),role:el.getAttribute('data-ui-role'),source:el.getAttribute('data-ui-source'),callsite:el.getAttribute('data-ui-callsite')})),targetCount:targets.length,surfaceCount:surfaces.length,rulesExamined,rulesPerturbed,sharedRules,sharedRulesProbed,sharedScopeRequested:includeShared,unmappedRules,unreadableSheets,unstableTargets,contributions,perturbationRequested:perturbDirectPaint,perturbationAttempts,perturbationSkipped,perturbations};
    } finally {freeze.remove();}
  },{targetSelector,paintOwners:registry.paintOwners,sharedOwners:Object.keys(registry.sharedOwners),declarations:options.declarations??false,perturbDirectPaint:options.perturbDirectPaint??false,includeShared:options.includeShared??false});
}
export function assertNoUnauthorizedPaint(report:PaintReport) {
  if(!report.targetCount||report.unmappedRules||report.unreadableSheets||report.unstableTargets||report.contributions.length||report.perturbations.length)
    throw new Error('Paint provenance incomplete or unauthorized: '+JSON.stringify({targets:report.targetCount,unmapped:report.unmappedRules,unreadable:report.unreadableSheets,unstable:report.unstableTargets,contributions:report.contributions.length,perturbations:report.perturbations.length}));
}
