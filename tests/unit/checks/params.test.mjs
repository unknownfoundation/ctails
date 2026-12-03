// Unit tests of the params check (scripts/check/params.mjs), on made trees. Claims, from its header:
//   1. A site whose script reads each registered parameter by `PARAM.<name>`, with the family's sound part naming its
//      own, ends green on `N registered parameters read, N script parts read, 0 findings`.
//   2. A tree with no registered parameter and no script part ends red with the reason for each unit.
//   3. A parameter a part reads by a name it writes is a finding; so is a `PARAM.<name>` the registry lacks and a
//      registered parameter no part reads.
//   4. A sound part that names no `SOUND_PARAM` is a finding.
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { makeTree, runCheck, removeTrees } from './tree.mjs';

const CORE = 'src/apps/soup/features/core.js';
const tree = (changes = {}) => makeTree({
  'src/family/features/sound.js': "// sound\nconst SOUND_PARAM = 'sound';\n",
  'src/apps/soup/pages.json': { pages: { 'soup/index.html': { name: 'Home', is: 'the page', params: { sound: 'audio', find: 'a query' } } }, states: [] },
  'src/apps/soup/build.json': { scripts: { parts: [CORE] } },
  [CORE]: '// core\nconst q = PARAM.find;\n',
  ...changes,
});

describe('params check', () => {
  after(removeTrees);

  it('N158 names the misspelt parameter in its bundled part and keeps the valid read', () => {
    const second = 'src/apps/soup/features/search.js';
    const run = parameter => runCheck('params', tree({
      'src/apps/soup/build.json': { scripts: { parts: [CORE, second] } },
      [second]: `const query = params.get(PARAM.${parameter});`,
    }));
    const planted = run('fnd');
    assert.equal(planted.code, 1, planted.stderr);
    assert.deepEqual(planted.lines, [
      `params: ${second}: reads PARAM.fnd, which src/apps/soup/pages.json does not register`,
      'params: 2 registered parameters read, 2 script parts read, 1 finding',
    ]);
    const lawful = run('find');
    assert.equal(lawful.code, 0, lawful.stderr);
    assert.equal(lawful.last, 'params: 2 registered parameters read, 2 script parts read, 0 findings');
  });

  it('ends green where each registered parameter is read by its name, naming the parameters and parts read', () => {
    const result = runCheck('params', tree());
    assert.equal(result.code, 0);
    assert.equal(result.last, 'params: 2 registered parameters read, 1 script parts read, 0 findings');
  });

  it('ends red, naming a reason for each unit, on a tree with no parameter and no part', () => {
    const result = runCheck('params', makeTree());
    assert.equal(result.code, 1);
    assert.ok(result.lines.includes('params: read no registered parameters: no pages.json registers a parameter'));
    assert.ok(result.lines.includes('params: read no script parts: no build.json lists a script part'));
  });

  it('finds a parameter a part reads by a name it writes', () => {
    const result = runCheck('params', tree({ [CORE]: "// core\nconst q = PARAM.find;\nconst z = params.get('find');\n" }));
    assert.ok(result.lines.includes('params: src/apps/soup/features/core.js: reads the parameter "find" by a name it writes; read PARAM.find'));
  });

  it('finds a PARAM name the registry lacks and a registered parameter no part reads', () => {
    const result = runCheck('params', tree({ [CORE]: '// core\nconst q = PARAM.other;\n' }));
    assert.ok(result.lines.includes('params: src/apps/soup/features/core.js: reads PARAM.other, which src/apps/soup/pages.json does not register'));
    assert.ok(result.lines.includes('params: src/apps/soup/pages.json: registers "find", which no part of its script reads'));
  });

  it('finds a sound part that names no parameter of its own', () => {
    const result = runCheck('params', tree({ 'src/family/features/sound.js': '// sound\n' }));
    assert.ok(result.lines.includes("params: src/family/features/sound.js: holds no SOUND_PARAM, the name of the parameter the family's sound reads"));
  });
});
