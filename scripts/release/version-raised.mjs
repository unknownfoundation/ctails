// The previous publish may predate the site's package manifest.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../build/places.mjs';

const MANIFEST = 'package.json';

export function versionRaised(currentVersion, previousManifest) {
  if (previousManifest === null) return true;
  return JSON.parse(previousManifest).version !== currentVersion;
}

function git(...args) {
  return execFileSync('git', args, { cwd: ROOT, encoding:'utf8' });
}

function run(revision) {
  const commit = git('rev-parse', '--verify', '--end-of-options', revision+'^{commit}').trim();
  const path = git('rev-parse', '--show-prefix').trim()+MANIFEST;
  const previous = git('ls-tree', '--full-tree', commit, '--', ':(top,literal)'+path)
    ? git('show', commit+':'+path) : null;
  const { version } = JSON.parse(readFileSync(join(ROOT, MANIFEST), 'utf8'));
  if (versionRaised(version, previous)) return 0;
  console.error('version not raised since the last publish');
  return 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [revision, extra] = process.argv.slice(2);
  if (!revision || extra) {
    console.error('Usage: node scripts/release/version-raised.mjs <previous-commit>');
    process.exitCode = 2;
  } else {
    process.exitCode = run(revision);
  }
}
