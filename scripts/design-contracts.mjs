import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const paths = ['docs/product-contract.json', 'docs/design-system.json'];
const mode = process.argv[2] ?? '--check';
const errors = [];
const fail = message => errors.push(message);
const read = path => readFileSync(resolve(root, path), 'utf8');
const exists = path => typeof path === 'string' && !path.startsWith('/') && !path.split('/').includes('..') && existsSync(resolve(root, path));
const walk = dir => readdirSync(resolve(root, dir), { withFileTypes: true }).flatMap(entry => {
  const path = dir + '/' + entry.name;
  return entry.isDirectory() ? walk(path) : [path];
});
const [product, design] = paths.map(path => JSON.parse(read(path)));
const allDocs = new Set();
const ids = new Set();

for (const [index, contract] of [product, design].entries()) {
  const path = paths[index];
  if (contract.schemaVersion !== 1) fail(path + ': unsupported schemaVersion');
  if (!contract.title || !contract.authority || !Array.isArray(contract.rules)) fail(path + ': missing contract metadata');
  for (const rule of contract.rules) {
    if (!rule.id || !rule.topic || !rule.requirement || ids.has(rule.id)) fail(path + ': invalid or duplicate rule ' + rule.id);
    ids.add(rule.id);
  }
  for (const [docPath, doc] of Object.entries(contract.documents)) {
    if (!exists(docPath) || allDocs.has(docPath) || !docPath.endsWith('.md')) { fail('Invalid or duplicate generated document: ' + docPath); continue; }
    allDocs.add(docPath);
    if (!Array.isArray(doc.sections) || doc.sections.some(section => !(section.heading === null || typeof section.heading === 'string') || !Array.isArray(section.lines) || section.lines.some(line => typeof line !== 'string'))) {
      fail('Invalid document sections: ' + docPath); continue;
    }
    const content = '<!-- Generated from ' + path + '. Edit the JSON and run pnpm docs:generate. -->\n\n' +
      doc.sections.flatMap(section => section.heading === null ? section.lines : [section.heading, ...section.lines]).join('\n');
    if (mode === '--write') writeFileSync(resolve(root, docPath), content);
    else if (read(docPath) !== content) fail(docPath + ' is stale; edit the JSON and run pnpm docs:generate');
  }
}
for (const item of product.referenceIndex) {
  if (!exists(item.path) || allDocs.has(item.path) || !item.role) fail('Invalid or duplicate reference: ' + item.path);
  allDocs.add(item.path);
}
for (const path of [...walk('docs'), ...walk('public/docs'), ...walk('src').filter(p => p.endsWith('/AGENTS.md'))].filter(p => p.endsWith('.md'))) {
  if (!allDocs.has(path)) fail('Unclassified documentation: ' + path + ' (add to a canonical contract or evidence index)');
}

const ownerIds = new Set();
for (const entry of design.componentOwners) {
  if (!entry.id || !entry.job || !entry.status || ownerIds.has(entry.id)) fail('Invalid or duplicate component owner: ' + entry.id);
  ownerIds.add(entry.id);
  if (!entry.owner && entry.status !== 'migration-required') fail('Missing owner: ' + entry.id);
  for (const path of [entry.owner, ...(entry.support ?? []), ...(entry.tests ?? []), ...(entry.consumers ?? []), ...(entry.existingImplementations ?? [])].filter(Boolean)) {
    if (!exists(path)) fail(entry.id + ': missing source ' + path);
  }
  if (entry.id === 'native-controls') for (const consumer of entry.consumers ?? []) {
    if (exists(consumer) && !read(consumer).includes('NativeControls.module.css') && !/import\s*\{[^}]*\bAction\b[^}]*\}\s*from\s*['"]\.\.\/\.\.\/ui['"]/.test(read(consumer))) fail('Native control consumer stopped importing shared owner: ' + consumer);
  }
}

const policy = design.overlayPolicy;
const fullScreenLimits = new Map();
for (const item of policy.approvedFullScreen) {
  if (!exists(item.path) || !item.approval || !item.purpose || !Number.isInteger(item.count)) fail('Invalid approved immersive overlay: ' + item.path);
  fullScreenLimits.set(item.path, item.count);
}
for (const item of policy.existingCoverageReview) if (!exists(item.path)) fail('Missing overlay review source: ' + item.path);
for (const path of walk('src').filter(path => path.endsWith('.tsx') && !path.endsWith('.test.tsx'))) {
  const source = read(path);
  const shells = (source.match(/<OverlayShell\b/g) ?? []).length;
  const full = (source.match(/variant\s*=\s*["']fullscreen["']/g) ?? []).length;
  if (shells > (policy.existingShellCallsiteLimits[path] ?? 0)) fail('Unregistered overlay callsite: ' + path + '; review navigation coverage and record approval before adding');
  if (full > (fullScreenLimits.get(path) ?? 0)) fail('Unapproved full-screen overlay: ' + path);
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }

if (mode === '--audit-controls') {
  // Discovery only: these candidates may be legitimate specialized controls.
  // A selector scan cannot establish semantic duplication or visual quality.
  for (const path of walk('src/features').filter(path => path.endsWith('.module.css'))) {
    const source = read(path).replace(/\/\*[\s\S]*?\*\//g, '');
    const candidates = [...source.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([,selector,body]) => ({selector:selector.trim().replace(/\s+/g,' '),body}))
      .filter(({selector,body}) => /\b(button|input|select|textarea)\b/.test(selector) && /(?:^|;)\s*(?:background(?:-color)?|border(?:-radius)?|box-shadow)\s*:/.test(body));
    if (candidates.length) console.log(path + ' (' + candidates.length + ' candidates):\n  ' + candidates.map(item => item.selector).join('\n  '));
  }
  console.log('Review candidates against componentOwners before extracting or changing code.');
} else console.log('Product and design contracts, generated views, registered owners and overlay limits verified.');
