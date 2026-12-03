// Hold the search address in family config and check the placement of links in built documents.
//   node scripts/check/follow-up-links.mjs [<site>] [--root=<folder>]
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { PUBLIC_PRODUCTS } from '../build/places.mjs';
import { readDist, readParts, realContext } from './built.mjs';
import { APPS, ROOT, only, read, rel, report, walk } from './lib.mjs';
import { partMarkup } from './texts/parts.mjs';
import { ASK_AI_CONFIG_PATH, findAskAiHostFaults, findAskAiPlacementFaults } from './follow-up-links/inspect.mjs';

const { ASK_AI_SEARCH: search, ASK_AI_ENABLED: enabled } = await import(pathToFileURL(join(ROOT, ASK_AI_CONFIG_PATH)));
const files = walk(ROOT, name => /\.(?:m?js|json|html|css|md|py)$/.test(name))
  .map(file => ({ path: rel(file), text: read(file) }))
  // Generated reference pages contain the renderer’s output inside their specimen payload.
  .filter(({ path }) => !/^docs\/[^/]+\/ui-design-system\.html$/.test(path));
const findings = findAskAiHostFaults(files, new URL(search).hostname);
let pages = 0;
let fragments = 0;
const assembled = join(ROOT, 'dist');

function inspectDocuments(site, documents) {
  for (const { path, tree } of documents) {
    findings.push(...findAskAiPlacementFaults({ site, tree, enabled, search }).map(fault => path + ':' + fault));
  }
}

for (const site of APPS) {
  const built = readDist(site);
  if (!built.pages.length) findings.push(site + ': no built pages');
  pages += built.pages.length;
  inspectDocuments(site, built.pages);
  if (site === 'cloudballoon' || site === 'cloudforest') {
    const parts = readParts(site, built.assets, partMarkup, realContext(site), findings);
    fragments += parts.documents.length;
    inspectDocuments(site, parts.documents);
  }
  if (!only && PUBLIC_PRODUCTS.includes(site) && existsSync(assembled)) {
    const published = readDist(site, { assembled });
    pages += published.pages.length;
    inspectDocuments(site, published.pages);
  }
}
report('follow-up-links', findings, [[files.length, 'source files'], [pages, 'pages', 'build the selected products first'],
  [fragments, 'interactive loader fragments']]);
