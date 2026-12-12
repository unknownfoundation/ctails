// A source script's extension distinguishes joined classic parts from modules.
//   node scripts/check/script-kinds.mjs [--root=<folder>]
import { join } from 'node:path';
import { ALL_PRODUCTS } from '../build/places.mjs';
import { soundSourceParts } from '../build/sound.mjs';
import { partsLoaderSourcePaths } from '../build/parts-loader.mjs';
import { browserModulePaths } from '../build/browser-bundle.mjs';
import { ROOT, read, rel, report, walk } from './lib.mjs';
import { scriptKindFindings, scriptMembership } from './script-kinds/judge.mjs';

function readManifest(product) {
  const path = join(ROOT, 'src', product, 'build.json');
  try {
    const scripts = JSON.parse(read(path))?.scripts;
    return { product, path: rel(path), scripts, modules: scripts?.entry ? browserModulePaths(ROOT, scripts.entry) : null,
      deferredModules: scripts?.deferred ? browserModulePaths(ROOT, scripts.deferred.entry) : null };
  } catch (error) {
    return { product, path: rel(path), error: error.message };
  }
}

try {
  const membership = scriptMembership(ALL_PRODUCTS.map(readManifest), soundSourceParts(ROOT), partsLoaderSourcePaths(ROOT));
  const files = new Map(walk(join(ROOT, 'src'), name => /\.m?js$/.test(name))
    .map(path => [rel(path), read(path)]));
  report('script-kinds', scriptKindFindings(files, membership.joined, membership),
    [[files.size, 'source scripts', 'no scripts under src'], [membership.joined.size, 'joined parts', 'no joined parts'],
      [membership.deferred.size, 'deferred modules']]);
} catch (error) {
  console.error(`script-kinds: execution failed: ${error.message}`);
  process.exitCode = 2;
}
