import { describe, it, expect } from 'vitest';
import { scanJsx, scanCss } from './audit-ui.mjs';
const registry={sharedOwners:{'src/ui/primitives.tsx':'owner'},paintOwners:['src/ui/paint.css']};
describe('canonical UI inventory',()=>{
  it('audits conditional elements and does not certify a native child from its parent',()=>{
    const source = 'import { Surface, Action } from "../../ui/primitives"; export const Page=()=> <Surface material="paper">{true && <button className={styles.local}>raw</button>}<Action material="word">shared</Action><span>text</span></Surface>;';
    const nodes=scanJsx('src/features/example/Page.tsx',source,registry,new Set(['src/ui/primitives.tsx']));
    expect(nodes.map(n=>n.classification)).toEqual(['shared-call','unowned-control','shared-call','content-or-layout']);
  });
  it('does not treat a data marker or a forged component name as shared implementation',()=>{
    const source='const Action=()=>null; export const Page=()=> <div data-material-role="paper"><Action/><div role="button" onClick={()=>{}}/></div>;';
    expect(scanJsx('src/features/Page.tsx',source,registry).map(n=>n.classification)).toEqual(['raw-material-marker','expand-component','unowned-control']);
  });
  it('reports both feature-local paint and geometry, including media rules',()=>{
    const rules=scanCss('src/features/Page.module.css','.layout { display:grid; gap:1rem; } @media (max-width:640px) { .button { background:var(--quiet); border:0; } }',registry);
    expect(rules.map(r=>r.classification)).toEqual(['local-geometry-review','local-paint-review']);
    expect(rules[1].paint.map(r=>r.property)).toEqual(['background','border']);
  });
});

it('includes direct router links and dynamic element construction in the audit',()=>{
  const source='import { Link as RouterLink } from "react-router"; const X=()=> <RouterLink to="/x">x</RouterLink>; const Y=()=>createElement("button",{});';
  expect(scanJsx('src/features/Page.tsx',source,registry).map(n=>n.classification)).toEqual(['unowned-control','dynamic-element-review']);
});

it('finds inline paint on a shared callsite and explicit SVG presentation paint',()=>{
 const source='import { Action } from "../../ui/primitives"; const X=()=> <><Action style={{background:"red"}}/><svg><path stroke="red" d="M0 0"/></svg></>;';
 const nodes=scanJsx('src/features/example/Page.tsx',source,registry,new Set(['src/ui/primitives.tsx']));
 expect(nodes.find(n=>n.tag==='Action').additionalFindings).toContain('inline-style-review');
 expect(nodes.find(n=>n.tag==='path').additionalFindings).toContain('presentation-attribute-review');
});
it('includes pseudo-element paint and masks in the source inventory',()=>{
 const rules=scanCss('src/features/Page.module.css','.a::before { content:""; mask:url(icon.svg); background:red; text-decoration:underline; }',registry);
 expect(rules[0].paint.map(d=>d.property)).toEqual(['content','mask','background','text-decoration']);
});

it('resolves aliases and reexports to the implementation, not to the public barrel',async()=>{
 const {mkdtempSync,writeFileSync,rmSync}=await import('node:fs');
 const {tmpdir}=await import('node:os');
 const {join,relative}=await import('node:path');
 const {default:ts}=await import('typescript');
 const {createOwnerResolver}=await import('./audit-ui.mjs');
 const dir=mkdtempSync(join(tmpdir(),'allneeds-owner-'));
 try{
   const paths=['owner.tsx','local.tsx','barrel.ts','page.tsx'].map(p=>join(dir,p));
   const sources=['export const Action=()=> <button/>;','export const Impostor=()=> <button/>;','export {Action as Shared} from "./owner"; export {Impostor as FakeShared} from "./local";','import {Shared as A,FakeShared as B} from "./barrel"; export const Page=()=> <><A/><B/></>;'];
   paths.forEach((p,i)=>writeFileSync(p,sources[i]));
   const program=ts.createProgram(paths,{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,moduleResolution:ts.ModuleResolutionKind.Bundler,jsx:ts.JsxEmit.Preserve,skipLibCheck:true,noEmit:true,types:[]});
   const owner=relative(process.cwd(),paths[0]).replaceAll('\\','/');
   const reg={sharedOwners:{[owner]:'real owner'},paintOwners:[]};
   const nodes=scanJsx(paths[3],sources[3],reg,new Set(),{source:program.getSourceFile(paths[3]),resolveOwner:createOwnerResolver(program,reg)});
   expect(nodes.find(n=>n.tag==='A').owner).toBe(owner);
   expect(nodes.find(n=>n.tag==='B').classification).toBe('expand-component');
   const detailed=scanJsx(paths[3],sources[3],reg,new Set(),{source:program.getSourceFile(paths[3]),resolveOwner:createOwnerResolver(program,reg,{details:true})});
   expect(detailed.find(n=>n.tag==='A').ownerExport).toBe('Action');
   expect(detailed.find(n=>n.tag==='B').ownerExport).toBeNull();
 }finally{rmSync(dir,{recursive:true,force:true});}
});

it('parses nested declarations, data URLs, quoted semicolons and important flags',()=>{
 const css='@media (min-width:300px) { .a { background-image:url("data:image/svg+xml;utf8,<svg>{}</svg>"); color:red !important; &::before { content:"x;y"; border:1px solid blue; } } } @font-face {font-family:"test";src:url(test.woff2)}';
 const rules=scanCss('src/features/Page.module.css',css,registry);
 expect(rules).toHaveLength(3);
 expect(rules[0].declarations[0].value).toContain('svg+xml;utf8');
 expect(rules[0].declarations[1].important).toBe(true);
 expect(rules[1].context).toEqual(['@media (min-width:300px)','.a']);
 expect(rules[1].declarations[0].value).toBe('"x;y"');
 expect(rules[2].selector).toBe('@font-face ');
});
it('records literal color review even inside a registered paint owner',()=>{
 const [rule]=scanCss('src/ui/paint.css','.button { background:var(--action); color:#fff; border:1px solid currentColor; }',registry);
 expect(rule.classification).toBe('shared-paint-owner');
 expect(rule.additionalFindings).toContain('shared-literal-review');
 expect(rule.literalColors.map(d=>d.property)).toEqual(['color']);
});

it('finds forwarded prop spreads, aliased createElement and imperative DOM/paint mutations',()=>{
 const source='import {createElement as h} from "react"; const X=()=> <button {...props}/>; h("button",{}); document.createElementNS("svg","path"); node.style.setProperty("--color","red"); node.setAttribute("style","color:red"); node.innerHTML="<button/>";';
 const nodes=scanJsx('src/features/Page.tsx',source,registry);
 expect(nodes.find(n=>n.tag==='button').additionalFindings).toContain('spread-prop-review');
 expect(nodes.find(n=>n.tag==='h').classification).toBe('dynamic-element-review');
 expect(nodes.filter(n=>n.classification==='imperative-dom-review')).toHaveLength(2);
 expect(nodes.filter(n=>n.classification==='imperative-paint-review')).toHaveLength(2);
});
it('scans non-JSX TypeScript for runtime paint writes',()=>{
 const nodes=scanJsx('src/features/theme.ts','root.style.setProperty("--action","red"); root.style.color="red";',registry);
 expect(nodes.map(n=>n.classification)).toEqual(['imperative-paint-review','imperative-paint-review']);
});

it('flags raw HTML even inside a registered renderer',()=>{
 const source='const X=()=> <div dangerouslySetInnerHTML={{__html:markup}}/>';
 for(const path of ['src/features/Page.tsx','src/ui/primitives.tsx']){
   const [node]=scanJsx(path,source,registry);
   expect(node.additionalFindings).toContain('imperative-dom-review');
   expect(node.rawHtml).toContain('markup');
 }
});

it('detects CSSOM, class list, compound assignments and dynamic presentation attributes',()=>{
 const source='node.classList.toggle("override"); sheet.insertRule(".x{color:red}"); sheet.replaceSync(".x{color:red}"); node.style.cssText += ";color:red"; document.adoptedStyleSheets = [sheet]; node.setAttribute(name, value); node.setAttributeNS(null,"stroke-width","3"); node.toggleAttribute("data-ui-owner"); node.setAttribute("aria-label","name"); node.setAttribute("title","hint"); node.setAttribute("data-note","example");';
 const nodes=scanJsx('src/features/Page.tsx',source,registry);
 expect(nodes.map(n=>n.tag)).toEqual(['node.classList.toggle','sheet.insertRule','sheet.replaceSync','node.style.cssText','document.adoptedStyleSheets','node.setAttribute','node.setAttributeNS','node.toggleAttribute']);
 expect(nodes.every(n=>n.classification==='imperative-paint-review')).toBe(true);
});

it('records additional DOM creation and replacement paths',()=>{
 const source='node.insertAdjacentElement("beforeend",child); node.replaceChild(child,old); node.insertBefore(child,old); node.cloneNode(true); range.createContextualFragment(markup); parser.parseFromString(markup,"text/html");';
 const nodes=scanJsx('src/features/Page.tsx',source,registry);
 expect(nodes).toHaveLength(6);
 expect(nodes.every(n=>n.classification==='imperative-dom-review')).toBe(true);
});

it('accepts feature layout and rejects direct and indirect screen paint', async () => {
  const { reviewReason } = await import('./audit-ui.mjs');
  const filename = 'src/features/example/page.module.css';
  const rules = scanCss(filename, '.row { text-align:start; gap:1rem } .key { --primary:#999; } .item:hover { background:var(--quiet) !important }', registry);
  expect(reviewReason(rules[0], registry)).toBeTruthy();
  expect(reviewReason(rules[1], registry)).toBeUndefined();
  expect(reviewReason(rules[2], registry)).toBeUndefined();
});
