import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { OccurrenceInventory } from '../e2e/uiAuditCapture';

const registry=JSON.parse(readFileSync('src/ui/roles.json','utf8')) as {paintOwners:string[];sharedOwners:Record<string,string>};
const marker='--allneeds-audit-origin';
const paint=/^(?:background(?:-.+)?|color|border(?:-.+)?|box-shadow|text-shadow|filter|backdrop-filter|opacity|font(?:-.+)?|letter-spacing|text-transform|outline(?:-.+)?|fill(?:-.+)?|stroke(?:-.+)?|accent-color|appearance|mask(?:-.+)?|-webkit-mask(?:-.+)?|text-decoration(?:-.+)?|text-emphasis(?:-.+)?|clip-path|mix-blend-mode|visibility|content)$/;

type Range={startLine:number;startColumn:number;endLine:number;endColumn:number};
type Property={name:string;value:string;important?:boolean;disabled?:boolean;parsedOk?:boolean;implicit?:boolean;range?:Range;longhandProperties?:Property[]};
type Style={styleSheetId?:string;range?:Range;cssProperties:Property[]};
type Match={matchingSelectors:number[];rule:{origin:string;styleSheetId?:string;selectorList:{text:string;selectors:{text:string}[]};style:Style}};
type Pseudo={pseudoType:string;pseudoIdentifier?:string;matches:Match[]};
type Inherited={inlineStyle?:Style;matchedCSSRules?:Match[]};
type Matched={inlineStyle?:Style;attributesStyle?:Style;matchedCSSRules?:Match[];pseudoElements?:Pseudo[];inherited?:Inherited[];inheritedPseudoElements?:{pseudoElements:Pseudo[]}[]};
type Scope='element'|'pseudo'|'inherited'|'inherited-pseudo';
type Origin='shared'|'local'|'browser'|'unmapped';
type Declaration={name:string;value:string;important:boolean;implicit:boolean;range:Range|null;longhands:{name:string;value:string}[]};
export type CascadeEntry={scope:Scope;ancestorDepth:number;sourceElementPath:string|null;pseudo:string|null;kind:'rule'|'inline'|'attribute';origin:Origin;source:string|null;protocolOrigin:string|null;selector:string|null;matchingSelectors:string[];stylesheetId:string|null;range:Range|null;declarations:Declaration[]};
export type CascadeTarget={ordinal:number;domPath:string;tag:string;source:string|null;callsite:string|null;owner:string|null;entries:CascadeEntry[];computed:Record<string,string>};
export type CascadeReport={status:'captured'|'unsupported';reason:string|null;route:string;selector:string;totalTargets:number|null;omittedTargets:number|null;targets:CascadeTarget[]};

/** Browser-matched declaration inventory, complementary to causal CSSOM removal.
 * CDP supplies the matched selectors and authored declarations, even when their
 * values coincide with the underlying shared paint. Do not infer cascade winners
 * from protocol array order: inheritance, layers, shorthands and variables matter.
 * All matched paint in shared files remains visible for owner/context review.
 * No text nodes, field values, or accessible names are collected.
 */
export async function captureMatchedPaint(page:Page,selector:string,options:{maxTargets?:number}={}):Promise<CascadeReport>{
  const route=new URL(page.url()).pathname;
  const maxTargets=options.maxTargets??40;
  if(!Number.isInteger(maxTargets)||maxTargets<1)throw new Error('maxTargets must be a positive integer');
  if(page.context().browser()?.browserType().name()!=='chromium')return {status:'unsupported',reason:'CSS.getMatchedStylesForNode requires Chromium CDP; use the portable CSSOM probe and report this gap.',route,selector,totalTargets:null,omittedTargets:null,targets:[]};
  const session=await page.context().newCDPSession(page);
  try{
    await session.send('DOM.enable');
    await session.send('CSS.enable');
    // Obtain structural addresses from the same protocol document that
    // supplies matched CSS. No user text or runtime element IDs are emitted.
    const {root}=await session.send('DOM.getDocument',{depth:-1});
    type ProtocolNode={nodeId:number;nodeType:number;localName:string;attributes?:string[];children?:ProtocolNode[]};
    type Address={path:string;parent:Address|null;attrs:Map<string,string>};
    const addresses=new Map<number,Address>();
    const walk=(node:ProtocolNode,parent:Address|null,index:number)=>{
      let current=parent;
      if(node.nodeType===1){
        const attrs=new Map<string,string>();
        for(let i=0;i<(node.attributes?.length??0);i+=2)attrs.set(node.attributes![i]!,node.attributes![i+1]!);
        const part=node.localName+':nth-child('+index+')';
        current={path:parent?parent.path+'>'+part:part,parent,attrs};
        addresses.set(node.nodeId,current);
      }
      let elementIndex=0;
      for(const child of node.children??[]){
        if(child.nodeType===1)elementIndex++;
        walk(child,current,elementIndex);
      }
    };
    walk(root as ProtocolNode,null,1);
    const {nodeIds}=await session.send('DOM.querySelectorAll',{nodeId:root.nodeId,selector});
    const targets:CascadeTarget[]=[];
    for(const [ordinal,nodeId] of nodeIds.slice(0,maxTargets).entries()){
      const address=addresses.get(nodeId);
      if(!address)throw Error('DOM changed between protocol document and matched-style query');
      const {node}=await session.send('DOM.describeNode',{nodeId,depth:0});
      const attrs=new Map<string,string>();
      for(let i=0;i<(node.attributes?.length??0);i+=2)attrs.set(node.attributes![i],node.attributes![i+1]);
      const source=attrs.get('data-ui-source')??null;
      const callsite=attrs.get('data-ui-callsite')??null;
      const owner=attrs.get('data-ui-owner')??null;
      const matched=await session.send('CSS.getMatchedStylesForNode',{nodeId}) as unknown as Matched;
      const entries:CascadeEntry[]=[];
      const add=(style:Style|undefined,scope:Scope,ancestorDepth:number,pseudo:string|null,kind:CascadeEntry['kind'],match?:Match)=>{
        if(!style)return;
        const declarations=style.cssProperties.filter(p=>p.name!==marker&&!p.disabled&&p.parsedOk!==false&&(paint.test(p.name)||p.name.startsWith('--'))).map(p=>({name:p.name,value:p.value,important:p.important===true,implicit:p.implicit===true,range:p.range??null,longhands:(p.longhandProperties??[]).map(x=>({name:x.name,value:x.value}))}));
        if(!declarations.length)return;
        let sourceAddress:Address|null=address;
        for(let i=0;i<ancestorDepth&&sourceAddress;i++)sourceAddress=sourceAddress.parent;
        let originSource:string|null=null;
        if(match){
          const raw=style.cssProperties.find(p=>p.name===marker&&!p.disabled&&p.parsedOk!==false)?.value;
          if(raw)try{const value=JSON.parse(raw);if(typeof value==='string')originSource=value;}catch{/* unmapped, not trusted */}
        }else if(sourceAddress)originSource=sourceAddress.attrs.get('data-ui-callsite')??sourceAddress.attrs.get('data-ui-source')??null;
        const path=originSource?.replace(/:\d+(?::\d+)?$/,'')??null;
        const protocolOrigin=match?.rule.origin??null;
        const origin:Origin=protocolOrigin==='user-agent'?'browser':!path?'unmapped':(kind==='rule'?registry.paintOwners.includes(path):Object.hasOwn(registry.sharedOwners,path))?'shared':'local';
        entries.push({scope,ancestorDepth,sourceElementPath:sourceAddress?.path??null,pseudo,kind,origin,source:originSource,protocolOrigin,selector:match?.rule.selectorList.text??null,matchingSelectors:match?.matchingSelectors.map(i=>match.rule.selectorList.selectors[i]?.text??'')??[],stylesheetId:style.styleSheetId??match?.rule.styleSheetId??null,range:style.range??null,declarations});
      };
      const rules=(matches:Match[]|undefined,scope:Scope,depth:number,pseudo:string|null)=>{for(const match of matches??[])add(match.rule.style,scope,depth,pseudo,'rule',match);};
      const pseudos=(items:Pseudo[]|undefined,scope:Scope,depth:number)=>{for(const p of items??[])rules(p.matches,scope,depth,p.pseudoType+(p.pseudoIdentifier?':'+p.pseudoIdentifier:''));};
      rules(matched.matchedCSSRules,'element',0,null);
      add(matched.inlineStyle,'element',0,null,'inline');
      add(matched.attributesStyle,'element',0,null,'attribute');
      pseudos(matched.pseudoElements,'pseudo',0);
      for(const [i,ancestor] of (matched.inherited??[]).entries()){
        rules(ancestor.matchedCSSRules,'inherited',i+1,null);
        add(ancestor.inlineStyle,'inherited',i+1,null,'inline');
      }
      for(const [i,ancestor] of (matched.inheritedPseudoElements??[]).entries())pseudos(ancestor.pseudoElements,'inherited-pseudo',i+1);
      const {computedStyle}=await session.send('CSS.getComputedStyleForNode',{nodeId});
      const computed=Object.fromEntries(computedStyle.filter(p=>paint.test(p.name)).map(p=>[p.name,p.value]));
      targets.push({ordinal,domPath:address.path,tag:node.localName,source,callsite,owner,entries,computed});
    }
    return {status:'captured',reason:null,route,selector,totalTargets:nodeIds.length,omittedTargets:Math.max(0,nodeIds.length-maxTargets),targets};
  }finally{await session.detach();}
}

/** A shared-looking owner label does not certify its cascade. Join every
 * occurrence by structural identity, and make all omissions and mismatched
 * computed observations explicit. Matched declarations are candidates,
 * including losing rules; this is not a winning-declaration proof. */
export function joinOccurrenceCascade(inventory:OccurrenceInventory,report:CascadeReport){
 const byPath=new Map(report.targets.map(target=>[target.domPath,target]));
 const seen=new Set<string>();
 const missing:string[]=[],identityMismatches:string[]=[],computedMismatches:{path:string;property:string;snapshot:string;protocol:string}[]=[];
 const rows=[];
 for(const occurrence of inventory.occurrences){
   const path=String(occurrence.domPath);
   const target=byPath.get(path);
   if(!target){missing.push(path);continue;}
   seen.add(path);
   if(target.tag!==occurrence.tag||target.source!==occurrence.source||target.callsite!==occurrence.callsite||target.owner!==occurrence.owner||target.ordinal!==occurrence.ordinal)identityMismatches.push(path);
   const style=typeof occurrence.style==='number'?inventory.styles[occurrence.style]:undefined;
   if(style)for(const property of ['background-color','color','border-top-width','font-size','box-shadow','fill','stroke']){
     const index=inventory.paintProperties.indexOf(property);
     const protocol=target.computed[property],snapshot=style[index];
     if(index>=0&&protocol!==undefined&&snapshot!==undefined&&protocol!==snapshot)computedMismatches.push({path,property,snapshot,protocol});
   }
   const entries=target.entries;
   rows.push({ordinal:occurrence.ordinal,path,rendered:occurrence.rendered,owner:occurrence.owner,uiRole:occurrence.uiRole,
     localEntries:entries.filter(e=>e.origin==='local').length,sharedEntries:entries.filter(e=>e.origin==='shared').length,
     unmappedEntries:entries.filter(e=>e.origin==='unmapped').length,browserEntries:entries.filter(e=>e.origin==='browser').length,
     generatedPseudos:(occurrence.pseudos as {pseudo:string}[]).map(p=>({pseudo:p.pseudo,matchedEntries:entries.filter(e=>e.scope==='pseudo'&&e.pseudo===p.pseudo.slice(2)).length}))});
 }
 const extra=report.targets.filter(t=>!seen.has(t.domPath)).map(t=>t.domPath);
 const duplicatePaths=report.targets.length-byPath.size;
 const complete=report.status==='captured'&&report.omittedTargets===0&&missing.length===0&&extra.length===0&&duplicatePaths===0&&identityMismatches.length===0&&rows.length===inventory.elementCount;
 return {status:report.status==='unsupported'?'unsupported':complete?'joined':'incomplete',reason:report.reason,
   occurrenceCount:inventory.elementCount,matchedCount:report.targets.length,omittedTargets:report.omittedTargets,
   missing,extra,duplicatePaths,identityMismatches,computedMismatches,
   visibleWithLocalCandidates:rows.filter(r=>r.rendered&&r.localEntries>0).length,
   visibleWithUnmappedCandidates:rows.filter(r=>r.rendered&&r.unmappedEntries>0).length,
   visibleWithoutAuthorCandidates:rows.filter(r=>r.rendered&&!r.localEntries&&!r.sharedEntries&&!r.unmappedEntries).length,
   limitation:'Matches include losing declarations, inherited candidates and browser styles. Generated pseudo paint and computed serialization differences need review. Neither joined identity nor a shared source implies the final winning declaration is authorized.',
   rows};
}
