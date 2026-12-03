import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import ts from 'typescript';
import postcss from 'postcss';

const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
  const p = dir + '/' + entry.name;
  return entry.isDirectory() ? walk(p) : [p];
});
const controls = new Set(['button','input','textarea','select','summary','details','a','dialog','progress','meter','output']);
const interactiveRoles = new Set(['button','link','switch','radio','checkbox','slider','tab','menuitem','combobox','dialog','textbox','listbox']);
const paintProperty = /^(?:background(?:-.+)?|color|border(?:-.+)?|box-shadow|text-shadow|filter|backdrop-filter|opacity|font(?:-.+)?|letter-spacing|text-transform|outline(?:-.+)?|fill|stroke(?:-.+)?|accent-color|appearance|transition(?:-.+)?|animation(?:-.+)?|cursor|mask(?:-.+)?|-webkit-mask(?:-.+)?|text-decoration(?:-.+)?|text-emphasis(?:-.+)?|clip-path|mix-blend-mode|visibility|stroke|fill-opacity|content|line-height|text-wrap|white-space|text-align)$/;
const geometryProperty = /^(?:margin(?:-.+)?|padding(?:-.+)?|gap|row-gap|column-gap|width|min-width|max-width|height|min-height|max-height|transform|translate|scale|rotate|line-height|overflow(?:-.+)?)$/;

function location(source, pos) {
  const loc = source.getLineAndCharacterOfPosition(pos);
  return { line: loc.line + 1, column: loc.character + 1 };
}
function attrMap(attributes, source) {
  return Object.fromEntries(attributes.properties.filter(ts.isJsxAttribute).map(a => [a.name.getText(source), a.initializer ? a.initializer.getText(source) : true]));
}
function unquote(value) { return typeof value === 'string' ? value.replace(/^['"]|['"]$/g,'') : value; }
function resolveImport(path, specifier, files) {
  if (!specifier.startsWith('.')) return specifier;
  const name = resolve(dirname(path), specifier);
  for (const candidate of [name,name+'.tsx',name+'.ts',name+'/index.ts',name+'/index.tsx']) {
    const rel = relative(process.cwd(), candidate).replaceAll('\\','/');
    if (files.has(rel)) return rel;
  }
  return specifier;
}

/** Resolve aliases and barrel reexports to their actual implementation file.
 * A public barrel is not itself proof that the export is a registered owner. */
export function createOwnerResolver(program,registry,{details=false}={}) {
  const checker=program.getTypeChecker();
  const owners=new Set(Object.keys(registry.sharedOwners));
  return node=>{
    let symbol=checker.getSymbolAtLocation(node);
    if(symbol && (symbol.flags & ts.SymbolFlags.Alias)) symbol=checker.getAliasedSymbol(symbol);
    const declarations=symbol?.getDeclarations()??[];
    const paths=[...new Set(declarations.map(d=>relative(process.cwd(),d.getSourceFile().fileName).replaceAll('\\','/')))];
    const path=paths.length===1&&owners.has(paths[0])?paths[0]:null;
    return path?(details?{path,exportName:symbol.getName()}:path):null;
  };
}
export function scanJsx(path, content, registry, files = new Set(), analysis) {
  const source = analysis?.source ?? ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true, path.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
  const imports = new Map();
  const nodes = [];
  const shared = new Set(Object.keys(registry.sharedOwners));
  const api = new Set(['src/ui/index.ts','src/ui/primitives.tsx']);
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
    const target = resolveImport(path, statement.moduleSpecifier.text, files);
    const clause = statement.importClause;
    if (clause?.name) imports.set(clause.name.text,{target, name:'default'});
    if (clause?.namedBindings && ts.isNamedImports(clause.namedBindings)) {
      for (const element of clause.namedBindings.elements) imports.set(element.name.text,{target,name:element.propertyName?.text ?? element.name.text});
    }
    if (clause?.namedBindings && ts.isNamespaceImport(clause.namedBindings)) imports.set(clause.namedBindings.name.text,{target,name:'*'});
  }
  function visit(node) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(source);
      const attrs = attrMap(node.attributes, source);
      const imported = imports.get(tag.split('.')[0]);
      const native = /^[a-z]/.test(tag) && !tag.includes('.');
      const routerControl = imported?.target === 'react-router' && ['Link','NavLink'].includes(imported.name);
      const interactive = routerControl || controls.has(tag) || interactiveRoles.has(unquote(attrs.role)) || Object.keys(attrs).some(key => /^on(?:Click|Pointer|Mouse|Touch|Key|Drag|Drop|Change|Input)/.test(key));
      const directMarker = Object.keys(attrs).some(key => /^data-(?:material-role|material-controls|material-actions|ui-owner|ui-role)$/.test(key));
      const inline = attrs.style !== undefined;
      const resolvedOwner = analysis ? analysis.resolveOwner(node.tagName) : (api.has(imported?.target) || shared.has(imported?.target) ? imported.target : null);
      const importedOwner=typeof resolvedOwner==='object'&&resolvedOwner?resolvedOwner.path:resolvedOwner;
      const ownerExport=typeof resolvedOwner==='object'&&resolvedOwner?resolvedOwner.exportName:null;
      const internalNative=shared.has(path)&&(native||routerControl);
      const owner = importedOwner ?? (internalNative ? path : null);
      const classification = internalNative ? 'owner-internal' : !native ? (owner ? 'shared-call' : routerControl ? 'unowned-control' : directMarker ? 'raw-material-marker' : 'expand-component')
        : owner ? 'owner-internal'
        : interactive ? 'unowned-control'
        : directMarker ? 'raw-material-marker'
        : inline ? 'inline-style-review'
        : 'content-or-layout';
      const additionalFindings=[];
      if(!shared.has(path)&&node.attributes.properties.some(ts.isJsxSpreadAttribute))additionalFindings.push('spread-prop-review');
      // Raw HTML escapes the JSX inventory, including inside a shared owner.
      if(attrs.dangerouslySetInnerHTML!==undefined)additionalFindings.push('imperative-dom-review');
      // Shared callsites must not bypass the renderer through forwarded style or markers.
      if(!shared.has(path) && classification!=='inline-style-review' && inline) additionalFindings.push('inline-style-review');
      if(!shared.has(path) && classification!=='raw-material-marker' && directMarker) additionalFindings.push('raw-material-marker');
      // SVG paint is visible even without a stylesheet. Geometry is recorded separately.
      if(!shared.has(path) && Object.keys(attrs).some(k=>/^(?:fill|stroke|color|opacity|fillOpacity|strokeOpacity|strokeWidth|strokeDasharray|fontFamily|fontSize|fontWeight|textDecoration|filter|mask)$/.test(k))) additionalFindings.push('presentation-attribute-review');
      nodes.push({path,...location(source,node.getStart(source)),tag,classification,additionalFindings,owner,ownerExport,imported:imported?.target??null,material:attrs.material??attrs['data-material-role']??null,
        role:attrs.role??null,classes:attrs.className??null,inlineStyle:attrs.style??null,spread:node.attributes.properties.some(ts.isJsxSpreadAttribute),
        attributes:Object.keys(attrs),rawHtml:attrs.dangerouslySetInnerHTML??null,interactive,directMarker,visualAttributes:Object.fromEntries(Object.entries(attrs).filter(([name])=>['fill','stroke','color','opacity','width','height','strokeWidth','fillOpacity','strokeOpacity','strokeDasharray','fontFamily','fontSize','fontWeight','textDecoration','filter','mask'].includes(name)))});
    }
    // Imperative DOM paths are part of the UI too, including non-JSX .ts files.
    if (ts.isCallExpression(node)) {
      const name=node.expression.getText(source);
      const imported=imports.get(name);
      const reactElement=/^(?:React\.)?createElement$/.test(name)||(imported?.target==='react'&&imported.name==='createElement');
      const domElement=/\.(?:createElement|createElementNS|insertAdjacentHTML|insertAdjacentElement|appendChild|replaceChildren|replaceChild|insertBefore|cloneNode|createContextualFragment|parseFromString)$/.test(name)&&!reactElement;
      // Attribute names may be expressions. A dynamic attribute is an open
      // review candidate, not presumed nonvisual; literal semantic attributes
      // still stay outside the paint inventory.
      const attributeMethod=name.match(/\.(setAttribute|setAttributeNS|removeAttribute|removeAttributeNS|toggleAttribute)$/)?.[1];
      const attributeName=attributeMethod?node.arguments[attributeMethod.endsWith('NS')?1:0]:undefined;
      const attributeMutation=!!attributeMethod&&(!attributeName||!ts.isStringLiteralLike(attributeName)||/^(?:style$|class$|fill(?:-|$)|stroke(?:-|$)|color$|opacity$|font-|filter$|mask$|clip-path$|text-decoration$|data-(?:material-|ui-))/.test(attributeName.text));
      const styleMutation=/\.style\.(?:setProperty|removeProperty)$/.test(name);
      const classMutation=/\.classList\.(?:add|remove|toggle|replace)$/.test(name);
      const sheetMutation=/\.(?:insertRule|deleteRule|replaceSync|addRule|removeRule)$/.test(name);
      const role=reactElement?'dynamic-element-review':domElement?'imperative-dom-review':attributeMutation||styleMutation||classMutation||sheetMutation?'imperative-paint-review':null;
      if(role)nodes.push({path,...location(source,node.getStart(source)),tag:name,classification:reactElement&&shared.has(path)?'owner-internal':role,owner:shared.has(path)?path:null,material:null,classes:null,attributes:[],interactive:false,directMarker:false,expression:node.getText(source)});
    }
    if(ts.isBinaryExpression(node)&&node.operatorToken.kind>=ts.SyntaxKind.FirstAssignment&&node.operatorToken.kind<=ts.SyntaxKind.LastAssignment){
      const target=node.left.getText(source);
      if(/\.(?:innerHTML|outerHTML|className|adoptedStyleSheets|cssText)$|\.style(?:\.|\[)/.test(target))
        nodes.push({path,...location(source,node.getStart(source)),tag:target,classification:/\.(?:innerHTML|outerHTML)$/.test(target)?'imperative-dom-review':'imperative-paint-review',owner:shared.has(path)?path:null,material:null,classes:null,attributes:[],interactive:false,directMarker:false,expression:node.getText(source)});
    }
    ts.forEachChild(node,visit);
  }
  visit(source);
  return nodes;
}

/** Parse real declaration blocks, including nested rules, @font-face and
 * keyframes. A data URI or semicolon inside a string is not a declaration
 * separator; the parser preserves the exact value and !important flag. */
export function scanCss(path,content,registry,lineOffset=0) {
  const root=postcss.parse(content,{from:path});
  const result=[];
  root.walk(node=>{
    if(node.type!=='rule'&&node.type!=='atrule')return;
    const declarations=(node.nodes??[]).filter(n=>n.type==='decl').map(n=>({property:n.prop,value:n.value,important:!!n.important,line:(n.source?.start?.line??1)+lineOffset}));
    if(!declarations.length)return;
    const selector=node.type==='rule'?node.selector:'@'+node.name+' '+node.params;
    const context=[];
    for(let parent=node.parent;parent&&parent.type!=='root';parent=parent.parent)context.unshift(parent.type==='rule'?parent.selector:'@'+parent.name+' '+parent.params);
    const paint=declarations.filter(d=>paintProperty.test(d.property));
    const geometry=declarations.filter(d=>geometryProperty.test(d.property));
    const localVariables=declarations.filter(d=>d.property.startsWith('--'));
    const registered=registry.paintOwners.includes(path);
    // Shared code is not exempt from review. Record literal colors even
    // inside a token or material recipe; their legitimacy must be justified.
    // Geometry numbers and currentColor are not a separate palette.
    const literalColors=[...paint,...localVariables].filter(d=>/(?:#[0-9a-f]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|hwb)\(|(?:^|[\s,(])(?:black|white|red|blue|green|yellow|orange|purple|gray|grey|pink|cyan|magenta|navy|teal|brown)(?=$|[\s,)]))/i.test(d.value));
    const additionalFindings=registered&&literalColors.length?['shared-literal-review']:[];
    result.push({path,line:(node.source?.start?.line??1)+lineOffset,selector,context,declarations,paint,geometry,localVariables,literalColors,additionalFindings,
      classification:registered?'shared-paint-owner':paint.length||localVariables.length?'local-paint-review':geometry.length?'local-geometry-review':'other-css'});
  });
  return result;
}
const debtKinds = new Set(['unowned-control','raw-material-marker','inline-style-review','local-paint-review','dynamic-element-review','presentation-attribute-review','shared-literal-review','spread-prop-review','imperative-dom-review','imperative-paint-review']);
/** Recurring controls must come from an owner. A feature may arrange them or
 * pass content coordinates; it cannot repaint them, including through a CSS variable. */
export function reviewReason(record, registry) {
  const { classification, path, context = [], owner, expression = '', tag, inlineStyle = '' } = record;
  if (classification === 'local-paint-review') {
    if (context.includes('@media print') && path.endsWith('/journal/HistoryWorkspace.module.css')) return 'Print-only journal report ink and pagination';
    const layout = record.paint.every(({ property, value }) =>
      ['text-align', 'white-space', 'text-wrap'].includes(property)
      || (property === 'transition' && value === 'none' && context.some(rule => rule.includes('prefers-reduced-motion'))));
    if (layout && record.localVariables.every(({ property }) => /^--home-panel-(inline|top|bottom)$/.test(property))) return 'Content alignment, spacing or reduced motion';
  }
  if (classification === 'shared-literal-review' && registry.paintOwners.includes(path)) return 'Central material recipe';
  if (classification === 'imperative-paint-review') {
    if (Object.hasOwn(registry.sharedOwners, path)) return 'Shared interactive renderer';
    if (path.endsWith('/app/useDialogFocus.ts') && tag === 'document.body.style.overflow') return 'Dialog scroll lock';
    if (path.endsWith('/customizer/customizerSettings.ts') && ['root.style.setProperty', 'root.setAttribute'].includes(tag)) return 'Site-wide theme writer';
  }
  if (classification === 'imperative-dom-review' && expression === "document.createElement('a')" && /(?:personalStrategiesExport|HistoryWorkspace|browserBackup)\.tsx?$/.test(path)) return 'Native download link';
  if (path.endsWith('/designLab/NeedMagnetAuditPage.tsx')) {
    if (classification === 'inline-style-review' && (inlineStyle === '{candidateStyle(candidate)}' || inlineStyle === '{themeStyle(preset)}')) return 'Candidate illustration or saved preset sample';
    if (classification === 'spread-prop-review' && inlineStyle === '{themeStyle(preset)}') return 'Same theme writer on a lab swatch';
  }
  if (classification === 'spread-prop-review' && tag === 'ShapeScale' && path.endsWith('/AlexithymiaSupportSheets.tsx')) return 'Scale descriptors passed to the shared rating control';
  return undefined;
}

export function runAudit({strict=false,output='test-results/ui-audit/source.json'}={}) {
  const registry=JSON.parse(readFileSync('src/ui/roles.json','utf8'));
  const paths=walk('src').filter(p=>!/\.(?:test|spec)\./.test(p));
  const files=new Set(paths);
  const jsxPaths=paths.filter(p=>/\.tsx?$/.test(p)&&!p.endsWith('.d.ts'));
  const program=ts.createProgram(jsxPaths,{target:ts.ScriptTarget.ESNext,module:ts.ModuleKind.ESNext,moduleResolution:ts.ModuleResolutionKind.Bundler,jsx:ts.JsxEmit.ReactJSX,resolveJsonModule:true,skipLibCheck:true,noEmit:true});
  const resolveOwner=createOwnerResolver(program,registry,{details:true});
  const markup=jsxPaths.flatMap(path=>scanJsx(path,readFileSync(path,'utf8'),registry,files,{source:program.getSourceFile(path),resolveOwner}));
  const bootHtml=readFileSync('index.html','utf8');
  const bootMarkup=[...bootHtml.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').matchAll(/<([a-z][\w-]*)\b([^<>]*)>/gi)].map(m=>({tag:m[1],attributes:m[2],classification:'boot-markup-review'}));
  const bootCss=[...bootHtml.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].flatMap(m=>scanCss('index.html',m[1],registry,bootHtml.slice(0,m.index+m[0].indexOf('>')+1).split('\n').length-1));
  const css=paths.filter(p=>p.endsWith('.css')).flatMap(path=>scanCss(path,readFileSync(path,'utf8'),registry));
  // Each exception is a narrow, explicitly reviewed occurrence, never a file
  // whitelist. An obsolete exception is itself a failure, not a free pass.
  const key=r=>r.path+'|'+(r.tag??r.selector)+'|'+r.classification+'|'+createHash('sha256').update(JSON.stringify({classes:r.classes,material:r.material,attributes:r.attributes,inlineStyle:r.inlineStyle,rawHtml:r.rawHtml,visualAttributes:r.visualAttributes,context:r.context,expression:r.expression,declarations:r.declarations?.map(({property,value,important})=>({property,value,important}))})).digest('hex').slice(0,20);
  const exceptionKeys=new Set(registry.reviewedExceptions.map(e=>e.key));
  const candidates=[...markup,...css,...bootCss].flatMap(r=>[r,...(r.additionalFindings??[]).map(classification=>({...r,classification}))]).filter(r=>debtKinds.has(r.classification));
  const counts=new Map();
  for(const r of candidates) counts.set(key(r),(counts.get(key(r))??0)+1);
  const approved=new Map(registry.reviewedExceptions.map(e=>[e.key,e]));
  const stale=registry.reviewedExceptions.filter(e=>!e.reason||!e.approval||!e.owner||counts.get(e.key)!==e.count);
  const unclassified = candidates.filter(r=>!exceptionKeys.has(key(r))||stale.includes(approved.get(key(r))));
  const open = unclassified.filter(record => !reviewReason(record, registry));
  const reviewed = unclassified.flatMap(record => {
    const reason = reviewReason(record, registry);
    return reason ? [{ path:record.path, line:record.line, item:record.tag ?? record.selector, reason }] : [];
  });
  const unknownOwners=[...Object.keys(registry.sharedOwners),...registry.paintOwners].filter(p=>!existsSync(p));
  const summary={files:paths.filter(p=>/\.(tsx?|css)$/.test(p)).length,jsx:markup.length,cssRules:css.length,open:open.length,staleExceptions:stale.length,missingOwners:unknownOwners.length,byKind:{},byFile:{}};
  for(const r of open) {summary.byKind[r.classification]=(summary.byKind[r.classification]??0)+1;summary.byFile[r.path]=(summary.byFile[r.path]??0)+1;}
  const report={summary,reviewed,markup,css,bootMarkup,bootCss,open:open.map(r=>({...r,key:key(r)})),staleExceptions:stale,unknownOwners};
  mkdirSync(dirname(output),{recursive:true});writeFileSync(output,JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(summary,null,2));
  for(const item of open.filter(r=>r.classification!=='local-paint-review')) console.log(`OPEN ${item.classification} ${item.path}:${item.line}:${item.column??1} ${item.tag??item.selector}`);
  console.log('Complete source inventory: '+output);
  if(strict&&(open.length||stale.length||unknownOwners.length)) process.exitCode=1;
  return report;
}
if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) runAudit({strict:process.argv.includes('--strict')});
