// Product guides describe registered review states and actions.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { registryDocs } from '../../../scripts/generate/docs.mjs';

const products = ['cloudballoon', 'cloudforest', 'cloudsoup', 'cloudsunset'];
const root = new URL('../../../', import.meta.url);

describe('generated product guides', () => {
  it('VF.02 quotes the current Cloud Balloon setup, pause and leave controls', async () => {
    const guides = new Map(await registryDocs('cloudballoon'));
    const states = guides.get('docs/cloudballoon/states.md');
    assert.match(states, /away opens “Paused” after a hidden tab/);
    assert.match(states, /selected under “Time to answer”/);
    assert.match(guides.get('docs/cloudballoon/cases.md'), /Press Keep answering\. Press Escape\./);
    assert.match(readFileSync(new URL('docs/cloudballoon/rules/quiz.md', root), 'utf8'),
      /“Missed answers” lists each missed question/);
    assert.match(readFileSync(new URL('docs/family/acceptance.md', root), 'utf8'),
      /The ordinary report puts Retry missed on the left and Start new on the right/);
  });

  it('shows one generic date-dial address and links its named fixture months', async () => {
    const guide = new Map(await registryDocs('cloudsunset')).get('docs/cloudsunset/states.md');
    assert.equal(guide.match(/^\| `\?at=<year>-<month>`/gm)?.length, 1);
    assert.match(guide, /\[page registry\]\(\.\.\/\.\.\/src\/apps\/cloudsunset\/pages.json\)/);
    for (const purpose of ['Past version-deadline view', 'Ended view', 'Dimmed first period']) assert.ok(guide.includes(purpose), purpose);
  });

  it('describes every scene action in reader language', async () => {
    for (const product of products) {
      const guide = new Map(await registryDocs(product)).get(`docs/${product}/cases.md`);
      for (const suite of ['presses', 'motion']) {
        const scenes = JSON.parse(readFileSync(new URL(`tests/${suite}/${product}.json`, root)));
        for (const { name, steps } of scenes) {
          for (const { instruction } of steps) {
            assert.ok(instruction?.trim(), `${product}: ${name}`);
            assert.ok(guide.includes(instruction), instruction);
          }
        }
      }
    }
    const forest = new Map(await registryDocs('cloudforest')).get('docs/cloudforest/cases.md');
    assert.match(forest, /Play the deal cue four times at spaced intervals\./);
    assert.doesNotMatch(forest, /Play the registered sound cues in order|Press `[#.]/);
  });

  it('describes Soup fixtures without maintaining catalogue counts or quoting the figure', async () => {
    const guide = new Map(await registryDocs('cloudsoup')).get('docs/cloudsoup/states.md');
    assert.doesNotMatch(guide, /\b\d+ groups?\b|\b\d+ services?\b|five-minute maximum/);
    assert.match(guide, /Facts shows the Standard Workflows execution history retention figure\./);
  });

  it('keeps only the settings link in the generated footer of each Forest rule sheet', async () => {
    const rules = (await registryDocs('cloudforest')).filter(([path]) => path.startsWith('docs/cloudforest/rules/'));
    assert.ok(rules.length);
    for (const [path, text] of rules) {
      assert.match(text, /\[configuration reference\]\(\.\.\/config\.md\)/, path);
      assert.doesNotMatch(text.match(/The \[configuration reference\].*$/m)?.[0] ?? '', /\.\.\/data\.md/, path);
    }
  });
});
