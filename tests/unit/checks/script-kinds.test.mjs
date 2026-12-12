// The script-kind check distinguishes classic fragments and modules, including textual lookalikes.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scriptKindFindings, scriptMembership } from '../../../scripts/check/script-kinds/judge.mjs';

function findings(path, source, joined) {
  return scriptKindFindings(new Map([[path, source]]), new Set(joined ? [path] : []));
}

test('a joined classic part uses .js even when its text looks like a module declaration', () => {
  const source = '// export const value = 1;\nconst text = "import x from y";';
  assert.deepEqual(findings('src/shared/part.mjs', source, true),
    ['src/shared/part.mjs: joined classic part; use .js']);
  assert.deepEqual(findings('src/shared/part.js', source, true), []);
});

test('a standalone module uses .mjs including when it has no module declaration', () => {
  const source = 'console.log("ready");';
  assert.deepEqual(findings('src/cloudforest/open.js', source, false),
    ['src/cloudforest/open.js: module; use .mjs']);
  assert.deepEqual(findings('src/cloudforest/open.mjs', source, false), []);
});

test('a joined module with a static declaration uses .mjs', () => {
  const source = 'export const value = 1;';
  assert.deepEqual(findings('src/cloudsunset/part.js', source, true),
    ['src/cloudsunset/part.js: module; use .mjs']);
  assert.deepEqual(findings('src/cloudsunset/part.mjs', source, true), []);
});

test('a joined source missing from discovery does not disappear from the check', () => {
  const path = 'src/shared/missing.js';
  assert.deepEqual(scriptKindFindings(new Map(), new Set([path])),
    ['src/shared/missing.js: joined source is missing; restore it or update the build inputs']);
});

const forestManifest = 'src/cloudforest/build.json';
const sunsetManifest = 'src/cloudsunset/build.json';

function manifest(product, path, parts, deferredLayoutParts) {
  return { product, path, scripts: { parts, deferredLayoutParts } };
}

test('a deferred layout module requires .mjs even without a declaration', () => {
  for (const extension of ['.js', '.mjs']) {
    const path = 'src/cloudforest/probe' + extension;
    const joined = 'src/cloudforest/classic.js';
    const membership = scriptMembership([manifest('cloudforest', forestManifest, [joined], [path])], []);
    const files = new Map([[path, '// Layout module'], [joined, '// Classic part']]);
    assert.deepEqual(scriptKindFindings(files, membership.joined, membership),
      extension === '.js' ? [path + ': module; use .mjs'] : []);
  }
});

test('a separately bundled deferred module is assessed even if no main script imports it', () => {
  const entry='src/cloudforest/board-entry.mjs';
  const deferred='src/cloudforest/board-views-entry.mjs';
  const membership=scriptMembership([{product:'cloudforest',path:forestManifest,
    scripts:{entry,deferred:{entry:deferred}},modules:[entry],deferredModules:[deferred]}],[]);
  assert.deepEqual(scriptKindFindings(new Map([[entry,'']]),membership.joined,membership),
    [deferred+': deferred module is missing; restore it or update the build inputs']);
});

test('an invalid parts array leaves known membership decidable and names unknown judgments', () => {
  const sunset = 'src/cloudsunset/count-index.mjs';
  const deferred = 'src/cloudforest/probe.js';
  const unknown = 'src/cloudforest/unknown.js';
  const membership = scriptMembership([
    manifest('cloudforest', forestManifest, null, [deferred]),
    manifest('cloudsunset', sunsetManifest, [sunset]),
  ], []);
  const files = new Map([[sunset, ''], [deferred, ''], [unknown, '']]);
  assert.deepEqual(scriptKindFindings(files, membership.joined, membership), [
    forestManifest + ': scripts.parts: expected a nonempty array of script paths',
    deferred + ': module; use .mjs',
    unknown + ': extension unassessed because script membership is incomplete',
    sunset + ': joined classic part; use .js',
  ]);
});

test('invalid entries in a manifest array do not erase its valid entries', () => {
  const joined = 'src/cloudsunset/count-index.mjs';
  const membership = scriptMembership([manifest('cloudsunset', sunsetManifest, [null, joined])], []);
  assert.deepEqual(scriptKindFindings(new Map([[joined, '']]), membership.joined, membership), [
    sunsetManifest + ': scripts.parts: invalid script paths',
    joined + ': joined classic part; use .js',
  ]);
});

test('a standalone loader graph member missing from discovery is diagnosed', () => {
  const path = 'src/shared/features/loader-dependency.mjs';
  const membership = scriptMembership([], [], [path]);
  assert.deepEqual(scriptKindFindings(new Map(), membership.joined, membership),
    [path + ': bundled module is missing; restore it or update the build inputs']);
  assert.deepEqual(scriptKindFindings(new Map([[path, 'export const value = 1;']]), membership.joined, membership), []);
});
