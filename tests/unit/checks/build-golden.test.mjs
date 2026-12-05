// The golden compares the bytes and paths of all six distributions.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { compareGolden, distributionRoots, saveGolden } from '../../../scripts/test/build-golden.mjs';

function build(t) {
  const root = mkdtempSync(join(tmpdir(), 'build-golden-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const folder of Object.values(distributionRoots)) {
    mkdirSync(join(root, folder), { recursive: true });
    writeFileSync(join(root, folder, '.index'), 'held');
  }
  return root;
}

describe('build golden', () => {
  it('MV.11 compares relocated distributions by identity and finds exactly one changed file', t => {
    const root = build(t);
    const golden = saveGolden(root, 'accepted');
    const movedRoots = { ...distributionRoots, system: 'relocated/system/dist' };
    mkdirSync(join(root, 'relocated/system'), { recursive: true });
    renameSync(join(root, distributionRoots.system), join(root, movedRoots.system));

    assert.ok(golden.files.some(file => file.distribution === 'system' && file.path === '.index'));
    assert.deepEqual(compareGolden(root, golden, movedRoots), []);
    writeFileSync(join(root, movedRoots.system, '.index'), 'Held');
    assert.deepEqual(compareGolden(root, golden, movedRoots), [{ path: 'system/.index', change: 'changed' }]);
  });

  it('CB.10 compares a second build, then names added, changed and removed paths', t => {
    const root = build(t);
    const candidate = build(t);
    const golden = saveGolden(root, 'accepted');
    assert.equal(golden.files.length, 6);
    const members = golden.files.map(({ distribution, path }) => distribution + '/' + path);
    assert.deepEqual(members, [...members].sort());
    assert.ok(golden.files.every(file => file.type === 'file' && /^[a-f\d]{64}$/.test(file.sha256)));
    assert.deepEqual(compareGolden(candidate, golden), []);
    writeFileSync(join(candidate, 'dist/.index'), 'Held');
    assert.deepEqual(compareGolden(candidate, golden), [{ path: 'site/.index', change: 'changed' }]);
    writeFileSync(join(candidate, 'dist/added'), 'added');
    rmSync(join(candidate, 'src/apps/system/dist/.index'));
    assert.deepEqual(compareGolden(candidate, golden), [
      { path: 'site/.index', change: 'changed' },
      { path: 'site/added', change: 'added' },
      { path: 'system/.index', change: 'removed' },
    ]);
  });

  it('CB.10 reports differences and a missing golden without failing test mode', t => {
    const root = build(t);
    const source = new URL('../../../scripts/', import.meta.url);
    mkdirSync(join(root, 'scripts/test'), { recursive: true });
    mkdirSync(join(root, 'scripts/build'), { recursive: true });
    cpSync(new URL('test/build-golden.mjs', source), join(root, 'scripts/test/build-golden.mjs'));
    cpSync(new URL('build/places.mjs', source), join(root, 'scripts/build/places.mjs'));
    const run = mode => spawnSync(process.execPath, ['scripts/test/build-golden.mjs', mode], { cwd: root, encoding: 'utf8' });
    assert.equal(run('strict').status, 1);
    const missing = run('report');
    assert.equal(missing.status, 0);
    assert.equal(missing.stdout.trim(), 'build: no golden saved');
    saveGolden(root, 'accepted');
    writeFileSync(join(root, 'dist/.index'), 'Held');
    const strict = run('strict');
    assert.equal(strict.status, 1);
    assert.match(strict.stdout, /^changed: site\/\.index$/m);
    const report = run('report');
    assert.equal(report.status, 0);
    assert.equal(report.stdout.trim(), 'build: 1 files differ from the golden of accepted');
  });

  it('CB.10 refuses symlinks in a distribution', t => {
    const root = build(t);
    symlinkSync('../outside', join(root, 'dist/link'));
    assert.throws(() => saveGolden(root, 'accepted'), /link.*symbolic link/);
  });

  it('CB.19 saves and compares the build of a committed site below the repository root', t => {
    const repository = mkdtempSync(join(tmpdir(), 'build-golden-repository-'));
    t.after(() => rmSync(repository, { recursive: true, force: true }));
    const site = join(repository, 'src/site');
    const scripts = new URL('../../../scripts/', import.meta.url);
    for (const path of ['build/places.mjs', 'test/build-golden.mjs']) {
      mkdirSync(join(site, 'scripts', path.split('/')[0]), { recursive: true });
      cpSync(new URL(path, scripts), join(site, 'scripts', path));
    }
    writeFileSync(join(site, 'package.json'), JSON.stringify({ scripts: { build: 'node build.mjs' } }));
    writeFileSync(join(site, 'build.mjs'), `
      import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
      for (const folder of ['dist', 'src/apps/cloudballoon/dist', 'src/apps/cloudforest/dist', 'src/apps/cloudsoup/dist',
        'src/apps/cloudsunset/dist', 'src/apps/system/dist']) {
        mkdirSync(folder, { recursive: true });
        writeFileSync(folder + '/index.html', readFileSync('index.html'));
      }
    `);
    writeFileSync(join(site, 'index.html'), '<title>Accepted</title>');
    writeFileSync(join(repository, '.gitignore'), 'dist/\nreports/\n');
    const run = (command, args, cwd = repository) => {
      const result = spawnSync(command, args, { cwd, encoding: 'utf8' });
      assert.equal(result.status, 0, result.stderr || result.error?.message);
      return result.stdout.trim();
    };
    run('git', ['init', '--quiet']);
    run('git', ['add', '.']);
    run('git', ['-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', '-c', 'commit.gpgsign=false',
      'commit', '--quiet', '-m', 'Hold the site sources']);
    const revision = run('git', ['rev-parse', 'HEAD']);
    const golden = action => run(process.execPath, ['src/site/scripts/test/build-golden.mjs', action]);
    assert.equal(golden('save'), `build: 6 files saved for the golden of ${revision}`);
    run(process.execPath, ['build.mjs'], site);
    assert.equal(golden('strict'), `build: 0 files differ from the golden of ${revision}`);
  });
});
