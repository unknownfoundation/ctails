// Write the assembled site for publishing, every style and script under a name that carries a short hash of its
// bytes, so a browser or a cache that kept an older file asks for the new one the moment its bytes change.
//   node scripts/build/publish.mjs [--from=<assembled site>] [--out=<folder>]
// The hash follows the bytes alone, so two builds of the same sources publish the same names (no clock). A page keeps
// its address; only the files it loads are renamed. A reference is rewritten only where it names a file exactly: a
// page's src, href or data-loader, a style's url() or @import, a script's quoted string. A file whose references
// cannot all be resolved, or a name two files could claim, stops the run.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, posix, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { foldersOverlap } from './places.mjs';
import { REVIEW_CASES_FILE } from './review-addresses.mjs';

export const HASH_LENGTH = 8;
// the build's own exit code for a site that has not been built, as its other commands use it
const EXIT_NOT_BUILT = 3;
// one value for the whole published site: a page that opens from a browser's cache with an older value reloads once
export const BUILD_FILE = 'version.json';
const BUILD_META = 'ctales-build';
const RELOADED_KEY = 'ctales-reloaded';
const HASHED = new Set(['.css', '.js']);
// the build's own record names the unhashed files and is read only by the build's checks, so it is not published
const UNPUBLISHED = new Set(['.ctales-build.json', REVIEW_CASES_FILE]);
// a part list is loaded from the page's parts folder, so a script's name for it is looked up there as well
const PARTS_FOLDER = 'parts';

function listFiles(root, folder = '') {
  return readdirSync(join(root, folder), { withFileTypes: true }).flatMap(entry => {
    const path = folder ? folder + '/' + entry.name : entry.name;
    return entry.isDirectory() ? listFiles(root, path) : [path];
  }).sort();
}

const isHashed = path => HASHED.has(extname(path));

export function hashedName(path, bytes) {
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, HASH_LENGTH);
  const extension = extname(path);
  return path.slice(0, -extension.length) + '.' + hash + extension;
}

// A lazy loader resolves a bare name against the parts base declared by its caller.
function loaderFolders(texts) {
  const folders = new Map();
  for (const [page, html] of texts) {
    if (!page.endsWith('.html')) continue;
    for (const [tag] of html.matchAll(/<[^<>]+\sdata-loader\s*=[^<>]+>/gi)) {
      const attribute = key => tag.match(new RegExp(`\\s${key}\\s*=\\s*(["'])(.*?)\\1`, 'i'))?.[2];
      const loader = attribute('data-loader')?.split(/[?#]/)[0];
      const base = attribute('data-base');
      if (!loader || base === undefined) continue;
      const path = posix.join(dirname(page),loader);
      if (!folders.has(path)) folders.set(path,new Set());
      folders.get(path).add(posix.join(dirname(page),base));
    }
  }
  return folders;
}

function findReferences(path, text, files, folders) {
  const extension = extname(path);
  const pattern = extension === '.html' ? /\s(?:src|href|data-loader)\s*=\s*(["'])(.*?)\1/gi :
    extension === '.css' ? /(?:url\(\s*|@import\s+)(["']?)([^'"()\s]+)\1/g :
    /(["'])([^"'\s\\]+)\1/g;
  const references = [];
  for (const match of text.matchAll(pattern)) {
    const name = match[2].split(/[?#]/)[0];
    if (!isHashed(name) || /^(?:[a-z]+:|\/\/)/i.test(name)) continue;
    const product = path.split('/')[0];
    const bases = extension !== '.js' || name.includes('/') ? [dirname(path)] :
      folders.get(path) ?? [dirname(path),product,posix.join(product,PARTS_FOLDER)];
    const candidates = [...new Set([...bases].map(base => posix.join(base,name)))];
    if (folders.has(path)) {
      const missing=candidates.find(candidate=>!files.has(candidate));
      if (missing) throw new Error(`${path}: "${missing}" names no built file`);
    }
    const found = candidates.filter(candidate => files.has(candidate));
    if (found.length > 1) throw new Error(`${path}: "${name}" could name ${found.join(' or ')}`);
    if (!found.length) throw new Error(`${path}: "${name}" names no built file`);
    references.push({ name, token:match[0], target:found[0] });
  }
  return references;
}

export function publishSite(from, out) {
  if (foldersOverlap(from,out)) throw new Error(`publish: input and output overlap: ${from} and ${out}`);
  const files = new Set(listFiles(from).filter(path => !UNPUBLISHED.has(basename(path))));
  const texts = new Map([...files].filter(path => /\.(?:html|css|js)$/.test(path))
    .map(path => [path, readFileSync(join(from, path), 'utf8')]));
  const folders = loaderFolders(texts);
  const references = new Map([...texts].map(([path, text]) => [path, findReferences(path, text, files, folders)]));
  const names = new Map();
  // a file is hashed after the files it names, so its hash covers the names it now carries
  const visiting = new Set();
  const settle = path => {
    if (names.has(path)) return names.get(path);
    if (visiting.has(path)) throw new Error(`${path}: its references form a loop`);
    visiting.add(path);
    let text = texts.get(path);
    for (const { name, token, target } of references.get(path) ?? []) {
      const renamed = settle(target);
      const replacement = name.slice(0, name.length - basename(target).length) + basename(renamed);
      // the whole matched token is replaced, so a name inside a longer name or a comment is left alone
      text = text.split(token).join(token.replace(name, replacement));
    }
    if (text !== undefined) texts.set(path, text);
    visiting.delete(path);
    const published = isHashed(path) ? hashedName(path, text ?? readFileSync(join(from, path))) : path;
    names.set(path, published);
    return published;
  };
  for (const path of files) settle(path);
  // A new script or stylesheet invalidates pages even when their addresses stay the same.
  const build = createHash('sha256').update([...names.values()].filter(isHashed).sort().join('\n')).digest('hex').slice(0, HASH_LENGTH);
  for (const [path, text] of texts) if (extname(path) === '.html') texts.set(path, withBuildCheck(path, text, build));
  rmSync(out, { recursive: true, force: true });
  for (const path of files) {
    const target = join(out, names.get(path));
    mkdirSync(dirname(target), { recursive: true });
    if (texts.has(path)) writeFileSync(target, texts.get(path));
    else cpSync(join(from, path), target);
  }
  writeFileSync(join(out, BUILD_FILE), JSON.stringify({ build }) + '\n');
  return { files: files.size, renamed: [...names].filter(([path, name]) => path !== name).length, names, build };
}

// The history entry survives reload even when the browser refuses session storage.
async function refreshPage(fetchVersion,current,key) {
  try {
    const entry=globalThis.history;
    const onArrival=entry?.state?.[key];
    const response=await fetchVersion();
    if (!response.ok) throw new Error('HTTP '+response.status);
    const version=await response.json();
    if (typeof version?.build!=='string') throw new Error('build must be a string');
    if (version.build===current) return;
    try {
      const stored=sessionStorage.getItem(key);
      // A legacy build hash identifies no page, so start its list on this visit.
      const record=stored?.startsWith('{') ? JSON.parse(stored) : null;
      const pages=record?.build===version.build && Array.isArray(record.pages) ? record.pages : [];
      if (pages.includes(location.pathname)) return;
      sessionStorage.setItem(key,JSON.stringify({build:version.build,pages:[...pages,location.pathname]}));
    } catch (error) {
      if (!entry?.replaceState) throw error;
      const alreadyReloaded=onArrival===version.build || entry.state?.[key]===version.build;
      entry.replaceState({...entry.state,[key]:version.build},'');
      if (alreadyReloaded) return;
    }
    location.reload();
  } catch (error) {
    console.warn('Version check: '+error.message);
  }
}

export function withBuildCheck(path, text, build) {
  const root = '../'.repeat(path.split('/').length - 1);
  const check = `<meta name="${BUILD_META}" content="${build}"><script>(${refreshPage})(` +
    `()=>fetch("${root}${BUILD_FILE}",{cache:"no-store"}),"${build}","${RELOADED_KEY}");</script>`;
  if (!text.includes('</head>')) throw new Error(`${path}: no </head> to carry the build check`);
  return text.replace('</head>', check + '</head>');
}


// every hashed file a published file names resolves, and no file names an unhashed style or script
export function findPublishProblems(out) {
  const files = new Set(listFiles(out));
  const problems = [];
  const texts = new Map([...files].filter(path => /\.(?:html|css|js)$/.test(path))
    .map(path => [path,readFileSync(join(out,path),'utf8')]));
  const folders = loaderFolders(texts);
  for (const [path,text] of texts) {
    try {
      for (const { target } of findReferences(path, text, files, folders)) {
        if (!/\.[0-9a-f]{8}\.(?:css|js)$/.test(target)) problems.push(`${path}: names ${target}, which carries no hash`);
      }
    } catch (error) { problems.push(error.message); }
    if (isHashed(path) && !/\.[0-9a-f]{8}\.(?:css|js)$/.test(path)) problems.push(`${path}: published without a hash`);
  }
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = resolve(dirname(new URL(import.meta.url).pathname), '../..');
  const option = name => process.argv.find(arg => arg.startsWith('--' + name + '='))?.split('=')[1];
  const from = resolve(option('from') ?? join(root, 'dist'));
  const out = resolve(option('out') ?? join(root, 'publish'));
  if (!existsSync(from)) { console.error(`publish: ${relative(process.cwd(), from)} is missing; build first`); process.exit(EXIT_NOT_BUILT); }
  const { files, renamed } = publishSite(from, out);
  const problems = findPublishProblems(out);
  for (const problem of problems) console.error('publish: ' + problem);
  console.log(`publish: ${files} files, ${renamed} renamed by their hash, ${problems.length} problems`);
  process.exit(problems.length ? 1 : 0);
}
