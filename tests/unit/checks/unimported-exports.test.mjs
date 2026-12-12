// An export needs a reader outside its declaring module, including the joined browser scope.
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { makeTree, removeTrees, runCheck } from './tree.mjs';

const MODULE = 'src/soup/lib/dates.mjs';
const READER = 'src/soup/features/read.mjs';
const SOURCE = 'export const day = 1;\nexport const month = 2;\n';

describe('unimported exports', () => {
  after(removeTrees);

  it('names an unimported export when its neighbour has a named importer', () => {
    const result = runCheck('unimported-exports', makeTree({
      [MODULE]: SOURCE,
      [READER]: "import { day as today } from '../lib/dates.mjs';\nshow(today);",
    }));
    assert.equal(result.code, 1);
    assert.ok(result.lines.includes('unimported-exports: ' + MODULE + ':2: month has no importer'));
  });

  it('accepts a dynamic destructured import and a re-export read by a test', () => {
    const result = runCheck('unimported-exports', makeTree({
      [MODULE]: SOURCE,
      [READER]: "export { day as today } from '../lib/dates.mjs';",
      'tests/read.test.mjs': "import { today } from '../src/soup/features/read.mjs';\nconst { month: m } = await import('../src/soup/lib/dates.mjs');",
    }));
    assert.equal(result.code, 0, result.lines.join('\n'));
  });

  it('recognises an implicit read by a later joined part but not a word in a comment', () => {
    const result = runCheck('unimported-exports', makeTree({
      [MODULE]: SOURCE,
      [READER]: '// month\nshow(day);',
      'src/soup/build.json': { scripts: { parts: [MODULE, READER] } },
    }));
    assert.equal(result.code, 1);
    assert.ok(result.lines.includes('unimported-exports: ' + MODULE + ':2: month has no importer'));
    assert.ok(!result.lines.some(line => line.includes('day has no importer')));
  });

  it('does not accept a side-effect import or a reference inside its own module', () => {
    const result = runCheck('unimported-exports', makeTree({
      [MODULE]: 'export const day = 1;\nshow(day);',
      [READER]: "import '../lib/dates.mjs';",
    }));
    assert.equal(result.code, 1);
    assert.ok(result.lines.includes('unimported-exports: ' + MODULE + ':1: day has no importer'));
  });

  it('accepts namespace and default imports', () => {
    const result = runCheck('unimported-exports', makeTree({
      [MODULE]: SOURCE + 'export default 3;',
      [READER]: "import value, * as dates from '../lib/dates.mjs';\nshow(value, dates.day, dates.month);",
    }));
    assert.equal(result.code, 0, result.lines.join('\n'));
  });

  it('counts every declared export including aliased destructuring and a declaration list', () => {
    const result = runCheck('unimported-exports', makeTree({
      [MODULE]: 'export const { day: today } = { day: 1 };\nexport const hour = 1, minute = 2;',
      [READER]: "import { today, hour } from '../lib/dates.mjs';",
    }));
    assert.equal(result.code, 1);
    assert.ok(result.lines.includes('unimported-exports: ' + MODULE + ':2: minute has no importer'));
    assert.ok(!result.lines.some(line => line.includes('today has no importer')));
  });

  it('does not count a dynamic import for its effect alone as a namespace reader', () => {
    const result = runCheck('unimported-exports', makeTree({
      [MODULE]: SOURCE,
      [READER]: "await import('../lib/dates.mjs');",
    }));
    assert.equal(result.code, 1);
    assert.ok(result.lines.includes('unimported-exports: ' + MODULE + ':1: day has no importer'));
  });

  it('does not treat an import of a same-spelled name in another module as a reader', () => {
    const result = runCheck('unimported-exports', makeTree({
      [MODULE]: SOURCE,
      'src/soup/lib/other.mjs': 'export const day = 1;',
      [READER]: "import { day } from '../lib/other.mjs';",
    }));
    assert.equal(result.code, 1);
    assert.ok(result.lines.includes('unimported-exports: ' + MODULE + ':1: day has no importer'));
    assert.ok(!result.lines.some(line => line.includes('other.mjs:1: day has no importer')));
  });

  it('counts only the generated loader entry as a supported standalone export', () => {
    const loader = 'src/shared/features/loader.mjs';
    const result = runCheck('unimported-exports', makeTree({
      [loader]: 'export function registerPartsLoader() {}\nexport const unused = 1;',
    }));
    assert.equal(result.code, 1);
    assert.ok(result.lines.includes('unimported-exports: ' + loader + ':2: unused has no importer'));
    assert.ok(!result.lines.some(line => line.includes('registerPartsLoader has no importer')));
  });

  it('refuses an empty tree', () => {
    const result = runCheck('unimported-exports', makeTree());
    assert.equal(result.code, 1);
  });
});
