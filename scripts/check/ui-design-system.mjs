// The five design system pages match their source, tokens and specimen renders.
// System has no design guide.
//   node scripts/check/ui-design-system.mjs [<site>] [--root=<folder>]
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, APPS, only, read, report } from './lib.mjs';
import { pathToFileURL } from 'node:url';

const findings = [];
let pages = [];
const GENERATOR = 'scripts/generate/ui-design-system.mjs';
if (only === 'system' && APPS.includes(only)) {
  console.log('ui-design-system: system: out of scope (no design guide)');
  report('ui-design-system', [], [[0, 'pages']]);
}
let operation = `loading ${GENERATOR}`;
try {
  const { designSystemSites, renderDesignSystems } = await import(pathToFileURL(join(ROOT, GENERATOR)));
  if (!Array.isArray(designSystemSites) || typeof renderDesignSystems !== 'function') {
    throw new Error('expected designSystemSites and renderDesignSystems exports');
  }
  if (only && !designSystemSites.includes(only)) {
    findings.push(`${only}: no design guide for the selected scope`);
  } else {
    operation = only ? `rendering the ${only} design guide` : 'rendering the design guides';
    pages = renderDesignSystems(ROOT, only ? [only] : undefined);
    for (const { path, html } of pages) {
      operation = `reading ${path}`;
      const destination = join(ROOT, path);
      if (!existsSync(destination) || read(destination) !== html) {
        findings.push(`${path}: regenerate with node scripts/generate/ui-design-system.mjs`);
      }
    }
  }
} catch (error) {
  findings.push(`${operation}: ${error.message}`);
  if (error.cause) console.error(error.cause);
}
report('ui-design-system', findings, [[pages.length, pages.length === 1 ? 'page' : 'pages', findings.length ? undefined : 'no applicable design guide rendered']]);
