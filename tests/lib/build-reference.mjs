// A reference is a prepared site folder or a Git tree holding the same build layout.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { readApps, requireGitTree, resolveScratchParent } from '../../scripts/build/places.mjs';
import { openSourceFiles } from '../../scripts/repository/source-files.mjs';

const ARCHIVE_LIMIT = 512 * 1024 * 1024;
const REFERENCE_FILES = /^(?:src\/apps\/[^/]+\/dist\/|src\/(?:apps\/)?[^/]+\/(?:build|pages)\.json$)/;

// A reference may contain the actual paths of an older source layout; current sources never use this fallback.
export function referenceSourceFile(root, site, name) {
  const current = join(root, 'src', site, name);
  const historical = join(root, 'src/apps', site, name);
  return [current, historical].find(path => statSync(path, { throwIfNoEntry: false })?.isFile());
}

export function sitesIn(root) {
  const apps = join(root, 'src');
  const sources = openSourceFiles(root);
  if (!sources.hasDirectory(apps)) throw new Error(`No site build layout in ${root}`);
  return readApps(root).filter(site => sources.exists(join(apps, site, 'pages.json')) || existsSync(join(root, 'src/apps', site, 'dist')));
}

export function builtFiles(directory, folder = '') {
  const current = join(directory, folder);
  if (!existsSync(current)) return [];
  return readdirSync(current, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).flatMap(entry => {
    const name = join(folder, entry.name);
    if (entry.isDirectory()) return builtFiles(directory, name);
    if (entry.isFile()) return [name];
    throw new Error(`Expected a regular build file at ${join(directory, name)}`);
  });
}

export function requireBuiltHtml(directory, files = builtFiles(directory)) {
  if (!files.some(path => path.endsWith('.html'))) throw new Error(`No built HTML in ${directory}. Supply a prepared build.`);
}

export function openBuildReference(reference, root) {
  if (existsSync(reference)) return { root: resolve(reference), close() {} };
  requireGitTree(root);
  const git = args => execFileSync('git', ['-C', root, ...args], {
    maxBuffer: ARCHIVE_LIMIT, stdio: ['ignore', 'pipe', 'pipe']
  });
  const tree = git(['rev-parse', '--verify', '--end-of-options', reference + '^{tree}']).toString().trim();
  const files = git(['ls-tree', '-r', '-z', '--name-only', tree, '--', 'src']).toString().split('\0');
  const paths = [...new Set(files.flatMap(file => {
    const match = REFERENCE_FILES.exec(file);
    return match ? [match[0].replace(/\/$/, '')] : [];
  }))];
  if (!files.some(file => /^src\/apps\/[^/]+\/dist\/.+\.html$/.test(file))) {
    throw new Error(`Reference revision ${reference} has no built HTML. Supply a prepared build folder.`);
  }
  const archive = git(['archive', '--format=tar', tree, '--', ...paths]);
  const temporary = mkdtempSync(join(resolveScratchParent(root), 'build-reference-'));
  const close = () => rmSync(temporary, { recursive: true, force: true });
  try {
    const archiveFile = join(temporary, 'reference.tar');
    writeFileSync(archiveFile, archive);
    execFileSync('tar', ['-xf', archiveFile, '-C', temporary], { stdio: ['ignore', 'pipe', 'pipe'] });
    rmSync(archiveFile);
    return { root: temporary, close };
  } catch (error) {
    close();
    throw error;
  }
}
