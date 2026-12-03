/// <reference types="vitest/config" />

import { readFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import ts from 'typescript';
import postcss from 'postcss';

import react from '@vitejs/plugin-react';
import { buildSync } from 'esbuild';
import { defineConfig, type Plugin } from 'vite';
import { compileFeelingCatalog } from './src/data/compileFeelingCatalog.mjs';

type EntityRef = { slug: string; title: string };
type SupportingSourceKind = 'scholarly' | 'clinical-guidance' | 'official-resource';
type EvidenceSource = { url: string; description?: string; kind?: SupportingSourceKind };
type EvidenceLens = {
  id: string;
  title: string;
  recognitionCue?: string;
  summary: string;
  narrative?: string;
  sources: EvidenceSource[];
};
type StrategyProvenance = 'system' | 'user';
type CatalogStrategySource = {
  title: string;
  slug: string;
  summary?: string;
  description?: string;
  needs?: EntityRef[];
  contributor?: { name?: string; location?: string };
  contributorName?: string;
  contributorLocation?: string;
  provenance?: StrategyProvenance;
  evidence?: EvidenceSource;
};
type LegacyCatalog = {
  needs: Array<{
    title: string;
    slug: string;
    category?: string;
    description?: string;
    originalClaim?: string;
    rewrittenClaim?: string;
    supportingSources?: EvidenceSource[];
    feelings?: EntityRef[];
    fauxFeelings?: EntityRef[];
    strategies?: EntityRef[];
  }>;
  fauxFeelings: Array<{
    title: string;
    slug: string;
    feelings?: EntityRef[];
    needs?: EntityRef[];
  }>;
  strategies: CatalogStrategySource[];
};
type EditorialNeed = {
  title?: string;
  category?: string;
  catalogOrder?: number;
  feelings?: EntityRef[];
  fauxFeelings?: EntityRef[];
  summary: string;
  narrative: string;
  sources: EvidenceSource[];
  strategies: EntityRef[];
  lenses?: EvidenceLens[];
};
type CanonicalEditorialNeed = EditorialNeed & {
  title: string;
  catalogOrder: number;
  feelings: EntityRef[];
  fauxFeelings: EntityRef[];
};
type EditorialCatalog = {
  feelings: unknown;
  needs: Record<string, EditorialNeed>;
  strategies: CatalogStrategySource[];
  strategyProvenance?: Record<string, StrategyProvenance>;
  discardedStrategySlugs?: string[];
  strategyNeedRemovals?: Record<string, string[]>;
};

const runtimeCatalogId = 'virtual:allneeds-runtime-catalog';
const resolvedRuntimeCatalogId = `\0${runtimeCatalogId}`;
const legacyCatalogPath = resolve('src/data/generated/legacyData.json');
const editorialCatalogPath = resolve('src/data/editorialCatalog.json');
const userStrategiesPath = resolve('src/data/userStrategies.json');

function normalizedContributor(strategy: CatalogStrategySource) {
  const name = strategy.contributor?.name?.trim() || strategy.contributorName?.trim() || undefined;
  const location = strategy.contributor?.location?.trim() || strategy.contributorLocation?.trim() || undefined;
  return name || location ? { name, location } : undefined;
}

function addStrategyReferences(
  strategies: CatalogStrategySource[],
  referencesByNeed: Map<string, EntityRef[]>,
) {
  strategies.forEach((strategy) => {
    const reference = { slug: strategy.slug, title: strategy.title };
    (strategy.needs ?? []).forEach((need) => {
      const references = referencesByNeed.get(need.slug) ?? [];
      if (!references.some((candidate) => candidate.slug === reference.slug)) {
        references.push(reference);
      }
      referencesByNeed.set(need.slug, references);
    });
  });
}

function editorialNeedOwnsEntity(need: EditorialNeed): need is CanonicalEditorialNeed {
  return typeof need.title === 'string'
    && typeof need.catalogOrder === 'number'
    && Array.isArray(need.feelings)
    && Array.isArray(need.fauxFeelings);
}

function runtimeCatalogSource() {
  const legacy = JSON.parse(readFileSync(legacyCatalogPath, 'utf8')) as LegacyCatalog;
  const editorial = JSON.parse(readFileSync(editorialCatalogPath, 'utf8')) as EditorialCatalog;
  const userStrategies = JSON.parse(readFileSync(userStrategiesPath, 'utf8')) as CatalogStrategySource[];
  const discardedStrategySlugs = new Set(editorial.discardedStrategySlugs ?? []);
  const removedNeedsByStrategy = new Map(
    Object.entries(editorial.strategyNeedRemovals ?? {}).map(([strategySlug, needSlugs]) => [
      strategySlug,
      new Set(needSlugs),
    ]),
  );
  const strategyAllowedForNeed = (strategySlug: string, needSlug: string) => (
    !discardedStrategySlugs.has(strategySlug)
    && !removedNeedsByStrategy.get(strategySlug)?.has(needSlug)
  );

  const addedStrategyRefsByNeed = new Map<string, EntityRef[]>();
  addStrategyReferences(editorial.strategies, addedStrategyRefsByNeed);
  addStrategyReferences(userStrategies, addedStrategyRefsByNeed);

  const feelings = compileFeelingCatalog(editorial.feelings);

  const canonicalEditorialNeeds = Object.entries(editorial.needs)
    .filter(([, need]) => editorialNeedOwnsEntity(need))
    .map(([slug, need]) => [slug, need] as [string, CanonicalEditorialNeed]);
  const canonicalEditorialNeedSlugs = new Set(canonicalEditorialNeeds.map(([slug]) => slug));
  const strategyReferencesForNeed = (needSlug: string, baseReferences: EntityRef[]) => {
    const strategies = [...baseReferences]
      .filter((reference) => strategyAllowedForNeed(reference.slug, needSlug));
    (addedStrategyRefsByNeed.get(needSlug) ?? []).forEach((reference) => {
      if (strategyAllowedForNeed(reference.slug, needSlug)
        && !strategies.some((candidate) => candidate.slug === reference.slug)) {
        strategies.push(reference);
      }
    });
    return strategies;
  };
  const compileLegacyNeed = (need: LegacyCatalog['needs'][number]) => {
    const override = editorial.needs[need.slug];
    return {
      slug: need.slug,
      title: need.title,
      category: need.category,
      summary: override?.summary ?? need.description ?? need.originalClaim ?? '',
      feelings: need.feelings ?? [],
      fauxFeelings: need.fauxFeelings ?? [],
      strategies: strategyReferencesForNeed(
        need.slug,
        override?.strategies ?? need.strategies ?? [],
      ),
      evidence: {
        claimSummary: override?.summary ?? need.originalClaim,
        narrative: override?.narrative ?? need.rewrittenClaim,
        sources: override?.sources ?? need.supportingSources ?? [],
        ...(override?.lenses?.length ? { lenses: override.lenses } : {}),
      },
    };
  };
  const compileEditorialNeed = (slug: string, need: CanonicalEditorialNeed) => ({
    slug,
    title: need.title,
    category: need.category,
    summary: need.summary,
    feelings: need.feelings,
    fauxFeelings: need.fauxFeelings,
    strategies: strategyReferencesForNeed(slug, need.strategies),
    evidence: {
      claimSummary: need.summary,
      narrative: need.narrative,
      sources: need.sources,
      ...(need.lenses?.length ? { lenses: need.lenses } : {}),
    },
  });

  const remainingLegacyNeeds = legacy.needs
    .filter((need) => !canonicalEditorialNeedSlugs.has(need.slug));
  const totalNeedCount = remainingLegacyNeeds.length + canonicalEditorialNeeds.length;
  const canonicalNeedByOrder = new Map<number, [string, CanonicalEditorialNeed]>();
  canonicalEditorialNeeds.forEach(([slug, need]) => {
    if (!Number.isInteger(need.catalogOrder)
      || need.catalogOrder < 0
      || need.catalogOrder >= totalNeedCount) {
      throw new Error(`Canonical Need ${slug} has invalid catalogOrder ${need.catalogOrder}.`);
    }
    if (canonicalNeedByOrder.has(need.catalogOrder)) {
      throw new Error(`Multiple canonical Needs claim catalogOrder ${need.catalogOrder}.`);
    }
    canonicalNeedByOrder.set(need.catalogOrder, [slug, need]);
  });

  let legacyNeedIndex = 0;
  const needs = Array.from({ length: totalNeedCount }, (_, catalogOrder) => {
    const canonical = canonicalNeedByOrder.get(catalogOrder);
    if (canonical) return compileEditorialNeed(...canonical);

    const legacyNeed = remainingLegacyNeeds[legacyNeedIndex];
    if (!legacyNeed) {
      throw new Error(`No legacy Need available for catalogOrder ${catalogOrder}.`);
    }
    legacyNeedIndex += 1;
    return compileLegacyNeed(legacyNeed);
  });
  if (legacyNeedIndex !== remainingLegacyNeeds.length) {
    throw new Error('Not all legacy Needs were placed in the runtime catalog.');
  }

  const fauxFeelings = legacy.fauxFeelings.map((feeling) => ({
    slug: feeling.slug,
    title: feeling.title,
    feelings: feeling.feelings ?? [],
    needs: needs
      .filter((need) => need.fauxFeelings.some((reference) => reference.slug === feeling.slug))
      .map((need) => ({ slug: need.slug, title: need.title })),
  }));

  const userStrategySlugs = new Set(userStrategies.map((strategy) => strategy.slug));
  const strategySources = new Map<string, CatalogStrategySource>();
  legacy.strategies.forEach((strategy) => {
    if (!discardedStrategySlugs.has(strategy.slug)) strategySources.set(strategy.slug, strategy);
  });
  editorial.strategies.forEach((strategy) => {
    if (!discardedStrategySlugs.has(strategy.slug)) strategySources.set(strategy.slug, strategy);
  });
  userStrategies.forEach((strategy) => {
    if (!discardedStrategySlugs.has(strategy.slug)) strategySources.set(strategy.slug, strategy);
  });

  const strategies = [...strategySources.values()].map((strategy) => {
    const contributor = normalizedContributor(strategy);
    const provenance = userStrategySlugs.has(strategy.slug)
      ? 'user'
      : strategy.provenance
        ?? editorial.strategyProvenance?.[strategy.slug]
        ?? (contributor ? 'user' : 'system');
    const supportedNeeds = (strategy.needs ?? [])
      .filter((need) => strategyAllowedForNeed(strategy.slug, need.slug));

    return {
      slug: strategy.slug,
      title: strategy.title,
      summary: strategy.summary || strategy.description || '',
      supportedNeeds,
      provenance,
      ...(contributor ? { contributor } : {}),
      ...(strategy.evidence ? { evidence: strategy.evidence } : {}),
    };
  });

  return [
    `export const feelings = ${JSON.stringify(feelings)};`,
    `export const needs = ${JSON.stringify(needs)};`,
    `export const fauxFeelings = ${JSON.stringify(fauxFeelings)};`,
    `export const strategies = ${JSON.stringify(strategies)};`,
  ].join('\n');
}

function runtimeCatalogPlugin(): Plugin {
  return {
    name: 'allneeds-runtime-catalog',
    resolveId(id) {
      return id === runtimeCatalogId ? resolvedRuntimeCatalogId : null;
    },
    load(id) {
      if (id !== resolvedRuntimeCatalogId) return null;
      this.addWatchFile(legacyCatalogPath);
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
