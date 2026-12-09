// Prove that the copy command records a clean tracked population before comparison.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { resolveScratchParent, ROOT, validateOutputLocation } from '../../../../scripts/build/places.mjs';

const COPY_ENTRY = fileURLToPath(new URL('../../../../scripts/verify/copy-tracked-tree.mjs', import.meta.url));

function fixture(t) {
  const folder = mkdtempSync(join(resolveScratchParent(ROOT), 'copy-tracked-tree-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  const repository = join(folder, 'repository');
  const destination = join(folder, 'output', 'copied');
  const manifest = join(folder, 'manifest.json');
  mkdirSync(repository);
  const git = (...args) => {
    const result = spawnSync('git', ['-C', repository, ...args], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.error?.message ?? result.stderr);
    return result.stdout.trim();
  };
  git('init', '--quiet', '--template=');
  writeFileSync(join(repository, 'content.txt'), 'Held');
  git('add', '--all');
  git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.test', '-c', 'commit.gpgsign=false', 'commit', '--quiet', '-m', 'Base');
  const copy = (output = destination) => spawnSync(process.execPath, [COPY_ENTRY, `--repository=${repository}`, `--destination=${output}`, `--manifest=${manifest}`], { encoding: 'utf8' });
  return { repository, destination, manifest, folder, git, copy };
}

function assertRefusedBeforeWriting(build, result, reason) {
  assert.equal(result.status, 3, result.stderr);
  assert.match(result.stderr, reason);
  assert.equal(existsSync(join(build.folder, 'output')), false);
}

describe('copy tracked tree', () => {
  it('records hashes equal to the copied bytes', t => {
    const build = fixture(t);
    const result = build.copy();
    assert.equal(result.status, 0, result.stderr);
    const bytes = readFileSync(join(build.destination, 'content.txt'));
    assert.equal(bytes.toString(), 'Held');
    const files = [{ path: 'content.txt', sha256: createHash('sha256').update(bytes).digest('hex') }];
    assert.deepEqual(JSON.parse(readFileSync(build.manifest, 'utf8')), { schemaVersion: 1, files });
    assert.match(result.stdout, /copy-tracked-tree: 1 files/);
  });

  it('refuses copying a dirty repository before creating output', t => {
    const build = fixture(t);
    writeFileSync(join(build.repository, 'content.txt'), 'Changed');
    assertRefusedBeforeWriting(build, build.copy(), /repository must be clean/);
  });

  it('refuses an untracked file even when status configuration hides it', t => {
    const build = fixture(t);
    build.git('config', 'status.showUntrackedFiles', 'no');
    writeFileSync(join(build.repository, 'extra.txt'), 'Extra');
    assertRefusedBeforeWriting(build, build.copy(), /repository must be clean/);
  });

  for (const flag of ['--skip-worktree', '--assume-unchanged']) {
    it(`refuses a tracked file marked ${flag}`, t => {
      const build = fixture(t);
      build.git('update-index', flag, 'content.txt');
      assertRefusedBeforeWriting(build, build.copy(), /skip-worktree or assume-unchanged/);
    });
  }

  it('refuses an existing manifest before creating output', t => {
    const build = fixture(t);
    writeFileSync(build.manifest, 'Held');
    assertRefusedBeforeWriting(build, build.copy(), /manifest already exists/);
    assert.equal(readFileSync(build.manifest, 'utf8'), 'Held');
  });

  it('refuses an output destination under the system temporary folder', t => {
    const build = fixture(t);
    assert.throws(() => validateOutputLocation('/tmp', [build.repository]), /system temporary folder/);
  });

  it('refuses copying into an existing destination', t => {
    const build = fixture(t);
    mkdirSync(build.destination, { recursive: true });
    const result = build.copy();
    assert.equal(result.status, 3, result.stderr);
    assert.match(result.stderr, /destination.*exist/);
  });
});
