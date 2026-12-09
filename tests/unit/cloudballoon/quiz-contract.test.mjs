// The quiz’s distinct engine responsibilities have separate modules.
import { resolveSourceUrl } from '../../lib/roots.mjs';
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const repository = new URL('../../../', import.meta.url);

it('The area loader and verdict evidence each have one module', async () => {
  const folder = new URL('src/apps/cloudballoon/', repository);
  const modules = ['draw-questions', 'quiz', 'quiz-time', 'evidence', 'load-areas'].map(name => 'lib/' + name + '.mjs');
  for (const name of [...modules, 'features/answers.mjs']) {
    const source = readFileSync(resolveSourceUrl(new URL(name, folder)), 'utf8');
    assert.doesNotMatch(source, /\b[qcl]\b|\n\n\n/, name);
  }
});
