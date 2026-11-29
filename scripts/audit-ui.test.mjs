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
