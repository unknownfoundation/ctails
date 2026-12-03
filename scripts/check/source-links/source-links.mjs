// Hold anchors in built documents, rendered loader records and browser producers to the family contract.
//   node src/site/scripts/check/source-links/source-links.mjs [site] [--root=<folder>] [--dry]
import { createHash } from 'node:crypto';
import { existsSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PUBLIC_PRODUCTS } from '../../build/places.mjs';
import { readDist, readParts, realContext } from '../built.mjs';
import { walk } from '../html.mjs';
import { APPS, read, report, ROOT } from '../lib.mjs';
import { partMarkup } from '../texts/parts.mjs';
import { reconcileExceptions } from './exceptions.mjs';
import { anchorsIn, findLinkFaults } from './judge.mjs';
import { renderBrowserSources, withoutFamilySource } from './producers.mjs';
import { inlineScriptAnchors, scriptAnchors } from './script.mjs';

const CHECK = 'source-links';
const EXCEPTIONS = 'scripts/check/source-links';
const DOCUMENT_ORIGIN = 'https://family.invalid';
const ACCEPTED_DIGEST = '7c730b9e175a5fef308e3103403046ee829b3f373b99a0cf663091d281bcfa63';

function documentName(site, file) {
  return file.slice(`src/apps/${site}/dist/`.length);
}

function collectScriptOwners(site, pages) {
  const owners = new Map();
  for (const page of pages) {
    const document = documentName(site, page.file);
    for (const node of walk(page.tree)) {
      if (node.name !== 'script' || !node.attributes.src) continue;
      const url = new URL(node.attributes.src, new URL(document, DOCUMENT_ORIGIN));
      if (url.origin !== DOCUMENT_ORIGIN) continue;
      const address = url.pathname.slice(1);
      if (!owners.has(address)) owners.set(address, []);
      owners.get(address).push(document);
    }
  }
  return owners;
}

function collectSourceLinkProblems({ sites, assembled }) {
  const findings = [];
  const problems = [];
  const measures = { pages: 0, parts: 0, scripts: 0, anchors: 0 };

  function inspectAnchors({ site, output, anchors, kind, documents }) {
    measures.anchors += anchors.length;
    for (const anchor of anchors) {
      try {
        // A bundle can appear on multiple pages. Count the write once even when it fails on more than one.
        const faults = new Map();
        for (const page of documents) for (const fault of findLinkFaults({ site, page, ...output, kind, anchor })) {
          faults.set(fault.rule, fault);
        }
        problems.push(...faults.values());
      } catch (error) {
        findings.push(`${output.path}:${anchor.line}: invalid link address (${error.message})`);
      }
    }
  }

  for (const site of sites) {
    const dist = readDist(site, { assembled });
    const owners = collectScriptOwners(site, dist.pages);
    const home = site + '/index.html';
    if (!dist.pages.length) findings.push(`src/apps/${site}/dist: read no built pages (build the site)`);
    measures.pages += dist.pages.length;
    for (const page of dist.pages) {
      const documents = [documentName(site, page.file)];
      inspectAnchors({ site, output: page, anchors: anchorsIn(page.tree), kind: 'page', documents });
      inspectAnchors({ site, output: page, anchors: inlineScriptAnchors(page.text), kind: 'script', documents });
    }
    let registrations = new Map();
    if (existsSync(join(ROOT, 'src/apps', site, 'build.json'))) {
      const loaded = readParts(site, dist.assets, partMarkup, realContext(site), findings);
      measures.parts += loaded.count;
      registrations = loaded.registrations;
      if (loaded.count) {
        try {
          for (const { output, page, anchors } of renderBrowserSources({ site, ...dist })) {
            inspectAnchors({ site, output, anchors, kind: 'producer', documents: [page] });
          }
        } catch (error) {
          findings.push(`src/apps/${site}/build.json: could not inspect the browser answer producer (${error.message})`);
        }
      }
      for (const part of loaded.documents) {
        inspectAnchors({ site, output: part, anchors: anchorsIn(part.tree), kind: 'part', documents: [home] });
      }
    }
    for (const asset of dist.assets) {
      if (asset.kind !== 'js') continue;
      const registration = registrations.get(asset.file);
      // The part's registered data was already rendered with its own adapter. Read any executable text beside it.
      const script = registration ? asset.text.replace(registration, ' '.repeat(registration.length)) : asset.text;
      if (!script.trim()) continue;
      measures.scripts++;
      const documents = owners.get(documentName(site, asset.file)) ?? [home];
      inspectAnchors({ site, output: asset, anchors: scriptAnchors(withoutFamilySource(script)), kind: 'script', documents });
    }
  }
  return { findings, problems, measures };
}

export function inspectSourceLinks({ sites, assembled, dry = false }) {
  const activeSites = sites.filter(site => PUBLIC_PRODUCTS.includes(site));
  if (!activeSites.length) return { findings: [], reads: [] };
  const { findings, problems, measures } = collectSourceLinkProblems({ sites: activeSites, assembled });
  let used = 0;
  try {
    const allowed = JSON.parse(read(join(ROOT, EXCEPTIONS, 'allowed.json')));
    const snapshot = read(new URL('./accepted.json', import.meta.url));
    if (createHash('sha256').update(snapshot).digest('hex') !== ACCEPTED_DIGEST) {
      throw new Error('accepted.json differs from the accepted build ledger');
    }
    const accepted = JSON.parse(snapshot);
    const result = reconcileExceptions({ problems, allowed, accepted, sites: activeSites, dry });
    used = result.used;
    findings.push(...result.findings);
  } catch (error) {
    findings.push(EXCEPTIONS + ': cannot read exception ledger (' + error.message + ')');
  }

  return { findings, reads: [
    [measures.pages, 'source-law pages'],
    [measures.parts, 'loader parts'],
    [measures.scripts, 'scripts'],
    [measures.anchors, 'anchors', measures.pages ? 'the built pages contain no links' : undefined],
    [used, 'source-link exceptions', undefined, 'used'],
  ] };
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { findings, reads } = inspectSourceLinks({ sites: APPS, dry: process.argv.includes('--dry') });
  report(CHECK, findings, reads.length ? reads : [[0, 'public products', 'select or build a public product']]);
}
