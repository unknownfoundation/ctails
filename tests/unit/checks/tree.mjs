// Scratch trees inherit the registered text separators unless a fixture supplies its own.
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const CHECKS = fileURLToPath(new URL('../../../scripts/check/', import.meta.url));
const JSON_INDENT = 2;
const trees = [];

// the texts check's allowed separators, as the repository keeps them: a made tree takes the real rows unless a test
// writes its own, so a page that uses each row is green in both
const REAL_ALLOWED = JSON.parse(readFileSync(new URL('allowed.json', new URL('texts/', `file://${CHECKS}`)), 'utf8'));
// what a check of the built pages keeps beside its script, as a made tree holds it unless a test wrote its own: its
// list of held sites empty, for closed-words its table of words empty, for texts the real allowed separators
const BUILT_CHECK_FILES = {
  texts: { 'sites.json': [], 'allowed.json': REAL_ALLOWED },
  'closed-words': { 'sites.json': [], 'words.json': {} },
  notices: { 'sites.json': [] },
  laws: { 'sites.json': [] },
  areas: { 'differs.json': {} },
};

const write = (root, path, content) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), typeof content === 'string' ? content : `${JSON.stringify(content, null, JSON_INDENT)}\n`);
};

// Writes `files` (a path from the root: a text, or a value written as JSON) into a new folder and returns it.
export function makeTree(files = {}) {
  const root = mkdtempSync(join(tmpdir(), 'check-test-'));
  trees.push(root);
  mkdirSync(join(root, 'src/apps'), { recursive: true });
  for (const [path, content] of Object.entries(files)) write(root, path, content);
  return root;
}

// Make the fixture's Git population independent of the surrounding repository.
export function fixtureGit(root, ...args) {
  const run = spawnSync('git', ['-C', root, ...args], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr || run.error?.message);
}

// Runs `scripts/check/<check>.mjs` on a tree, with the arguments after `--root`; a check of the built pages first gets
// the files it keeps beside its script, where the tree holds none, unless `defaults` is false (a tree that lacks one).
export function runCheck(check, root, args = [], { defaults = true, timeout } = {}) {
  for (const [name, content] of Object.entries(defaults ? BUILT_CHECK_FILES[check] ?? {} : {})) {
    const path = `scripts/check/${check}/${name}`;
    if (!existsSync(join(root, path))) write(root, path, content);
  }
  const run = spawnSync(process.execPath, [join(CHECKS, `${check}.mjs`), `--root=${root}`, ...args], { encoding: 'utf8', timeout });
  if (run.error) throw run.error;
  const lines = run.stdout.split('\n').filter(Boolean);
  return { code: run.status, lines, last: lines.at(-1) ?? '', stderr: run.stderr };
}

export function removeTrees() {
  for (const root of trees.splice(0)) rmSync(root, { recursive: true, force: true });
}
