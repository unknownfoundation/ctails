// Exercise the freshness command over generated guides in a made tree.
import assert from 'node:assert/strict';
import { appendFileSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { designSystemSites, renderDesignSystems } from '../../../../scripts/generate/ui-design-system.mjs';
import { makeTree, removeTrees, runCheck } from '../../checks/tree.mjs';

const GENERATOR = 'scripts/generate/ui-design-system.mjs';
const SOUP_GUIDE = 'docs/cloudsoup/ui-design-system.html';
const FOREST_GUIDE = 'docs/cloudforest/ui-design-system.html';
const summary = 'ui-design-system: ';
const stale = path => summary + path + ': regenerate with node scripts/generate/ui-design-system.mjs';

function guideTree() {
  const productTokens = designSystemSites.filter(site => site !== 'family').map(site => [
    `src/apps/${site}/${site}.tokens.json`, { items: [] },
  ]);
  const guides = designSystemSites.flatMap(site => [
    [`docs/${site}/ui-design-system.source.md`, `# Guide for ${site}\n\n## Shape {#shape}\n\nEach specimen has a caption.\n`],
    [`docs/${site}/ui-design-system.html`, ''],
  ]);
  const root = makeTree({
    ...Object.fromEntries([...productTokens, ...guides]),
    'src/family/assets/fonts/fonts.css': '',
    'src/family/assets/fonts/ofl.txt': 'Font licence fixture',
    'src/family/tokens/scale.tokens.json': { items: [] },
    'src/family/tokens/palettes.tokens.json': { items: [] },
    'src/family/tokens/components.tokens.json': { items: [] },
    'src/family/tokens/interaction.tokens.json': { items: [] },
    'scripts/generate/design-system/document.css': '',
    'scripts/generate/design-system/frame.css': '',
    'scripts/generate/design-system/frame.js': '',
  });
  symlinkSync(fileURLToPath(new URL('../../../../' + GENERATOR, import.meta.url)), join(root, GENERATOR));
  for (const { path, html } of renderDesignSystems(root)) writeFileSync(join(root, path), html);
  return root;
}

describe('design system freshness check', () => {
  after(removeTrees);

  it('R12 counts all five rendered guides and names the only stale output', () => {
    const root = guideTree();
    const lawful = runCheck('ui-design-system', root);
    assert.equal(lawful.code, 0, lawful.stderr);
    assert.deepEqual(lawful.lines, [summary + '5 pages read, 0 findings']);

    appendFileSync(join(root, SOUP_GUIDE), 'x');
    const planted = runCheck('ui-design-system', root);
    assert.equal(planted.code, 1, planted.stderr);
    assert.deepEqual(planted.lines, [stale(SOUP_GUIDE), summary + '5 pages read, 1 finding']);
  });

  it('R12 reads one rendered guide in a product scope and only reports its stale bytes', () => {
    const root = guideTree();
    appendFileSync(join(root, FOREST_GUIDE), 'x');
    const lawful = runCheck('ui-design-system', root, ['cloudsoup']);
    assert.equal(lawful.code, 0, lawful.stderr);
    assert.deepEqual(lawful.lines, [summary + '1 page read, 0 findings in cloudsoup']);

    appendFileSync(join(root, SOUP_GUIDE), 'x');
    const planted = runCheck('ui-design-system', root, ['cloudsoup']);
    assert.equal(planted.code, 1, planted.stderr);
    assert.deepEqual(planted.lines, [stale(SOUP_GUIDE), summary + '1 page read, 1 finding in cloudsoup']);
  });

  it('R12 reads one guide source before rendering, even if another source is invalid', () => {
    const root = guideTree();
    const forestSource = 'docs/cloudforest/ui-design-system.source.md';
    writeFileSync(join(root, forestSource), 'Missing document title');
    const scoped = runCheck('ui-design-system', root, ['cloudsoup']);
    assert.equal(scoped.code, 0, scoped.stderr || scoped.lines.join('\n'));
    assert.deepEqual(scoped.lines, [summary + '1 page read, 0 findings in cloudsoup']);
    const owning = runCheck('ui-design-system', root, ['cloudforest']);
    assert.equal(owning.code, 1, owning.stderr);
    assert.ok(owning.lines.some(line => line.includes(`${forestSource}:1: the document needs a title`)));
  });

  it('reports a renderer failure when an applicable source cannot be read', () => {
    const root = guideTree();
    writeFileSync(join(root, 'docs/cloudsoup/ui-design-system.source.md'), 'A guide without a marked title');
    const failed = runCheck('ui-design-system', root, ['cloudsoup']);
    assert.equal(failed.code, 1, failed.stderr);
    assert.deepEqual(failed.lines, [
      summary + 'rendering the cloudsoup design guide: docs/cloudsoup/ui-design-system.source.md:1: the document needs a title',
      summary + '0 pages read, 1 finding in cloudsoup',
    ]);
  });

  it('names the generator when its module lacks the design-guide exports', () => {
    const root = guideTree();
    const generator = join(root, GENERATOR);
    unlinkSync(generator);
    writeFileSync(generator, 'export const renderDesignSystems = () => [];');
    const result = runCheck('ui-design-system', root, ['cloudsoup']);
    assert.equal(result.code, 1, result.stderr);
    assert.deepEqual(result.lines, [
      summary + `loading ${GENERATOR}: expected designSystemSites and renderDesignSystems exports`,
      summary + '0 pages read, 1 finding in cloudsoup',
    ]);
  });

  it('keeps the renderer cause when a guide directive fails', () => {
    const root = guideTree();
    writeFileSync(join(root, 'docs/cloudsoup/ui-design-system.source.md'), '# Soup\n\n## Test {#test}\n@tokens unknown\n');
    const result = runCheck('ui-design-system', root, ['cloudsoup']);
    assert.equal(result.code, 1, result.stderr);
    assert.match(result.lines[0], /rendering the cloudsoup design guide: .*ui-design-system.source.md:4: Unknown token group unknown$/);
    assert.equal(result.last, summary + '0 pages read, 1 finding in cloudsoup');
    assert.match(result.stderr, /at renderTokens/);
  });

  it('refuses a successful renderer with no applicable pages', () => {
    const root = makeTree({
      'src/apps/cloudsoup/.keep': '',
      'scripts/generate/ui-design-system.mjs': 'export const designSystemSites = ["cloudsoup"]; export const renderDesignSystems = () => [];',
    });
    for (const args of [[], ['cloudsoup']]) {
      const result = runCheck('ui-design-system', root, args);
      assert.equal(result.code, 1, result.lines.join('\n'));
      assert.match(result.lines.join('\n'), /read no pages:.*design guide/);
    }
  });

  it('reports System nonapplicability without a fabricated site read', () => {
    const root = makeTree({ 'src/apps/system/.keep': '' });
    const direct = runCheck('ui-design-system', root, ['system']);
    assert.equal(direct.code, 0);
    assert.equal(direct.last, 'ui-design-system: 0 pages read, 0 findings in system');
    assert.ok(direct.lines.includes('ui-design-system: system: out of scope (no design guide)'));
  });

  it('refuses an unknown guide scope', () => {
    const bad = runCheck('ui-design-system', guideTree(), ['cloudsop']);
    assert.equal(bad.code, 1, bad.stderr);
    assert.deepEqual(bad.lines, [
      summary + 'cloudsop: no design guide for the selected scope',
      summary + '0 pages read, 1 finding in cloudsop',
    ]);
  });
});
