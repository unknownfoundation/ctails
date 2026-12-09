// Required documents exist, named paths resolve, prose describes the present and generated documents match their sources.
// An app has an overview in docs/<site>/ and the guides its domains need
// (data.md for content/ or data/, config.md for config/, states.md for pages.json, assets.md for assets/ and
// keyboard.md for consts/keyboard.json). Generated documents match their registries. Local Markdown destinations
// resolve relative to the document. A file or directory cited in a code span resolves in the document's subject
// or from the site root. Page addresses come from a page registry or the built output. Exact registered report
// folders resolve even on a clean checkout. The check matches guide fragments to headings or generated design system
// IDs. The conventions and glossary use code spans for examples.
// Public documentation describes the present and cannot name task IDs or supplement files.
// The full scan allows the Pages publishing workflow as the site's sole release configuration.
// The root README and site guides name scripts that the package provides. A run that reads no documents ends red.
//
//   node scripts/check/docs.mjs [<site>] [--root=<folder>]
import { basename, join, posix } from 'node:path';
import { lstatSync, readdirSync } from 'node:fs';
import { pathExists, ROOT, ALL_APPS, APPS, only, rel, read, walk, localPath, report } from './lib.mjs';
import { PUBLIC_PRODUCTS } from '../build/places.mjs';
import { REPORT_FOLDERS } from '../test/report-run.mjs';
import { BUG_REPORT, CALENDAR_DATE, OPEN_TASK, PROJECT_HISTORY } from './mentions/prose.mjs';

const findings = [];
let docsRead = 0;
let generatedRead = 0;
const CODE_PATH = /`([^\s`<>*{}]+(?:\/|\.(?:md|json|mjs|js|css|svg|html|py|toml)(?:[?#][^\s`<>*{}]*)?))`/g;
// Inline links (including images) and reference definitions. Code and fenced examples are scanned separately.
const MARKDOWN_LINK = /(?<!\\)\]\(\s*(?:<([^>\n]+)>|([^\s)]+))(?=\s|\))|^ {0,3}\[[^\]\n]+\]:\s*(?:<([^>\n]+)>|(\S+))/g;
const TIME_RELATIVE = /\b(?:previously|used to|no longer|will|planned|later|for now|temporary|legacy|draft|pending)\b/i;
const CODE_IDENTIFIER = /(?<![\w-])(?:[a-z_$][\w$]*(?:\.[a-z_$][\w$]*)*\([^()]*\)|[a-z]{2,}(?:[A-Z][a-z\d]*)+[\w$]*|[a-z]+(?:_[a-z\d]+)+|[A-Z]+(?:_[A-Z\d]+)+)(?![\w-])|(?<=`)[A-Z][a-z]+(?:[A-Z][a-z\d]*)+(?=`)/g;
const ROUTINE_NAME = /\b(?:function|method)\s+`([\w$.]+)`/gi;
const SOURCE_LINE = /\.(?:m?js|py|css|html)(?::\d+|#L\d+)\b/i;
const IMPLEMENTATION = /\.(?:m?js|py|css)$/i;
const FILE_COMMAND = /\b(?:node|python3?|npm run test:file --) (?:--?[\w-]+\s+)*([\w./-]+\.(?:m?js|py))(?=$|[\s`])/g;
const RELEASE_INSTRUCTIONS = /\b(?:GitHub (?:Actions|Pages)|workflows?)\b/i;
// These AWS names describe services and their features in the reference.
const AWS_WORKFLOWS = /\b(?:Express Workflows|Standard Workflows|Amazon Managed Workflows for Apache Airflow)\b/g;
const SCRIPT_CALL = /\bnpm (?:run(?:-script)? ([a-z][\w:-]*)|(test)(?![\w:-]))/g;
const KEY_COLUMN = /^\| (?:Key|File or Key|Declaration|Example Key) \|/;
const FIELD_KEY = /`[a-zA-Z_$][\w$.-]*`/g;
const CASE_STEPS = /^\| Scene \| Opens At \| Steps \|/;
const STEP_SELECTOR = /((?:Press|into|Set) )`(?:[.#\[]|[a-z]+(?=[:\[]))[^\x60]*`/g;
const BY_EXAMPLE = new Set(['docs/repository/conventions.md', 'docs/repository/glossary.md']);
const DESIGN_SYSTEM_PAGES = new Set(['family', ...PUBLIC_PRODUCTS].map(site => `docs/${site}/ui-design-system.html`));
const REQUIRED_GUIDES = ['docs/repository/build.md', 'docs/cloudforest/played-games.md', ...DESIGN_SYSTEM_PAGES];
const reportFolders = new Set(Object.values(REPORT_FOLDERS));
const packageFile = join(ROOT, 'package.json');
const npmScripts = pathExists(packageFile) ? JSON.parse(read(packageFile)).scripts ?? {} : {};
// the generators are the tree's own, so a planted copy renders its own registries
const GENERATORS = join(ROOT, 'scripts', 'generate');
const supplementNames = new Set();
for (const folder of [join(ROOT, 'src/family'), ...ALL_APPS.map(site => join(ROOT, 'src/apps', site))]) {
  for (const file of walk(join(folder, 'supplements'), name => name.endsWith('.json'))) supplementNames.add(basename(file));
}

const files = new Set(walk(ROOT).map(rel));
const names = new Map();
for (const file of files) {
  for (let path = file; path !== '.'; path = posix.dirname(path)) {
    const name = posix.basename(path);
    if (!names.has(name)) names.set(name, new Set());
    names.get(name).add(path);
  }
}

const registeredPages = new Set();
for (const site of ALL_APPS) {
  const registry = join(ROOT, 'src/apps', site, 'pages.json');
  if (pathExists(registry)) {
    try {
      for (const path of Object.keys(JSON.parse(read(registry)).pages)) registeredPages.add(path);
    } catch (error) {
      findings.push(`${rel(registry)}: cannot read page addresses (${error.message})`);
    }
  }
}

function insideSite(path) {
  return path !== '..' && !path.startsWith('../') && !posix.isAbsolute(path);
}

function sourcePathExists(path) {
  return insideSite(path) && (path === '.' || names.get(posix.basename(path))?.has(path));
}

function outputPathExists(path) {
  if (!insideSite(path) || posix.normalize(path) !== path) return false;
  if (registeredPages.has(path) || reportFolders.has(path)) return true;
  const site = path.split('/')[0];
  const roots = ['dist', ...ALL_APPS.filter(app => app === site || site === 'family').map(app => `src/apps/${app}/dist`)];
  return roots.some(root => localPath(join(ROOT, root, path)));
}

function codePathExists(doc, path) {
  const documentFolder = posix.dirname(doc);
  if (path.startsWith('./') || path.startsWith('../')) return sourcePathExists(posix.normalize(posix.join(documentFolder, path)));
  if (sourcePathExists(posix.normalize(path)) || outputPathExists(path)) return true;

  const site = doc.match(/^(?:apps|docs)\/([^/]+)\//)?.[1];
  const app = ALL_APPS.includes(site) ? `src/apps/${site}` : null;
  const appDirs = app ? [app, `${app}/assets`, `${app}/config`, `${app}/data`, `${app}/content`, `${app}/src`, `docs/${site}`] : [];
  const family = doc.startsWith('docs/family/');
  const subjects = [documentFolder, ...appDirs, ...(family ? ['src/family', 'docs/family'] : [])];
  if (subjects.some(folder => sourcePathExists(posix.normalize(posix.join(folder, path))))) return true;

  if (path === 'dist') return app ? files.has(`${app}/build.json`) : files.has('scripts/build/site.mjs');
  if (path.includes('/')) return false;
  return [...(names.get(path) ?? [])].some(candidate => subjects.some(folder => folder !== '.' && candidate.startsWith(folder + '/')));
}

const headingIds = new Map();

function headingsIn(path) {
  if (headingIds.has(path)) return headingIds.get(path);
  const ids = new Set();
  const lines = read(join(ROOT, path)).replace(/<!--[\s\S]*?-->/g, '').split('\n');
  let fence;
  for (const [index, line] of lines.entries()) {
    const marker = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (marker && !fence) { fence = marker; continue; }
    if (marker && fence && marker.startsWith(fence)) { fence = undefined; continue; }
    if (fence) continue;
    const atx = /^ {0,3}#{1,6}\s+(.+?)\s*#*\s*$/.exec(line)?.[1];
    const setext = /^ {0,3}(?:=+|-+)\s*$/.test(lines[index + 1] ?? '') && /^ {0,3}\p{L}/u.test(line);
    const heading = atx ?? (setext ? line : '');
    if (!heading) continue;
    const stem = heading.trim().toLowerCase().replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/<[^>]+>/g, '').replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
    let id = stem;
    for (let suffix = 1; ids.has(id); suffix++) id = `${stem}-${suffix}`;
    ids.add(id);
  }
  headingIds.set(path, ids);
  return ids;
}

function runnableFiles(text) {
  const commands = [...text.matchAll(SCRIPT_CALL)].map(([, run, test]) => npmScripts[run ?? test] ?? '');
  return new Set([text, ...commands].flatMap(command => [...command.matchAll(FILE_COMMAND)].map(([, path]) => posix.normalize(path))));
}

function isEditLink(line, match) {
  const before = line.slice(0, match.index);
  const start = before.slice(0, before.lastIndexOf('[')).replace(/^\s*(?:(?:[-*+]|\d+\.)\s+)?/, '');
  if (/^(?:edit|change|replace) (?:the )?$/i.test(start)) return true;
  const after = line.slice(match.index + match[0].length);
  return /^open (?:the )?$/i.test(start) && /^\)\s+(?:and|to) (?:edit|change|replace|add|remove)\b/i.test(after);
}

function hasFragment(target, fragment) {
  if (target.endsWith('.md')) return headingsIn(target).has(fragment);
  return [...read(join(ROOT, target)).matchAll(/\bid="([^"]+)"/g)].some(([, id]) => id === fragment);
}

function checkLink(doc, line, destination, runnable, isEdit) {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(destination)) return;
  let path, fragment;
  try {
    path = decodeURIComponent(destination.split(/[?#]/, 1)[0]);
    fragment = decodeURIComponent(destination.split('#').slice(1).join('#'));
  } catch {
    findings.push(`${doc}:${line}: links to an invalid address \`${destination}\``);
    return;
  }
  const target = path ? posix.normalize(path.startsWith('/') ? path.slice(1) : posix.join(posix.dirname(doc), path)).replace(/\/$/, '') : doc.replace(/ui-design-system\.source\.md$/, 'ui-design-system.html');
  if (!insideSite(target)) {
    findings.push(`${doc}:${line}: links outside the site to \`${destination}\``);
  } else if (!sourcePathExists(target) && !(path.endsWith('.html') && outputPathExists(path.replace(/^\//, '')))) {
    findings.push(`${doc}:${line}: links to \`${destination}\`, which does not exist`);
  } else if (fragment && (target.endsWith('.md') || DESIGN_SYSTEM_PAGES.has(target)) && !hasFragment(target, fragment)) {
    findings.push(`${doc}:${line}: links to \`${destination}\`, which has no matching heading fragment`);
  } else if (IMPLEMENTATION.test(target) && !runnable.has(target) && !isEdit) {
    findings.push(`${doc}:${line}: links to implementation \`${destination}\` without a command or editing instruction`);
  }
}

function prohibitedNames(path, text) {
  const site = path.match(/^(?:docs|apps)\/([^/]+)\//)?.[1];
  for (const [i, line] of text.split('\n').entries()) {
    for (const [id] of line.matchAll(/\bT-[a-z][a-z0-9-]*-\d+\b/g)) findings.push(`${path}:${i + 1}: task ID ${id} is not permitted in site documentation`);
    // A qualified data path distinguishes a product record from a supplement of the same name.
    for (const [file] of line.matchAll(/(?:[\w.-]+\/)*[\w-]+\.json\b/g)) {
      if (!supplementNames.has(file.split('/').at(-1))) continue;
      const localFile = site && file.includes('/') && !file.includes('supplements/') &&
        [file, `src/apps/${site}/${file}`, `src/apps/${site}/data/${file}`].some(path => files.has(path));
      if (!localFile) findings.push(`${path}:${i + 1}: supplement filename ${file} is not permitted in site documentation`);
    }
  }
}

function heldTo(doc) {
  const text = read(doc);
  docsRead++;
  const path = rel(doc);
  const runnable = runnableFiles(text);
  prohibitedNames(path, text);
  let fence;
  let keyColumn = false;
  let caseSteps = false;
  let settingsTable = false;
  let generatedSettings = false;
  const rule = /^docs\/([^/]+)\/rules\/([^/]+)\.md$/.exec(path);
  const hasRuleConfig = rule && files.has(`src/apps/${rule[1]}/config/rules/${rule[2]}.json`);
  for (const [index, line] of text.replace(/<!--[\s\S]*?-->/g, comment => comment.replace(/[^\n]/g, ' ')).split('\n').entries()) {
    for (const [, run, test] of line.matchAll(SCRIPT_CALL)) {
      const script = run ?? test;
      if (!Object.hasOwn(npmScripts, script)) findings.push(`${path}:${index + 1}: npm script "${script}" is missing from package.json`);
    }
    if (RELEASE_INSTRUCTIONS.test(line.replace(AWS_WORKFLOWS, ''))) {
      findings.push(`${path}:${index + 1}: release and hosting instructions belong outside the site documentation`);
    }
    const marker = /^ {0,3}(\`{3,}|~{3,})/.exec(line)?.[1];
    if (marker && !fence) { fence = marker; continue; }
    if (marker && fence && marker.startsWith(fence)) { fence = undefined; continue; }
    if (fence) continue;
    const prose = line.replace(/\`[^\`]*\`/g, '');
    for (const match of prose.matchAll(MARKDOWN_LINK)) {
      const [, inlineAngle, inline, referenceAngle, reference] = match;
      checkLink(path, index + 1, inlineAngle ?? inline ?? referenceAngle ?? reference, runnable, isEditLink(prose, match));
    }
    if (SOURCE_LINE.test(line)) findings.push(`${path}:${index + 1}: names a source line`);
    const words = line.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/https?:\/\/[^\s`<>]+/g, '');
    const plain = words.replace(/`[^`]*`/g, '');
    const time = PROJECT_HISTORY.exec(plain) ?? TIME_RELATIVE.exec(plain);
    if (time) findings.push(`${path}:${index + 1}: time-relative wording "${time[0]}"`);
    for (const [pattern, reason] of [[BUG_REPORT, 'a bug report'], [CALENDAR_DATE, 'a calendar date'], [OPEN_TASK, 'an open task marker']]) {
      const violation = pattern.exec(words);
      if (violation) findings.push(`${path}:${index + 1}: ${reason} "${violation[0]}"`);
    }
    if (line.startsWith('## ')) generatedSettings = hasRuleConfig && line === '## Settings';
    if (!line.startsWith('|')) keyColumn = caseSteps = settingsTable = false;
    if (KEY_COLUMN.test(line)) keyColumn = true;
    if (path.endsWith('/cases.md') && CASE_STEPS.test(line)) caseSteps = true;
    if (generatedSettings && line === '| Key | Value |') settingsTable = true;
    // Exact keys, generated settings and selectors in case steps are reference data.
    // Explanations, and call syntax even in a key column, still go through the prose check.
    let identifierText = words;
    if (keyColumn) identifierText = identifierText.replace(/^\|[^|]*/, cell => cell.replace(FIELD_KEY, ''));
    if (settingsTable) identifierText = identifierText.replace(/^(\|[^|]*\|).*\|$/, '$1');
    if (caseSteps) identifierText = identifierText.replace(/^(\|[^|]*\|[^|]*\|)(.*)$/, (_, columns, steps) =>
      columns + steps.replace(STEP_SELECTOR, '$1'));
    const identifiers = identifierText.replace(/`([^`]+)`/g, (span, content) => {
      const isReference = /^(?:[?#-]|[^()\s]+\/)|\.(?:md|json|m?js|html|css|svg|py)$/.test(content);
      const isCommand = /^(?:node|npm|python3?) /.test(content);
      return isReference || isCommand ? '' : span;
    });
    const names = new Set([...identifiers.matchAll(CODE_IDENTIFIER)].map(([name]) => name));
    for (const [, name] of identifiers.matchAll(ROUTINE_NAME)) names.add(name);
    for (const name of names) {
      findings.push(`${path}:${index + 1}: code identifier "${name}" in prose`);
    }
    if (BY_EXAMPLE.has(path)) continue;
    for (const [, token] of line.matchAll(CODE_PATH)) {
      const clean = token.replace(/[?#].*$/, '').replace(/\/$/, '');
      if (!codePathExists(path, clean)) findings.push(`${path}: names \`${clean}\`, which does not exist`);
    }
  }
}

// a tree without its generators says so
const generator = pathExists(join(GENERATORS, 'docs.mjs')) ? await import(join(GENERATORS, 'docs.mjs')) : null;
const registryDocs = generator?.registryDocs;
if (!registryDocs && APPS.length) findings.push('scripts/generate/docs.mjs: is missing, so the docs a registry gives cannot be rendered');
for (const a of APPS) {
  const A = join(ROOT, 'src/apps', a), D = join(ROOT, 'docs', a);
  if (files.has(`src/apps/${a}/README.md`)) findings.push(`src/apps/${a}/README.md: use the product overview`);
  const need = [['overview.md', true], ['data.md', pathExists(join(A, 'content')) || pathExists(join(A, 'data'))], ['config.md', pathExists(join(A, 'config'))],
    ['states.md', pathExists(join(A, 'pages.json'))], ['assets.md', pathExists(join(A, 'assets'))],
    ['keyboard.md', pathExists(join(A, 'consts', 'keyboard.json'))]];
  for (const [p, needed] of need) if (needed && !pathExists(join(D, p))) findings.push(`docs/${a}: no ${p}`);
  for (const [p, text] of registryDocs ? await registryDocs(a) : []) {
    if (!pathExists(join(ROOT, p))) {
      findings.push(`${p}: missing generated file (node scripts/generate/docs.mjs ${a})`);
      continue;
    }
    generatedRead++;
    if (read(join(ROOT, p)) !== text) findings.push(`${p}: differs from what its registry gives (node scripts/generate/docs.mjs ${a})`);
  }
  for (const d of walk(D, name => name.endsWith('.md'))) heldTo(d);
}
function hasOnlyPagesWorkflow(githubFolder) {
  const [workflows, ...otherEntries] = readdirSync(githubFolder, { withFileTypes: true });
  if (otherEntries.length || workflows?.name !== 'workflows' || !workflows.isDirectory()) return false;
  const [pages, ...otherWorkflows] = readdirSync(join(githubFolder, workflows.name), { withFileTypes: true });
  return otherWorkflows.length === 0 && pages?.name === 'pages.yml' && pages.isFile();
}

if (!only) {
  const githubFolder = join(ROOT, '.github');
  const releaseConfiguration = lstatSync(githubFolder, { throwIfNoEntry: false });
  if (releaseConfiguration && !(releaseConfiguration.isDirectory() && hasOnlyPagesWorkflow(githubFolder))) {
    findings.push('.github: keep only workflows/pages.yml or remove the directory');
  }
  const appReadmes = new Set(APPS.map(app => `src/apps/${app}/README.md`));
  for (const path of files) {
    if (/\/README\.md$/i.test(path) && !appReadmes.has(path)) findings.push(`${path}: use the site documentation`);
  }
  if (files.has('README.md')) {
    for (const guide of REQUIRED_GUIDES) if (!files.has(guide)) findings.push(`${guide}: required guide is missing`);
  }
  if (generator) {
    try {
      for (const [path, expected] of await generator.repositoryDocs(ROOT)) {
        generatedRead++;
        if (read(join(ROOT, path)) !== expected) findings.push(path + ': stale script catalogue (node scripts/generate/docs.mjs repository)');
      }
    } catch (error) {
      findings.push('repository command and check lists: ' + error.message);
    }
  }
  const keepingFile = join(GENERATORS, 'keeping.mjs');
  try {
    const [kept, keptText] = (await import(keepingFile)).keepingDoc();
    if (read(join(ROOT, kept)) !== keptText) findings.push(`${kept}: its tables differ from what src/family/storage-keys.json gives (node scripts/generate/docs.mjs family)`);
  } catch (error) {
    findings.push('family keys and keeping document: ' + error.message);
  }
  const appDocs = new Set(APPS.flatMap(site => walk(join(ROOT, 'docs', site), name => name.endsWith('.md'))));
  for (const doc of [join(ROOT, 'README.md'),
    ...['docs', 'scripts', 'tests'].flatMap(folder => walk(join(ROOT, folder), name => name.endsWith('.md')))]) {
    if (!appDocs.has(doc) && files.has(rel(doc))) heldTo(doc);
  }
}
report('docs', findings, [[docsRead, 'docs', 'no README and no doc was read'], [generatedRead, 'generated docs']]);
