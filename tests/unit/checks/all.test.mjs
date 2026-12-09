// The aggregate preserves the children's arguments, count lines and exit codes, even after a failure.
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkFiles } from '../../../scripts/check/all.mjs';
import { copySourceFiles, fixtureGit, makeTree, removeTrees, runCheck } from './tree.mjs';

const runner = readFileSync(new URL('../../../scripts/check/all.mjs', import.meta.url), 'utf8');
const places = readFileSync(new URL('../../../scripts/build/places.mjs', import.meta.url), 'utf8');
const nodeVersion = readFileSync(new URL('../../../scripts/build/node-version.mjs', import.meta.url), 'utf8');
const run = (files, site = 'soup', flags = []) => {
  const input = Object.fromEntries(Object.entries(files).map(([name, text]) =>
    [name.includes('/') ? name : 'scripts/check/' + name, text]));
  const root = makeTree({
    'scripts/check/all.mjs': runner, 'scripts/build/places.mjs': places, 'scripts/build/node-version.mjs': nodeVersion,
    'src/apps/soup/.keep': '', ...input,
  });
  copySourceFiles(root);
  return spawnSync(process.execPath, [join(root, 'scripts/check/all.mjs'), site, '--root', root, ...flags], {encoding:'utf8'});
};

describe('all checks', () => {
  after(removeTrees);

  it('lists the window shadow token check with the other static checks', () => {
    const directory = fileURLToPath(new URL('../../../scripts/check/', import.meta.url));
    assert.ok(checkFiles(directory).includes('window-shadow-token.mjs'));
  });
  it('preserves a failing exit and still runs the next check with the site and root', () => {
    const result = run({
      'a.mjs':"console.log('a: 1 page read, 1 finding'); process.exitCode = 7;",
      'b.mjs':"console.log('b: 2 pages read, 0 findings in ' + process.argv.slice(2).join(' '))",
    });
    assert.equal(result.status, 1);
    assert.match(result.stdout, /a\.mjs\t7\ta: 1 page read, 1 finding/);
    assert.match(result.stdout, /b\.mjs\t0\tb: 2 pages read, 0 findings in soup --root=/);
    assert.match(result.stdout, /all: 2 checks run, 1 failed\n$/);
  });
  it('reports nonapplicable checks without running them on a product with generated data', () => {
    const neverRun = 'throw new Error("unexpected check");';
    const result = run({
      'src/apps/cloudsoup/.keep': '',
      'src/apps/cloudsunset/.keep': '',
      'scripts/check/laws/sites.json': ['cloudsunset'],
      'scripts/check/pseudo-locale/sites.json': ['cloudsunset'],
      'laws.mjs': neverRun,
      'pseudo-locale.mjs': neverRun,
      'rules.mjs': neverRun,
      'schemas.mjs': neverRun,
      'a.mjs': "console.log('a: 1 page read, 0 findings');",
    }, 'cloudsoup');
    assert.equal(result.status, 0, result.stderr);
    for (const name of ['laws', 'pseudo-locale', 'rules', 'schemas']) assert.match(result.stdout, new RegExp(name + '[.]mjs\\tout of scope'));
    assert.match(result.stdout, /all: 1 checks run, 0 failed/);
  });

  it('RR.01 runs publication checks on the published build only', () => {
    const checks = {
      'ordinary.mjs': "console.log('ordinary: 1 page read, 0 findings');",
      'publication.mjs': "// Build: published\nconsole.log('publication: 1 page read, 1 finding'); process.exitCode = 1;",
    };
    const review = run(checks, 'soup', ['--review-build']);
    assert.equal(review.status, 0, review.stdout + review.stderr);
    assert.match(review.stdout, /publication\.mjs\tout of scope/);
    assert.match(review.stdout, /all: 1 checks run, 0 failed/);
    const publication = run(checks);
    assert.equal(publication.status, 1, publication.stdout + publication.stderr);
    assert.match(publication.stdout, /publication\.mjs\t1\tpublication: 1 page read, 1 finding/);
  });

  it('skips the shared area check for Sunset, which has no area catalogue', () => {
    const result = run({
      'src/apps/cloudsunset/.keep': '',
      'areas.mjs': 'throw new Error("unexpected area check");',
      'a.mjs': "console.log('a: 1 page read, 0 findings');",
    }, 'cloudsunset');
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /areas[.]mjs\tout of scope/);
    assert.match(result.stdout, /all: 1 checks run, 0 failed/);
  });

  it('still runs applicable checks when their required input is absent', () => {
    const result = run({
      'src/apps/cloudforest/.keep': '',
      'rules.mjs': "console.log('rules: 0 files read, 1 finding'); process.exitCode = 1;",
      'schemas.mjs': "console.log('schemas: 0 files read, 1 finding'); process.exitCode = 1;",
    }, 'cloudforest');
    assert.equal(result.status, 1);
    assert.match(result.stdout, /all: 2 checks run, 2 failed/);
  });

  it('rejects an unknown product before running checks', () => {
    const result = run({ 'a.mjs': "console.log('a: 1 page read, 0 findings');" }, 'cloudsop');
    assert.equal(result.status, 2);
    assert.match(result.stderr, /cloudsop/);
    assert.doesNotMatch(result.stdout, /0 findings/);
  });

  for (const [name, ignored] of [['ignored', true], ['unignored', false]]) {
    it(`selects a product from the source population (${name} app)`, () => {
      const root = makeTree({
        '.gitignore': ignored ? 'src/apps/local/\n' : '',
        'src/apps/soup/.keep': '',
        'src/apps/local/pages.json': { pages: { '/': {} }, states: [{ page: '/', state: '', shows: 'Home' }] },
      });
      fixtureGit(root, 'init', '--quiet');
      const run = spawnSync(process.execPath, [new URL('../../../scripts/check/all.mjs', import.meta.url).pathname,
        'local', '--root=' + root, '--check=pages'], { encoding: 'utf8' });
      if (ignored) {
        assert.equal(run.status, 2, run.stdout + run.stderr);
        assert.match(run.stderr, /choose one site from .*\(received local\)/);
        assert.equal(run.stdout, '');
      } else {
        assert.equal(run.status, 0, run.stdout + run.stderr);
        assert.match(run.stdout, /pages: 1 states read, 1 pages read, 0 findings in local/);
        assert.match(run.stdout, /all: 1 checks run, 0 failed/);
      }
    });
  }

  it('accepts a clean count and rejects a silent check', () => {
    assert.equal(run({'a.mjs':"console.log('a: 1 page read, 0 findings')"}).status, 0);
    assert.equal(run({'a.mjs':''}).status, 1);
  });

  it('N019 refuses a misspelled global option before starting the named check', () => {
    const result = run({ 'names.mjs': "console.log('names: 1 page read, 0 findings');" },
      'soup', ['--check=names', '--rooot=nowhere']);
    assert.equal(result.status, 2, result.stdout);
    assert.match(result.stderr, /unknown option --rooot/);
    assert.equal(result.stdout, '');
  });

  it('N019 passes each scoped option to its check', () => {
    for (const [name, flag] of [['laws', '--dry'], ['links', '--assembled=dist'], ['docpaths', '--from=HEAD']]) {
      const result = run({
        [name + '.mjs']: `if (!process.argv.includes(${JSON.stringify(flag)})) throw new Error('missing scoped option');
          console.log('${name}: 1 page read, 0 findings');`,
      }, 'soup', ['--check=' + name, flag]);
      assert.equal(result.status, 0, result.stderr + result.stdout);
      assert.match(result.stdout, /all: 1 checks run, 0 failed\n$/);
    }
  });

  it('partitions grouped options among their owning checks', () => {
    const leaf = (name, options) => `
      const [site, root, ...options] = process.argv.slice(2);
      if (site !== 'soup' || !root.startsWith('--root=') ||
          JSON.stringify(options) !== ${JSON.stringify(JSON.stringify(options))}) {
        throw new Error('${name}: unexpected arguments ' + JSON.stringify(process.argv.slice(2)));
      }
      console.log('${name}: 1 page read, 0 findings');
    `;
    const result = run({
      'links.mjs': leaf('links', ['--assembled=dist']),
      'laws.mjs': leaf('laws', ['--dry']),
      'docpaths.mjs': leaf('docpaths', ['--from=HEAD', '--to=HEAD']),
      'ordinary.mjs': leaf('ordinary', []),
    }, 'soup', ['--assembled=dist', '--dry', '--from=HEAD', '--to=HEAD']);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    for (const name of ['links', 'laws', 'docpaths', 'ordinary']) {
      assert.match(result.stdout, new RegExp(name + '[.]mjs\\t0\\t' + name + ': 1 page read, 0 findings'));
    }
    assert.match(result.stdout, /all: 4 checks run, 0 failed\n$/);
  });

  it('skips the design guide when System is selected and still runs applicable checks', () => {
    const leaf = name => `console.log('${name}: 1 page read, 0 findings')`;
    const result = run({
      'src/apps/system/.keep': '',
      'ui-design-system.mjs': 'throw new Error("unexpected design guide");',
      'links.mjs': leaf('links'), 'schemas.mjs': leaf('schemas'),
      'docpaths.mjs': leaf('docpaths'), 'ordinary.mjs': leaf('ordinary'),
    }, 'system');
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /ui-design-system[.]mjs\tout of scope/);
    for (const name of ['links', 'schemas', 'docpaths', 'ordinary']) {
      assert.match(result.stdout, new RegExp(name + '[.]mjs\\t0\\t' + name + ': 1 page read, 0 findings'));
    }
    assert.match(result.stdout, /all: 4 checks run, 0 failed\n$/);
  });
});

it('refuses the retired tasks flag at the grouped entry', () => {
  const result = runCheck('all', makeTree({}), ['--check=supplements', '--tasks=tasks.json']);
  assert.equal(result.code, 2);
  assert.match(result.stderr, /unknown option --tasks/);
  assert.equal(result.lines.length, 0);
});

it("passes a valid revision pair to the real docpaths check", () => {
  const root = makeTree({ "src/apps/soup/pages.json": {}, "docs/soup/states.md": "# States" });
  fixtureGit(root, "init", "--quiet");
  fixtureGit(root, "add", ".");
  fixtureGit(root, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.test", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", "commit", "--quiet", "-m", "Initial fixture");
  const result = runCheck("all", root, ["--check=docpaths", "--from=HEAD", "--to=HEAD"]);
  assert.equal(result.code, 1, result.stderr);
  assert.ok(result.lines.includes("docpaths: HEAD..HEAD changes no path"));
  assert.equal(result.last, "all: 1 checks run, 1 failed");
});
