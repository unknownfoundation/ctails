// Run the normal entry in an independent copy, starting with an empty output folder.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { readApps, resolveScratchParent } from '../../build/places.mjs';
import { openSourceFiles } from '../../repository/source-files.mjs';
import { reviewBuildEnvironment } from '../../build/review-addresses.mjs';
import { pseudoLocale } from './locale.mjs';

export function openPseudoBuild({ root, site, reorder = true, reviewAddresses = false, onLocales = () => {} }) {
  const scratch = realpathSync(mkdtempSync(join(resolveScratchParent(root), 'pseudo-locale-')));
  const close = () => rmSync(scratch, { recursive: true, force: true });
  try {
    const originalDist = join(root, 'src/apps', site, 'dist');
    const sources = openSourceFiles(root);
    const apps = readApps(root, undefined, sources);
    function copySourceFolder(folder) {
      if (!sources.hasDirectory(folder)) {
        cpSync(sources.resolvePhysicalFile(folder), join(scratch, folder), { recursive: true, dereference: true });
        return;
      }
      mkdirSync(join(scratch, folder), { recursive: true });
      for (const entry of sources.entries(folder)) {
        const logical = join(folder, entry.name);
        if (join(root, logical) === originalDist) continue;
        if (entry.isDirectory() && !apps.some(app => logical === join('src/apps', app, 'dist'))) {
          copySourceFolder(logical);
        } else {
          const physical = sources.resolvePhysicalFile(logical);
          const destination = join(scratch, relative(root, physical));
          mkdirSync(dirname(destination), { recursive: true });
          cpSync(physical, destination, { recursive: true, dereference: true });
        }
      }
    }
    for (const folder of ['src/family', 'src/shared', ...apps.map(app => join('src', app)), 'data']) {
      if (sources.hasDirectory(folder)) copySourceFolder(folder);
    }
    for (const app of apps) if (app !== site && sources.hasDirectory(join('src/apps', app, 'dist'))) {
      const folder = join('src/apps', app, 'dist');
      mkdirSync(dirname(join(scratch, folder)), { recursive: true });
      cpSync(join(root, folder), join(scratch, folder), { recursive: true });
    }
    for (const input of ['scripts', 'package.json', 'LICENSE', 'LICENSE-CONTENT']) {
      cpSync(join(root, input), join(scratch, input), { recursive: true, dereference: true });
    }
    const copiedSources = openSourceFiles(scratch);
    // Pseudo-marked words never ship, so their bytes must not prevent the locale check from reading them.
    const budgetFile = join(scratch, 'scripts/check/weight/budgets.json');
    if (existsSync(budgetFile)) writeFileSync(budgetFile, JSON.stringify({ default: Number.MAX_SAFE_INTEGER, sites: {} }));
    const family = join(scratch, 'src/shared/locales');
    const own = join(scratch, 'src', site, 'locales');
    const locales = [own];
    let files = 0;
    for (const dir of [family, ...locales]) {
      const inputs = copiedSources.list(dir).filter(file => file.endsWith('.json'));
      if (!inputs.length) throw new Error(relative(scratch, dir) + ': no locale files');
      for (const file of inputs) {
        const value = pseudoLocale(JSON.parse(copiedSources.readFile(file, 'utf8')), file, reorder, site);
        sources.recordRead(file);
        writeFileSync(copiedSources.locate(file), JSON.stringify(value));
        files++;
      }
    }
    onLocales(files);
    const build = spawnSync(process.execPath, [join(scratch, 'scripts/build/build.mjs'), site], {
      cwd: scratch, encoding: 'utf8', env: reviewBuildEnvironment(process.env, { reviewAddresses }),
    });
    if (build.error) throw build.error;
    if (build.status !== 0) {
      const lines = (build.stderr.trim() || build.stdout.trim()).replaceAll(scratch + '/', '').replaceAll('file://', '').split('\n');
      const reason = [...new Set([lines[0], lines.find(line => /^\w*Error:/.test(line))].filter(Boolean))].join(' ');
      throw new Error(`pseudo build exited ${build.status ?? build.signal} after substituting ${files} locale files: ${reason}`);
    }
    const app = join(scratch, 'src', site);
    const dist = join(scratch, 'src/apps', site, 'dist');
    if (!existsSync(dist)) throw new Error('the build wrote no dist');
    sources.recordRead(join('src', site, 'build.json'));
    return { root: scratch, dist, build: JSON.parse(copiedSources.readFile(join(app, 'build.json'), 'utf8')), close };
  } catch (error) {
    close();
    throw error;
  }
}

export function withPseudoBuild(options, inspect) {
  const built = openPseudoBuild(options);
  try {
    return inspect(built);
  } finally {
    built.close();
  }
}
