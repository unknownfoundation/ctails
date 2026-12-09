// Unit tests of the script bundle's build (scripts/build/js.mjs), for the dual-use form: a module of a page and a test is
// a plain .mjs file whose top-level declarations may carry `export` and whose named imports reach earlier parts
// in the same folder or across the app's supported browser code folders. Claims, from the rule:
//   1. The build joins such a part into the page's one function: each `export ` keyword before a top-level declaration
//      is dropped and each allowed import line is dropped, so the bundle runs.
//   2. The same file, imported as a module, gives what the bundle gives.
//   3. A part with no import and no export is joined as it stands; `export` or `import` inside a text or a comment of a
//      part is left as it is.
//   4. A part that imports anything else, or imports in another form, or exports in another form, or imports a module
//      that is not listed before it, or a name the module does not export, fails the build, names the part and the
//      fault, and writes no bundle.
//   5. Any line of a part that holds an `import` or an `export` statement the join does not turn into plain
//      JavaScript (a trailing comment, an import attribute, an indent, another statement before it) fails the build, named;
//      a bundle that is written parses (`node --check`).
//   6. A top-level name declared in two of the joined parts fails the build, naming both parts, the name and the build's
//      own names (KEYBOARD, PARAM) included; the parts of one name each build.
//   7. A declaration list (`export const one = 1, two = 2`) exports every name it declares, a destructuring too.
// Each test builds its own copy of the build script in a made-up root, so no site of the repository is built.
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import { familyPress, soundScript } from '../../../scripts/build/sound.mjs';
import { copySourceFiles } from '../checks/tree.mjs';

const REPOSITORY = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SITE = 'demo';
const BUNDLE = 'demo/app.js';
const LIB = 'src/family/lib';
const CORE = 'src/apps/demo/features/core.js';
const FAILED = 1;
const TIMES_TWO = 2;
const TIMES_THREE = 3;
const INPUT = 3;
const EXPECTED_RESULT = 12;
const SIX_TIMES_INPUT = 18;
const SEVEN = 7;

const DOUBLE = `// doubles\nexport function double(n) { return n * ${TIMES_TWO}; }\n`;
const QUADRUPLE = `// four times\nimport { double } from './double.mjs';\n\nexport function quadruple(n) { return double(double(n)); }\n`;
const CORE_USES_QUADRUPLE = `out.result = quadruple(${INPUT});\n`;
const PARTS_OF_FOUR = [`${LIB}/double.mjs`, `${LIB}/quadruple.mjs`, CORE];

const roots = [];
after(() => { for (const root of roots) rmSync(root, { recursive: true, force: true }); });

// a made-up repository holding the build script and the files given: path from the root → text
function makeRoot(files, parts, settings = {}) {
  const root = mkdtempSync(join(tmpdir(), 'js-test-'));
  roots.push(root);
  copySourceFiles(root);
  mkdirSync(join(root, 'scripts', 'build'), { recursive: true });
  for (const file of ['js.mjs', 'code-walk.mjs', 'review-addresses.mjs', 'registered-queries.mjs']) {
    copyFileSync(join(REPOSITORY, 'scripts', 'build', file), join(root, 'scripts', 'build', file));
  }
  const all = { ...files, 'src/apps/demo/build.json': JSON.stringify({ scripts: { out: BUNDLE, head: ['demo'], parts, ...settings } }) };
  for (const [path, text] of Object.entries(all)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

function build(root, mode = process.env.SITE_REVIEW_ADDRESSES ?? '') {
  const run = spawnSync(process.execPath, [join(root, 'scripts', 'build', 'js.mjs'), SITE], {
    encoding: 'utf8', env: { ...process.env, SITE_REVIEW_ADDRESSES: mode },
  });
  const bundlePath = join(root, 'src/apps', SITE, 'dist', BUNDLE);
  return { status: run.status, stderr: run.stderr, bundlePath, written: existsSync(bundlePath), text: existsSync(bundlePath) ? readFileSync(bundlePath, 'utf8') : '' };
}

// whether node reads the written bundle as a script
const parses = (bundlePath) => spawnSync(process.execPath, ['--check', bundlePath]).status === 0;

function runBundle(text) {
  const out = {};
  runInNewContext(text, { out });
  return out;
}

describe('js', () => {
  it('a built script states its origin without naming any source file', () => {
    const part = 'out.result = 17;\n';
    const built = build(makeRoot({ [CORE]: part }, [CORE]));
    assert.equal(built.status, 0, built.stderr);
    assert.equal(runBundle(built.text).result, 17);
    const header = built.text.split('\n').filter(line => line.startsWith('//'));
    assert.ok(header.some(line => /built/i.test(line) && /(?:not|nobody).*edit.*by hand/i.test(line)), header.join('\n'));
    assert.doesNotMatch(header.join('\n'), /(?:[\w.-]+\/)+[\w.-]+|\b[\w-]+\.(?:js|mjs|json)\b/);
  });

  it('moving and renaming a listed script part preserves the delivered bytes', () => {
    const part = 'out.result = 17;\n';
    const moved = 'src/apps/demo/components/result/result.js';
    const root = makeRoot({ [CORE]: part }, [CORE]);
    const reference = build(root);
    assert.equal(reference.status, 0, reference.stderr);
    assert.equal(runBundle(reference.text).result, 17);
    const bytes = readFileSync(reference.bundlePath);
    mkdirSync(dirname(join(root, moved)), { recursive: true });
    renameSync(join(root, CORE), join(root, moved));
    const manifestPath = join(root, 'src/apps/demo/build.json');
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    manifest.scripts.parts = [moved];
    writeFileSync(manifestPath, JSON.stringify(manifest));
    rmSync(reference.bundlePath);
    const candidate = build(root);
    assert.equal(candidate.status, 0, candidate.stderr);
    assert.deepEqual(readFileSync(candidate.bundlePath), bytes);
  });

  it('a part with exported declarations and a sibling import is joined without the keyword and the import, and the bundle runs', () => {
    const built = build(makeRoot({ [`${LIB}/double.mjs`]: DOUBLE, [`${LIB}/quadruple.mjs`]: QUADRUPLE, [CORE]: CORE_USES_QUADRUPLE }, PARTS_OF_FOUR));
    assert.equal(built.status, 0, built.stderr);
    assert.doesNotMatch(built.text, /^\s*(export|import)\s/m);
    assert.equal(parses(built.bundlePath), true);
    assert.match(built.text, /function double\(n\)/);
    assert.match(built.text, /function quadruple\(n\)/);
    assert.equal(runBundle(built.text).result, EXPECTED_RESULT);
  });

  it('the file imported as a module gives what the bundle gives', async () => {
    const root = makeRoot({ [`${LIB}/double.mjs`]: DOUBLE, [`${LIB}/quadruple.mjs`]: QUADRUPLE, [CORE]: CORE_USES_QUADRUPLE }, PARTS_OF_FOUR);
    const { quadruple } = await import(pathToFileURL(join(root, LIB, 'quadruple.mjs')).href);
    assert.equal(quadruple(INPUT), EXPECTED_RESULT);
    assert.equal(runBundle(build(root).text).result, quadruple(INPUT));
  });

  it('a sibling module whose filename has a second dot is joined and runs', () => {
    const sibling = `${LIB}/double.v2.mjs`;
    const part = `${LIB}/quadruple.mjs`;
    const built = build(makeRoot({ [sibling]: DOUBLE, [part]: QUADRUPLE.replace('./double.mjs', './double.v2.mjs'), [CORE]: CORE_USES_QUADRUPLE }, [sibling, part, CORE]));
    assert.equal(built.status, 0, built.stderr);
    assert.equal(runBundle(built.text).result, EXPECTED_RESULT);
  });

  it('an import that spans several lines is dropped whole', () => {
    const arithmetic = `export function double(n) { return n * ${TIMES_TWO}; }\nexport function triple(n) { return n * ${TIMES_THREE}; }\n`;
    const six = `import {\n  double,\n  triple,\n} from './arithmetic.mjs';\nexport function six(n) { return double(triple(n)); }\n`;
    const files = { [`${LIB}/arithmetic.mjs`]: arithmetic, [`${LIB}/six.mjs`]: six, [CORE]: `out.result = six(${INPUT});\n` };
    const built = build(makeRoot(files, [`${LIB}/arithmetic.mjs`, `${LIB}/six.mjs`, CORE]));
    assert.equal(built.status, 0, built.stderr);
    assert.doesNotMatch(built.text, /^\s*import\b|from '\.\//m);
    assert.doesNotMatch(built.text, /^\s*(double|triple),$/m);
    assert.equal(parses(built.bundlePath), true);
    assert.equal(runBundle(built.text).result, SIX_TIMES_INPUT);
  });

  it('LY.04 joins manifest-ordered imports from a feature or component to its app library and between app components', () => {
    const library = 'src/apps/demo/lib/double.mjs';
    const question = 'src/apps/demo/components/question/question-view.mjs';
    const report = 'src/apps/demo/components/end-report/report-view.mjs';
    const feature = 'src/apps/demo/features/count.mjs';
    const files = {
      [library]: DOUBLE,
      [question]: "import { double } from '../../lib/double.mjs';\nexport const shown = double(3);\n",
      [report]: "import { shown } from '../question/question-view.mjs';\nexport const reported = shown;\n",
      [feature]: "import { double } from '../lib/double.mjs';\nexport const counted = double(3);\n",
      [CORE]: 'out.result = reported + counted;\n',
    };
    const built = build(makeRoot(files, [library, question, report, feature, CORE]));
    assert.equal(built.status, 0, built.stderr);
    assert.doesNotMatch(built.text, /^\s*(export|import)\s/m);
    assert.equal(runBundle(built.text).result, EXPECTED_RESULT);
  });

  it('LY.04 refuses a cross-folder import unless the manifest lists its dependency earlier', () => {
    const library = 'src/apps/demo/lib/double.mjs';
    const feature = 'src/apps/demo/features/count.mjs';
    const files = {
      [library]: DOUBLE,
      [feature]: "import { double } from '../lib/double.mjs';\nexport const counted = double(3);\n",
    };
    const later = build(makeRoot(files, [feature, library]));
    assert.equal(later.status, FAILED);
    assert.match(later.stderr, /imports \.\.\/lib\/double\.mjs, which the list names after it/);
    assert.equal(later.written, false);

    const omitted = build(makeRoot(files, [feature]));
    assert.equal(omitted.status, FAILED);
    assert.match(omitted.stderr, /imports \.\.\/lib\/double\.mjs, which the list does not name/);
    assert.equal(omitted.written, false);
  });

  it('can omit comment lines without changing visible text or dropping directives', () => {
    const part = [
      '// Source commentary',
      'out.result = `first',
      '// This line is visible',
      '${`nested',
      '// This line is also visible',
      '`}`;',
      '  // Another source comment',
      '  // @preserve',
    ].join('\n') + '\n';
    const built = build(makeRoot({ [CORE]: part }, [CORE], { stripLineComments: true }));
    assert.equal(built.status, 0, built.stderr);
    assert.doesNotMatch(built.text, /Source commentary|Another source comment/);
    assert.match(built.text, /@preserve/);
    assert.equal(runBundle(built.text).result, 'first\n// This line is visible\nnested\n// This line is also visible\n');
  });

  it('a part with no import and no export is joined as it stands', () => {
    const part = `var counter = ${INPUT};\nout.counter = counter + 1;\n`;
    const built = build(makeRoot({ [CORE]: part }, [CORE]));
    assert.equal(built.status, 0, built.stderr);
    assert.ok(built.text.includes(`${part.replace(/\n$/, '')}\n`), built.text);
  });

  it('the words export and import inside a text or a comment of a part are left as they are', () => {
    const part = `var note = 'export const x = 1; import { y } from "./y.mjs";';\n  // export default is refused; import { z } from './z.mjs' too\nout.note = note;\n`;
    const built = build(makeRoot({ [CORE]: part }, [CORE]));
    assert.equal(built.status, 0, built.stderr);
    assert.ok(built.text.includes(part.replace(/\n$/, '')), built.text);
    assert.equal(runBundle(built.text).note, "export const x = 1; import { y } from \"./y.mjs\";");
  });

  const REFUSED = [
    ['a Node built-in', `import { readFileSync } from 'node:fs';\nexport function load() { return readFileSync; }\n`, 'node:fs'],
    ['a module of the folder above', `import { double } from '../double.mjs';\nexport function again() { return double; }\n`, '../double.mjs'],
    ['a module in a folder below', `import { double } from './deeper/double.mjs';\nexport function again() { return double; }\n`, './deeper/double.mjs'],
    ['a package by its name', `import { double } from 'double';\nexport function again() { return double; }\n`, 'double'],
    ['a sibling that is not a .mjs file', `import { double } from './double.js';\nexport function again() { return double; }\n`, './double.js'],
    ['a name the sibling does not export', `import { triple } from './double.mjs';\nexport function again() { return triple; }\n`, 'triple'],
    ['a sibling under another name', `import { double as twice } from './double.mjs';\nexport function again() { return twice; }\n`, 'double as twice'],
    ['a sibling with no name in its braces', `import {} from './double.mjs';\nexport function again() { return 1; }\n`, '"{}"'],
    ['a sibling import with a comment after it', `import { double } from './double.mjs'; // the sibling it uses\nexport function again() { return double; }\n`, '// the sibling it uses'],
    ['an import attribute', `import rules from './rules.json' with { type: 'json' };\nexport function again() { return rules; }\n`, "with { type: 'json' }"],
    ['an import that is indented', `  import { double } from './double.mjs';\nexport function again() { return double; }\n`, "import { double } from './double.mjs';"],
    ['an export that is indented', `  export function again() { return 1; }\n`, 'export function again'],
    ['an import after another statement on its line', `const once = 1; import { double } from './double.mjs';\nexport function again() { return double + once; }\n`, 'again.mjs'],
    ['a sibling by its default', `import double from './double.mjs';\nexport function again() { return double; }\n`, './double.mjs'],
    ['a sibling as a namespace', `import * as sibling from './double.mjs';\nexport function again() { return sibling; }\n`, './double.mjs'],
    ['a sibling for its effect alone', `import './double.mjs';\nexport function again() { return 1; }\n`, './double.mjs'],
    ['a default export', `export default function again() { return 1; }\n`, 'export default'],
    ['a list of exports', `function again() { return 1; }\nexport { again };\n`, 'export {'],
  ];
  for (const [what, source, named] of REFUSED) {
    it(`a part that has ${what} fails the build, names the part and the fault, and writes no bundle`, () => {
      const built = build(makeRoot({ [`${LIB}/double.mjs`]: DOUBLE, [`${LIB}/again.mjs`]: source, [CORE]: 'out.result = 1;\n' }, [`${LIB}/double.mjs`, `${LIB}/again.mjs`, CORE]));
      assert.equal(built.status, FAILED, built.stderr);
      assert.ok(built.stderr.includes(`${LIB}/again.mjs`), built.stderr);
      assert.ok(built.stderr.includes(named), built.stderr);
      assert.equal(built.written, false);
    });
  }

  it('a sibling that is not in the list fails the build, naming it', () => {
    const built = build(makeRoot({ [`${LIB}/double.mjs`]: DOUBLE, [`${LIB}/quadruple.mjs`]: QUADRUPLE }, [`${LIB}/quadruple.mjs`]));
    assert.equal(built.status, FAILED, built.stderr);
    assert.ok(built.stderr.includes('./double.mjs'), built.stderr);
    assert.equal(built.written, false);
  });

  it('a sibling listed after the part that imports it fails the build, naming it', () => {
    const built = build(makeRoot({ [`${LIB}/double.mjs`]: DOUBLE, [`${LIB}/quadruple.mjs`]: QUADRUPLE }, [`${LIB}/quadruple.mjs`, `${LIB}/double.mjs`]));
    assert.equal(built.status, FAILED, built.stderr);
    assert.ok(built.stderr.includes('./double.mjs'), built.stderr);
    assert.equal(built.written, false);
  });

  const SAME_NAME = [
    ['a constant of the same name', 'const STEP = 1;\nexport function stepOne() { return STEP; }\n', 'const STEP = 2;\nexport function stepTwo() { return STEP; }\n', 'STEP'],
    ['a function of the same name', 'function helper() { return 1; }\nexport function useOne() { return helper(); }\n', 'function helper() { return 2; }\nexport function useTwo() { return helper(); }\n', 'helper'],
    ['a name that one declaration list holds and the other declares alone', 'const one = 1, two = 2;\nexport function useOne() { return one + two; }\n', 'const two = 3;\nexport function useTwo() { return two; }\n', 'two'],
    ['a name that one destructuring holds and the other declares alone', 'const { left, right: other } = { left: 1, right: 2 };\nexport function useOne() { return left + other; }\n', 'const other = 3;\nexport function useTwo() { return other; }\n', 'other'],
    ['an exported name of the same name', 'export const SIZE = 1;\n', 'export const SIZE = 2;\n', 'SIZE'],
  ];
  for (const [what, first, second, name] of SAME_NAME) {
    it(`two parts that each declare ${what} fail the build, naming the name and both parts, and write no bundle`, () => {
      const built = build(makeRoot({ [`${LIB}/first.mjs`]: first, [`${LIB}/second.mjs`]: second, [CORE]: 'out.result = 1;\n' }, [`${LIB}/first.mjs`, `${LIB}/second.mjs`, CORE]));
      assert.equal(built.status, FAILED, built.stderr);
      assert.ok(built.stderr.includes(`"${name}"`), built.stderr);
      assert.ok(built.stderr.includes(`${LIB}/first.mjs`), built.stderr);
      assert.ok(built.stderr.includes(`${LIB}/second.mjs`), built.stderr);
      assert.equal(built.written, false);
    });
  }

  it('two feature parts written inside the bundle, at an indent, that each declare one name fail the build, naming both', () => {
    const files = { 'src/apps/demo/features/one.js': '  var shared = 1;\n', 'src/apps/demo/features/two.js': '  var shared = 2;\n' };
    const built = build(makeRoot(files, ['src/apps/demo/features/one.js', 'src/apps/demo/features/two.js']));
    assert.equal(built.status, FAILED, built.stderr);
    assert.ok(built.stderr.includes('src/apps/demo/features/one.js') && built.stderr.includes('src/apps/demo/features/two.js'), built.stderr);
    assert.equal(built.written, false);
  });

  it('a part that declares a name the build sets itself (PARAM) fails the build, naming the build', () => {
    const files = { 'src/apps/demo/pages.json': JSON.stringify({ pages: { 'index.html': { params: { view: 'x' } } }, states: [] }), [CORE]: '  var PARAM = 1;\n' };
    const built = build(makeRoot(files, [CORE]));
    assert.equal(built.status, FAILED, built.stderr);
    assert.ok(built.stderr.includes('"PARAM"') && built.stderr.includes(CORE) && built.stderr.includes('the build'), built.stderr);
  });

  it('parts that declare different names, and a name a function holds inside itself, build and parse', () => {
    const files = { [`${LIB}/first.mjs`]: 'export function inner() { const STEP = 1; return STEP; }\n', [`${LIB}/second.mjs`]: 'const STEP = 2;\nexport function outer() { return STEP + inner(); }\n', [CORE]: 'out.result = outer();\n' };
    const built = build(makeRoot(files, [`${LIB}/first.mjs`, `${LIB}/second.mjs`, CORE]));
    assert.equal(built.status, 0, built.stderr);
    assert.equal(parses(built.bundlePath), true);
    assert.equal(runBundle(built.text).result, TIMES_THREE);
  });

  it('a part imports the second name of an exported declaration list', () => {
    const files = {
      [`${LIB}/lister.mjs`]: 'export const one = 1, two = 2;\n',
      [`${LIB}/user.mjs`]: "import { two } from './lister.mjs';\nexport function getTwo() { return two; }\n",
      [CORE]: 'out.result = getTwo();\n',
    };
    const built = build(makeRoot(files, [`${LIB}/lister.mjs`, `${LIB}/user.mjs`, CORE]));
    assert.equal(built.status, 0, built.stderr);
    assert.equal(parses(built.bundlePath), true);
    assert.equal(runBundle(built.text).result, TIMES_TWO);
  });

  it('a part imports a name of an exported destructuring, and a name of a list that spans lines and holds a comma in a text', () => {
    const files = {
      [`${LIB}/lister.mjs`]: "export const { left, right: other = 5 } = { left: 1 };\nexport const text = 'x, y',\n  pair = [1, 2];\n",
      [`${LIB}/user.mjs`]: "import { other, pair } from './lister.mjs';\nexport function getBoth() { return other + pair.length; }\n",
      [CORE]: 'out.result = getBoth();\n',
    };
    const built = build(makeRoot(files, [`${LIB}/lister.mjs`, `${LIB}/user.mjs`, CORE]));
    assert.equal(built.status, 0, built.stderr);
    assert.equal(runBundle(built.text).result, SEVEN);
  });

  it('N034 reports a missing sibling export and keeps the previous bundle', () => {
    const sibling = `${LIB}/lister.mjs`;
    const importer = `${LIB}/user.mjs`;
    const files = {
      [sibling]: 'export const one = 1, two = 2, three = 3;\n',
      [importer]: "import { three } from './lister.mjs';\nexport function getThree() { return three; }\n",
    };
    const root = makeRoot(files, [sibling, importer]);
    const original = build(root);
    assert.equal(original.status, 0, original.stderr);
    assert.match(original.text, /three = 3/);
    writeFileSync(join(root, sibling), 'export const one = 1, two = 2;\nconst three = 3;\n');
    const refused = build(root);
    assert.equal(refused.status, FAILED, refused.stderr);
    assert.equal(refused.stderr.trim(), `js: ${importer}: imports "three", which ./lister.mjs does not export`);
    assert.equal(refused.text, original.text);
  });

  for (const [mode, expected] of [['', false], ['1', true]]) {
    it('RR.01 a typed review query opens a state only in the opted-in build ' + JSON.stringify(mode), () => {
      const registry = 'src/apps/demo/pages.json';
      const root = makeRoot({
        [registry]: JSON.stringify({ pages: { 'demo/index.html': { params: { notice: 'Review notice' } } }, states: [] }),
        [CORE]: 'out.open = REVIEW_QUERY.has(PARAM.notice);\n',
      }, [CORE]);
      const built = build(root, mode);
      assert.equal(built.status, 0, built.stderr);
      const out = {};
      runInNewContext(built.text, { out, URLSearchParams, location: { search: '?notice=1' } });
      assert.equal(out.open, expected);
    });
  }
});

describe('sound script provenance', () => {
  it('the product sound script preserves its settings without naming source files', () => {
    const settings = { sounds: {} };
    const text = soundScript({ title: 'Product sound', from: 'src/family/features/sound.js and config/sounds.json', settings, api: 'ProductSound' });
    assert.ok(text.includes(`const SETTINGS = ${JSON.stringify(settings)};`));
    assert.ok(text.includes("const API = 'ProductSound';"));
    assert.doesNotMatch(text, /src\/family\/features\/sound\.js|config\/sounds\.json|\bsound\.js\b|\bsounds\.json\b/);
  });

  it('the family press script names no source file', () => {
    const text = familyPress();
    assert.ok(text.includes("const API = 'FamilySound';"));
    assert.doesNotMatch(text, /(?:src\/family\/|config\/sounds\.json|\b(?:press-sound|sound)\.js\b|\bsounds\.json\b)/);
  });
});
