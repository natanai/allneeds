/// <reference types="vitest/config" />

import { readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import ts from 'typescript';
import postcss from 'postcss';

import react from '@vitejs/plugin-react';
import { buildSync } from 'esbuild';
import { defineConfig, type Plugin } from 'vite';
import { compileCatalog } from './src/data/compileCatalog.mjs';

const runtimeCatalogId = 'virtual:allneeds-runtime-catalog';
const resolvedRuntimeCatalogId = `\0${runtimeCatalogId}`;
const editorialCatalogPath = resolve('src/data/editorialCatalog.json');
const userStrategiesPath = resolve('src/data/userStrategies.json');

function runtimeCatalogSource() {
  const catalog = compileCatalog(
    JSON.parse(readFileSync(editorialCatalogPath, 'utf8')),
    JSON.parse(readFileSync(userStrategiesPath, 'utf8')),
  );
  // Emit repeated word references as shared constants. No lookup table,
  // parsing or second normalization pass is needed in the browser.
  const references = new Map<string, string>();
  function literal(value: unknown): string {
    if (Array.isArray(value)) return '[' + value.map(literal).join(',') + ']';
    if (!value || typeof value !== 'object') return JSON.stringify(value);
    const entries = Object.entries(value).filter(([, field]) => field !== undefined);
    if (entries.length === 2 && 'slug' in value && 'title' in value) {
      const key = JSON.stringify(value);
      const name = references.get(key) ?? `word${references.size}`;
      references.set(key, name);
      return name;
    }
    return '{' + entries.map(([key, field]) => JSON.stringify(key) + ':' + literal(field)).join(',') + '}';
  }
  const exports = Object.entries(catalog).map(([name, data]) => `export const ${name} = ${literal(data)};`);
  const declarations = [...references].map(([value, name]) => `const ${name} = ${value};`);
  return [...declarations, ...exports].join('\n');
}

function runtimeCatalogPlugin(): Plugin {
  return {
    name: 'allneeds-runtime-catalog',
    resolveId(id) {
      return id === runtimeCatalogId ? resolvedRuntimeCatalogId : null;
    },
    load(id) {
      if (id !== resolvedRuntimeCatalogId) return null;
      this.addWatchFile(editorialCatalogPath);
      this.addWatchFile(userStrategiesPath);
      return runtimeCatalogSource();
    },
  };
}

function savedThemePrepaintPlugin(): Plugin {
  return {
    name: 'allneeds-saved-theme-prepaint',
    transformIndexHtml(html) {
      const { outputFiles } = buildSync({
        entryPoints: ['src/features/customizer/prepaint.ts'],
        bundle: true, write: false, format: 'iife', minify: true, target: 'es2020',
      });
      return html.replace('/* allneeds:theme-prepaint */', () => outputFiles[0]!.text)
        .replace('/* allneeds:boot-styles */', () => readFileSync(resolve('src/styles/boot.css'), 'utf8'));
    },
  };
}

/** Audit-only source tracing: ordinary builds emit no trace attributes. */
function uiAuditSourcePlugin(): Plugin {
  return {
    name: 'canonical-ui-source-trace',
    enforce: 'pre',
    transformIndexHtml(html) {
      if(process.env.ALLNEEDS_UI_AUDIT!=='1')return html;
      // Source locations come from the original HTML, not the minified
      // prepaint script injected by another plugin.
      const original=readFileSync(resolve('index.html'),'utf8');
      const blocks=[...original.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)];
      let index=0;
      return html.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi,(_match,start:string,css:string,end:string)=>{
        const block=blocks[index++];
        if(!block)return start+css+end;
        const offset=original.slice(0,block.index!+block[0].indexOf('>')+1).split('\n').length-1;
        const root=postcss.parse(css,{from:'index.html'});
        root.walkRules(rule=>{rule.append({prop:'--allneeds-audit-origin',value:JSON.stringify('index.html:'+((rule.source?.start?.line??1)+offset))});});
        return start+root.toString()+end;
      });
    },
    transform(code,id) {
      if (process.env.ALLNEEDS_UI_AUDIT !== '1' || !id.endsWith('.tsx')) return null;
      const path = relative(process.cwd(), id).replaceAll('\\','/');
      if (!path.startsWith('src/')) return null;
      const source = ts.createSourceFile(path,code,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
      const forwarding = new Set<string>();
      const routerElements = new Set<string>();
      const elementFactories = new Set<string>();
      for (const statement of source.statements) {
        if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
        const spec = statement.moduleSpecifier.text;
        const names = statement.importClause?.namedBindings;
        if (!names || !ts.isNamedImports(names)) continue;
        for (const name of names.elements) {
          const original=name.propertyName?.text??name.name.text;
          if (/\/ui(?:\/primitives)?$/.test(spec) && ['Action','ActionLink','Surface','Field','SelectField','WritingField','ActionGroup'].includes(original)) forwarding.add(name.name.text);
          if (spec==='react-router' && ['Link','NavLink'].includes(original)) routerElements.add(name.name.text);
          if (spec==='react' && original==='createElement') elementFactories.add(name.name.text);
        }
      }
      const insertions: {pos:number; text:string}[]=[];
      function renderer(node:ts.Node) {
        for(let parent:ts.Node|undefined=node.parent;parent;parent=parent.parent){
          if(ts.isFunctionDeclaration(parent)&&parent.name)return parent.name.text;
          if((ts.isArrowFunction(parent)||ts.isFunctionExpression(parent))&&ts.isVariableDeclaration(parent.parent)&&ts.isIdentifier(parent.parent.name))return parent.parent.name.text;
        }
        return '(module)';
      }
      function trace(node:ts.Node,kind:string){
        const loc=source.getLineAndCharacterOfPosition(node.getStart(source));
        return {location:path+':'+(loc.line+1)+':'+(loc.character+1),renderer:renderer(node),kind};
      }
      function visit(node:ts.Node) {
        if (ts.isJsxOpeningElement(node)||ts.isJsxSelfClosingElement(node)) {
          const tag=node.tagName.getText(source);
          const native=/^[a-z]/.test(tag)&&!tag.includes('.');
          // A marked dynamic tag is an unresolved renderer path, not
          // automatic ownership. Record the actual containing function too.
          const markedDynamic=!native&&!routerElements.has(tag)&&node.attributes.properties.some(a=>ts.isJsxAttribute(a)&&a.name.getText(source)==='data-ui-owner');
          if(native||routerElements.has(tag)||markedDynamic){
            const r=trace(node,native?'native-jsx':routerElements.has(tag)?'router-link':'marked-dynamic-jsx');
            insertions.push({pos:node.attributes.end,text:' data-ui-source='+JSON.stringify(r.location)+' data-ui-renderer='+JSON.stringify(r.renderer)+' data-ui-trace-kind='+JSON.stringify(r.kind)});
          }else if(forwarding.has(tag)){
            insertions.push({pos:node.attributes.end,text:' data-ui-callsite='+JSON.stringify(trace(node,'callsite').location)});
          }
        }
        // Shared surfaces and frame bars use createElement rather than JSX.
        // Preserve the actual factory location after spread props, not a
        // forwarded feature callsite. Other dynamic forms remain untraced.
        if(ts.isCallExpression(node)&&elementFactories.has(node.expression.getText(source))){
          const props=node.arguments[1];
          if(props&&ts.isObjectLiteralExpression(props)){
            const r=trace(node,'react-element-factory');
            const comma=props.properties.length&&!props.properties.hasTrailingComma?',':'';
            insertions.push({pos:props.end-1,text:comma+' "data-ui-source":'+JSON.stringify(r.location)+',"data-ui-renderer":'+JSON.stringify(r.renderer)+',"data-ui-trace-kind":'+JSON.stringify(r.kind)});
          }
        }
        ts.forEachChild(node,visit);
      }
      visit(source);
      if(!insertions.length) return null;
      let result=code;
      for(const insertion of insertions.sort((a,b)=>b.pos-a.pos)) result=result.slice(0,insertion.pos)+insertion.text+result.slice(insertion.pos);
      return {code:result,map:null};
    },
  };
}

export default defineConfig({
  plugins: [runtimeCatalogPlugin(), savedThemePrepaintPlugin(), uiAuditSourcePlugin(), react()],
  base: process.env.VITE_BASE_PATH || '/',
  server: {
    proxy: {
      '/allneeds-api': {
        target: 'https://backend.allneeds.app',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/allneeds-api/, '/api'),
      },
    },
  },
  // In the audit build only, retain the originating file and line on each
  // CSS rule after module scoping. The marker has no visual effect.
  css: { postcss: { plugins: process.env.ALLNEEDS_UI_AUDIT === '1' ? [{
    postcssPlugin: 'allneeds-audit-css-origin',
    Once(root) {
      root.walkRules(rule=>{
        const file=rule.source?.input.file;
        if(!file || !rule.source?.start) return;
        const path=relative(process.cwd(),file).replaceAll('\\','/');
        if(!path.startsWith('src/')) return;
        if(rule.nodes.some(node=>node.type==='decl'&&node.prop==='--allneeds-audit-origin'))return;
        rule.append({prop:'--allneeds-audit-origin',value:JSON.stringify(path+':'+rule.source.start.line)});
      });
    }
  }] : [] } },
  build: {
    cssMinify: process.env.ALLNEEDS_UI_AUDIT === '1' ? false : undefined,
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) return 'vendor';
          if (id === resolvedRuntimeCatalogId) return 'catalog-data';
          return undefined;
        },
      },
    },
  },
  test: {
    exclude: [
      'tests/e2e/**',
      'tests/ui-audit/**',
      '**/node_modules/**',
      'dist/**',
      'legacy-nvc-app/**',
      '.nvc-current-*/**',
      '.codex-publish-*/**',
    ],
  },
});
