// Prove that fresh builds compare every declared distribution independently of its physical root.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { resolveScratchParent, ROOT } from '../../../../scripts/build/places.mjs';
import * as reviewAddresses from '../../../../scripts/build/review-addresses.mjs';

const entry = new URL('../../../../scripts/verify/compare-builds.mjs', import.meta.url);
const fixtureBuild = new URL('./compare-builds/fixture-build.mjs', import.meta.url);
const legacyDistributions = [
  { id: 'site', root: 'dist' },
  { id: 'cloudsoup', root: 'src/apps/cloudsoup/dist' },
  { id: 'cloudballoon', root: 'src/apps/cloudballoon/dist' },
  { id: 'cloudforest', root: 'src/apps/cloudforest/dist' },
  { id: 'cloudsunset', root: 'src/apps/cloudsunset/dist' },
  { id: 'system', root: 'src/apps/system/dist' },
];
const relocatedDistributions = [
  { id: 'site', root: 'delivered/assembled' },
  { id: 'cloudsoup', root: 'delivered/reference' },
  { id: 'cloudballoon', root: 'delivered/quiz' },
  { id: 'cloudforest', root: 'delivered/game' },
  { id: 'cloudsunset', root: 'delivered/retired' },
  { id: 'system', root: 'delivered/specimens' },
];

function delivery(overrides = {}) {
  return {
    source: 'source/content.txt',
    distributions: structuredClone(legacyDistributions),
    files: {
      site: { 'index.txt': null, '.hidden': 'Keep', 'nested/old.txt': 'Old' },
      cloudsoup: { 'index.txt': 'Reference' },
      cloudballoon: { 'index.txt': 'Quiz' },
      cloudforest: { 'index.txt': 'Game' },
      cloudsunset: { 'index.txt': 'Retired' },
      system: { 'index.txt': 'Specimens' },
    },
    ...overrides,
  };
}

function fixture(t, baseDelivery = delivery()) {
  const folder = mkdtempSync(join(resolveScratchParent(ROOT), 'compare-builds-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const repository = join(folder, 'repository');
  const scratch = join(folder, 'scratch');
  const receipt = join(folder, 'receipt.json');
  const temporary = join(folder, 'temporary');
  for (const path of [repository, scratch, temporary]) mkdirSync(path);
  const env = { ...process.env, TMPDIR: temporary, TMP: temporary, TEMP: temporary };
  const run = (command, args) => spawnSync(command, args, { cwd: temporary, env, encoding: 'utf8' });
  const git = (...args) => {
    const result = run('git', ['-C', repository, ...args]);
    assert.equal(result.status, 0, result.error?.message ?? result.stderr);
    return result.stdout.trim();
  };
  const write = (relative, value) => {
    const path = join(repository, relative);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, value);
  };
  const setDelivery = specification => write('delivery.json', JSON.stringify(specification));
  const commit = name => {
    git('add', '--all');
    git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', '-c', 'commit.gpgsign=false',
      'commit', '--quiet', '-m', name);
    return git('rev-parse', 'HEAD');
  };
  git('init', '--quiet', '--template=');
  write('.gitignore', 'dist/\ndelivered/\nbuild-descriptor.json\n');
  write('package.json', JSON.stringify({ scripts: { build: 'node fixture-build.mjs' } }));
  copyFileSync(fixtureBuild, join(repository, 'fixture-build.mjs'));
  write(baseDelivery.source, 'Held');
  setDelivery(baseDelivery);
  const revision = commit('Base');
  const base = { repository, revision };
  const candidate = { repository, tree: repository };
  return { repository, scratch, receipt, git, run, write, setDelivery, commit, base, candidate };
}

async function compare(fixture, options = {}) {
  const { compareBuilds } = await import('../../../../scripts/verify/compare-builds.mjs');
  const { base, candidate, scratch, receipt } = fixture;
  return compareBuilds({ base, candidate, scratch, receipt, mode: 'ordinary', ...options });
}

function assertComplete(result, status, changes = {}) {
  const ordered = files => [...files].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  const expected = { added: [], removed: [], changed: [], missing: [], ...changes };
  assert.deepEqual({
    status: result.status,
    added: ordered(result.added),
    removed: ordered(result.removed),
    changed: ordered(result.changed),
    missing: ordered(result.missing),
    refusals: result.refusals,
  }, { status, added: ordered(expected.added), removed: ordered(expected.removed), changed: ordered(expected.changed),
    missing: ordered(expected.missing), refusals: [] });
}

function assertRefused(result, side) {
  assert.equal(result.status, 'invalid-input');
  assert.ok(result.refusals.some(refusal => refusal.side === side && typeof refusal.reason === 'string' && refusal.reason.length),
    JSON.stringify(result.refusals));
}

function moveSources(fixture) {
  fixture.write('relocated/input.txt', 'Held');
  rmSync(join(fixture.repository, 'source/content.txt'));
  fixture.setDelivery(delivery({ source: 'relocated/input.txt', distributions: relocatedDistributions }));
}

describe('distribution declarations', () => {
  it('equal bytes from independently declared physical roots and relocated sources compare equal', async t => {
    const build = fixture(t);
    moveSources(build);
    const revision = build.commit('Candidate with moved sources');
    assertComplete(await compare(build, { candidate: { repository: build.repository, revision } }), 'equal');
  });

  it('a changed byte is named by logical distribution and path even after its roots move', async t => {
    const build = fixture(t);
    moveSources(build);
    build.write('relocated/input.txt', 'held');
    assertComplete(await compare(build), 'different', { changed: [{ distribution: 'site', path: 'index.txt' }] });
  });

  it('a legacy declaration fallback compares equal with relocated descriptor output', async t => {
    const build = fixture(t, delivery({ descriptor: false }));
    moveSources(build);
    const result = await compare(build);
    assertComplete(result, 'equal');
    assert.equal(result.base.layout, 'legacy');
    assert.equal(result.candidate.layout, 'descriptor');
  });

  it('output with neither a declaration nor the declared legacy layout is refused', async t => {
    const build = fixture(t);
    build.setDelivery(delivery({ descriptor: false, distributions: relocatedDistributions }));
    const result = await compare(build);
    assertRefused(result, 'candidate');
    assert.equal(result.candidate.buildExit, 0);
  });
});

describe('distribution population', () => {
  it('the complete regular-file union includes nested paths and dotfiles, not only common HTML', async t => {
    const build = fixture(t);
    const candidate = delivery({ distributions: relocatedDistributions });
    candidate.files.site = { 'index.txt': null, '.hidden': 'keep', 'nested/new.txt': 'New' };
    candidate.files.cloudforest['index.txt'] = 'game';
    build.setDelivery(candidate);
    assertComplete(await compare(build), 'different', {
      added: [{ distribution: 'site', path: 'nested/new.txt' }],
      removed: [{ distribution: 'site', path: 'nested/old.txt' }],
      changed: [{ distribution: 'cloudforest', path: 'index.txt' }, { distribution: 'site', path: '.hidden' }],
    });
  });

  it('an entire distribution declared on only one side is reported, never ignored', async t => {
    const build = fixture(t);
    const candidate = delivery({ distributions: relocatedDistributions.filter(({ id }) => id !== 'system') });
    build.setDelivery(candidate);
    assertComplete(await compare(build), 'different', { removed: [{ distribution: 'system', path: null }] });
  });

  it('a new distribution declared by the candidate is reported even if its content matches another', async t => {
    const build = fixture(t, delivery({ distributions: legacyDistributions.filter(({ id }) => id !== 'system') }));
    const candidate = delivery({ distributions: relocatedDistributions });
    candidate.files.system['index.txt'] = 'Game';
    build.setDelivery(candidate);
    assertComplete(await compare(build), 'different', { added: [{ distribution: 'system', path: null }] });
  });

  it('a declared distribution whose folder the build omitted is incomplete', async t => {
    const build = fixture(t);
    build.setDelivery(delivery({ omits: 'cloudforest' }));
    const result = await compare(build);
    assert.equal(result.status, 'incomplete');
    assert.deepEqual(result.missing, [{ distribution: 'cloudforest', path: null }]);
  });

  for (const [name, specification] of [
    ['a symbolic link to a regular file', delivery({ link: 'site' })],
    ['a distribution whose root is a symbolic link', delivery({ rootLink: true, descriptor: { distributions: [
      { id: 'site', root: 'linked-output' }, ...legacyDistributions.slice(1),
    ] } })],
    ['a declared root outside the build copy', delivery({ descriptor: { distributions: [
      { id: 'site', root: '../outside' }, ...legacyDistributions.slice(1),
    ] } })],
    ['a duplicate distribution identity', delivery({ descriptor: { distributions: [
      ...legacyDistributions, { id: 'site', root: 'delivered/extra' },
    ] } })],
    ['an unsupported descriptor schema', delivery({ descriptor: { schemaVersion: 999 } })],
  ]) {
    it(`${name} is refused instead of comparing equal`, async t => {
      const build = fixture(t);
      build.setDelivery(specification);
      const result = await compare(build);
      assertRefused(result, 'candidate');
      assert.equal(result.candidate.buildExit, 0);
    });
  }
});

describe('build freshness', () => {
  it('removes both workspaces after an equal comparison', async t => {
    const build = fixture(t);
    assertComplete(await compare(build), 'equal');
    assert.deepEqual(readdirSync(build.scratch), []);
  });

  it('removes both workspaces when the candidate build fails', async t => {
    const build = fixture(t);
    build.setDelivery(delivery({ fails: true }));
    const result = await compare(build);
    assertRefused(result, 'candidate');
    assert.equal(result.candidate.buildExit, 7);
    assert.deepEqual(readdirSync(build.scratch), []);
  });

  it('a clean working tree delivers the same bytes as its committed base', async t => {
    const build = fixture(t);
    assertComplete(await compare(build), 'equal');
  });

  it('refuses an empty manifest copy without running an enclosing package build', async t => {
    const build = fixture(t);
    build.write('.gitignore', 'dist/\ndelivered/\nbuild-descriptor.json\nlocal-work/\n');
    const scratch = join(build.repository, 'local-work/comparison');
    const tree = join(build.repository, 'local-work/empty');
    const manifest = join(build.repository, 'local-work/manifest.json');
    mkdirSync(tree, { recursive: true });
    writeFileSync(manifest, JSON.stringify({ schemaVersion: 1, files: [] }));
    const output = join(build.repository, 'dist');
    assert.equal(existsSync(output), false);

    const result = await compare(build, { scratch, candidate: { repository: build.repository, tree, manifest } });
    assert.equal(existsSync(output), false, 'the enclosing package must not build');
    assertRefused(result, 'candidate');
    assert.equal(result.candidate.buildExit, null);
    assert.match(result.refusals.find(refusal => refusal.side === 'candidate').reason, /package\.json/);
  });

  it('old ignored output with the base bytes cannot hide a changed working source', async t => {
    const build = fixture(t);
    build.write('dist/index.txt', 'Held');
    build.write('source/content.txt', 'held');
    assert.equal(readFileSync(join(build.repository, 'dist/index.txt'), 'utf8'), 'Held');
    assertComplete(await compare(build), 'different', { changed: [{ distribution: 'site', path: 'index.txt' }] });
    assert.equal(readFileSync(join(build.repository, 'dist/index.txt'), 'utf8'), 'Held');
  });

  it('tracked stale output is refused rather than presented as newly built bytes', async t => {
    const build = fixture(t);
    build.setDelivery(delivery({ retains: 'site' }));
    build.write('dist/index.txt', 'Held');
    build.write('dist/.hidden', 'Keep');
    build.write('dist/nested/old.txt', 'Old');
    build.git('add', '--force', 'dist');
    build.write('source/content.txt', 'held');
    const revision = build.commit('Candidate with stale tracked output');
    const result = await compare(build, { candidate: { repository: build.repository, revision } });
    assertRefused(result, 'candidate');
    assert.ok(result.refusals.some(({ reason }) => reason.includes('output present before build')));
  });
});

describe('comparison results and exit codes', () => {
  for (const [status, exit, specification] of [
    ['equal', 0, delivery()],
    ['different', 1, delivery({ files: { ...delivery().files, site: { ...delivery().files.site, 'index.txt': 'Changed' } } })],
    ['incomplete', 2, delivery({ omits: 'cloudforest' })],
    ['invalid-input', 3, delivery({ fails: true })],
  ]) {
    it(`the CLI returns exit ${exit} and records ${status}`, async t => {
      const build = fixture(t);
      build.setDelivery(specification);
      await import('../../../../scripts/verify/compare-builds.mjs');
      const result = build.run(process.execPath, [fileURLToPath(entry), `--repository=${build.repository}`, `--base=${build.base.revision}`,
        `--candidate-tree=${build.repository}`, '--mode=ordinary', `--scratch=${build.scratch}`, `--receipt=${build.receipt}`]);
      assert.equal(result.status, exit, result.error?.message ?? result.stderr);
      const receipt = JSON.parse(readFileSync(build.receipt, 'utf8'));
      assert.equal(receipt.status, status);
      if (status === 'invalid-input') assert.equal(receipt.candidate.buildExit, 7);
    });
  }
});

describe('build mode identity', () => {
  it('the review receipt uses the review environment contract', async t => {
    const build = fixture(t);
    const result = await compare(build, { mode: 'review' });
    assertComplete(result, 'equal');
    const { REVIEW_MODE_VARIABLE, REVIEW_MODE_ENABLED } = reviewAddresses;
    assert.equal(typeof REVIEW_MODE_VARIABLE, 'string');
    assert.equal(typeof REVIEW_MODE_ENABLED, 'string');
    const expected = reviewAddresses.reviewBuildEnvironment({}, { reviewAddresses: true });
    assert.deepEqual(expected, { [REVIEW_MODE_VARIABLE]: REVIEW_MODE_ENABLED });
    for (const side of [result.base, result.candidate]) {
      assert.deepEqual(Object.fromEntries(Object.entries(side.environment).filter(([name]) => name === REVIEW_MODE_VARIABLE)), expected);
    }
  });

  it('ordinary builds omit the review variable even when inherited from the caller', async t => {
    const build = fixture(t, delivery({ forbidsReviewVariable: true }));
    const name = 'SITE_REVIEW_ADDRESSES';
    const previous = process.env[name];
    t.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
    for (const value of ['1', 'disabled']) {
      process.env[name] = value;
      const result = await compare(build);
      assertComplete(result, 'equal');
      for (const side of [result.base, result.candidate]) assert.equal(Object.hasOwn(side.environment, name), false);
    }
  });

  it('both review builds report the requested mode and compare equal', async t => {
    const build = fixture(t);
    const result = await compare(build, { mode: 'review' });
    assertComplete(result, 'equal');
    assert.equal(result.mode, 'review');
    for (const side of [result.base, result.candidate]) assert.equal(side.environment.SITE_REVIEW_ADDRESSES, '1');
  });

  it('a candidate declaring ordinary mode despite a review build is refused even with identical bytes', async t => {
    const build = fixture(t);
    build.setDelivery(delivery({ descriptor: { mode: 'ordinary' } }));
    const result = await compare(build, { mode: 'review' });
    assertRefused(result, 'candidate');
    assert.equal(result.candidate.buildExit, 0);
  });
});

describe('comparison receipt', () => {
  it('records complete build identities and the exact working-tree input manifest', async t => {
    const build = fixture(t);
    build.write('extra.txt', 'Untracked build input');
    build.write('dist/ignored.txt', 'Stale output');
    build.write('package.json', JSON.stringify({ scripts: { build: 'node fixture-build.mjs' } }, null, 2));
    const expectedManifest = ['.gitignore', 'delivery.json', 'extra.txt', 'fixture-build.mjs', 'package.json', 'source/content.txt']
      .map(path => ({ path, sha256: createHash('sha256').update(readFileSync(join(build.repository, path))).digest('hex') }));

    const result = await compare(build);
    assertComplete(result, 'equal');
    const receipt = JSON.parse(readFileSync(build.receipt, 'utf8'));
    assert.equal(receipt.schemaVersion, 1);
    assertComplete(receipt, 'equal');
    assert.equal(receipt.mode, 'ordinary');
    assert.deepEqual(receipt.base.identity, { revision: build.base.revision });
    assert.deepEqual(receipt.candidate.identity, { manifest: expectedManifest });
    for (const side of [receipt.base, receipt.candidate]) {
      assert.equal(side.buildCommand, 'npm run build');
      assert.deepEqual(side.environment, {});
      assert.equal(side.node, process.version);
      assert.equal(side.buildExit, 0);
      assert.equal(side.layout, 'descriptor');
      assert.deepEqual(side.roots, [...legacyDistributions].sort((a, b) => a.id.localeCompare(b.id)));
    }
  });
});


describe('copied tree manifests', () => {
  function copiedTree(build) {
    const tree = join(dirname(build.repository), 'copied');
    const manifest = join(dirname(build.repository), 'manifest.json');
    const files = build.git('ls-files').split('\n').sort().map(path => {
      const destination = join(tree, path);
      mkdirSync(dirname(destination), { recursive: true });
      copyFileSync(join(build.repository, path), destination);
      return { path, sha256: createHash('sha256').update(readFileSync(destination)).digest('hex') };
    });
    writeFileSync(manifest, JSON.stringify({ schemaVersion: 1, files }));
    return { tree, manifest, files };
  }

  function compareCopy(build, { tree, manifest }) {
    return build.run(process.execPath, [fileURLToPath(entry), `--repository=${build.repository}`, `--base=${build.base.revision}`,
      `--candidate-tree=${tree}`, `--candidate-manifest=${manifest}`, '--mode=ordinary',
      `--scratch=${build.scratch}`, `--receipt=${build.receipt}`]);
  }

  function copyWithCommand(build) {
    const tree = join(dirname(build.repository), 'copied');
    const manifest = join(dirname(build.repository), 'manifest.json');
    const copyEntry = fileURLToPath(new URL('../../../../scripts/verify/copy-tracked-tree.mjs', import.meta.url));
    const copied = build.run(process.execPath, [copyEntry, `--repository=${build.repository}`, `--destination=${tree}`, `--manifest=${manifest}`]);
    assert.equal(copied.status, 0, copied.stderr);
    return { tree, manifest };
  }

  it('the copy command and comparison command agree on copied bytes and refuse a changed byte', t => {
    const build = fixture(t);
    const { tree, manifest } = copyWithCommand(build);
    const result = compareCopy(build, { tree, manifest });
    assert.equal(result.status, 0, result.stderr);
    assertComplete(JSON.parse(readFileSync(build.receipt, 'utf8')), 'equal');
    writeFileSync(join(tree, 'source/content.txt'), 'held');
    const changed = compareCopy(build, { tree, manifest });
    assert.equal(changed.status, 3, changed.stderr);
    assert.match(changed.stderr, /source\/content.txt: manifest hash mismatch/);
  });

  it('refuses a directory listed as a manifest file', t => {
    const build = fixture(t);
    const copy = copiedTree(build);
    rmSync(join(copy.tree, 'source/content.txt'));
    mkdirSync(join(copy.tree, 'source/content.txt'));
    const result = compareCopy(build, copy);
    assert.equal(result.status, 3, result.stderr);
    assert.match(result.stderr, /source\/content.txt: expected a file or symbolic link/);
  });

  it('a relative symbolic link to a tracked file is copied and compares equal', t => {
    const build = fixture(t);
    symlinkSync('content.txt', join(build.repository, 'source/link.txt'));
    const revision = build.commit('Base with a relative link');
    build.base.revision = revision;
    const { tree, manifest } = copyWithCommand(build);
    const files = JSON.parse(readFileSync(manifest, 'utf8')).files;
    assert.deepEqual(files.find(({ path }) => path === 'source/link.txt'), {
      path: 'source/link.txt', sha256: createHash('sha256').update('content.txt').digest('hex'),
    });
    const result = compareCopy(build, { tree, manifest });
    assert.equal(result.status, 0, result.stderr);
    assertComplete(JSON.parse(readFileSync(build.receipt, 'utf8')), 'equal');
  });

  it('compares a complete copied manifest to the committed base', t => {
    const build = fixture(t);
    const copy = copiedTree(build);
    const result = compareCopy(build, copy);
    assert.equal(result.status, 0, result.stderr);
    const receipt = JSON.parse(readFileSync(build.receipt, 'utf8'));
    assertComplete(receipt, 'equal');
    assert.deepEqual(receipt.candidate.identity, { manifest: copy.files });
  });

  for (const [name, mutate, expectedPath] of [
    ['changed file', copy => writeFileSync(join(copy.tree, 'source/content.txt'), 'Changed'), 'source/content.txt'],
    ['missing file', copy => rmSync(join(copy.tree, 'source/content.txt')), 'source/content.txt'],
    ['duplicate path', copy => copy.files.push(copy.files.at(-1)), 'source/content.txt'],
  ]) {
    it(`refuses a manifest with ${name} on the candidate side`, t => {
      const build = fixture(t);
      const copy = copiedTree(build);
      mutate(copy);
      writeFileSync(copy.manifest, JSON.stringify({ schemaVersion: 1, files: copy.files }));
      const result = compareCopy(build, copy);
      assert.equal(result.status, 3, result.stderr);
      const receipt = JSON.parse(readFileSync(build.receipt, 'utf8'));
      assertRefused(receipt, 'candidate');
      assert.ok(receipt.refusals.some(({ side, reason }) => side === 'candidate' && reason.includes(expectedPath)));
      assert.equal(receipt.candidate.buildExit, null);
    });
  }

  for (const [name, invalidPath] of [
    ['absolute', copy => join(copy.tree, 'source/content.txt')],
    ['backslash', () => 'source\\content.txt'],
    ['dot segment', () => 'source/./content.txt'],
    ['parent segment', () => 'source/../source/content.txt'],
    ['reserved segment', () => '.GIT/content.txt'],
  ]) {
    it(`refuses the ${name} manifest path`, t => {
      const build = fixture(t);
      const copy = copiedTree(build);
      const path = invalidPath(copy);
      const member = copy.files.find(file => file.path === 'source/content.txt');
      if (name === 'reserved segment' || name === 'backslash') {
        mkdirSync(dirname(join(copy.tree, path)), { recursive: true });
        writeFileSync(join(copy.tree, path), 'Held');
      }
      member.path = path;
      copy.files.sort((first, second) => first.path < second.path ? -1 : 1);
      writeFileSync(copy.manifest, JSON.stringify({ schemaVersion: 1, files: copy.files }));
      const result = compareCopy(build, copy);
      assert.equal(result.status, 3, result.stderr);
      assert.match(result.stderr, /unsafe manifest path/);
    });
  }

  for (const [name, change, reason] of [
    ['unsorted', files => files.reverse(), /manifest paths must be sorted/],
    ['malformed hash', files => { files[0].sha256 = 'invalid'; }, /invalid manifest hash/],
  ]) {
    it(`refuses a ${name} manifest`, t => {
      const build = fixture(t);
      const copy = copiedTree(build);
      change(copy.files);
      writeFileSync(copy.manifest, JSON.stringify({ schemaVersion: 1, files: copy.files }));
      const result = compareCopy(build, copy);
      assert.equal(result.status, 3, result.stderr);
      assert.match(result.stderr, reason);
    });
  }

  it('refuses a changed symbolic link to another listed file by hash', t => {
    const build = fixture(t);
    const copy = copiedTree(build);
    const path = 'source/link.txt';
    copy.files.push({ path, sha256: createHash('sha256').update('content.txt').digest('hex') });
    symlinkSync('../delivery.json', join(copy.tree, path));
    writeFileSync(copy.manifest, JSON.stringify({ schemaVersion: 1, files: copy.files }));
    const result = compareCopy(build, copy);
    assert.equal(result.status, 3, result.stderr);
    assert.match(result.stderr, /source\/link.txt: manifest hash mismatch/);
  });

  it('ignores an unlisted file that would otherwise change delivered bytes', t => {
    const build = fixture(t, delivery({ optionalSource: 'source/override.txt' }));
    const copy = copiedTree(build);
    writeFileSync(join(copy.tree, 'source/override.txt'), 'Changed');
    const result = compareCopy(build, copy);
    assert.equal(result.status, 0, result.stderr);
    const receipt = JSON.parse(readFileSync(build.receipt, 'utf8'));
    assertComplete(receipt, 'equal');
    assert.deepEqual(receipt.candidate.identity, { manifest: copy.files });
  });

});
