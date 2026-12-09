// Registered files, descriptions, licences and uses match the asset folders and their consumers.
// The assets check: a registry of assets (assets/assets.json, an app's or the shared registry) against its folder and its
// code. A file of the folder the registry does not list; a row with no file, with no "is", with no licence (its own or
// the registry's); a row whose "usedBy" names no component or module of the app (for the shared registry, no site); a file no
// source names (by its name or, for a drawing, by drawing('<name>') or drawing(<a constant that holds the name>); for
// the shared files, the sites' code, build.json, content, config and supplements count, and an icon is also named by its
// bare name in an "icon" field of a site whose code makes the icon's file of that field); an assets folder with no
// registry. A row whose
// key ends in `/` stands for a folder whose files a manifest lists (`listedBy`, a path from the root, its `files`
// by file name): a file in the folder the manifest does not list, or listed and missing, is a finding, and the folder's
// files are named by that list, not by a source. Its unit is a row of a registry (the files of each folder are counted
// beside); a run that reads no row ends red.
//
//   node scripts/check/assets.mjs [<site>] [--root=<folder>]
import { join, basename, posix, sep, relative } from 'node:path';
import { pathExists, ROOT, APPS, ALL_APPS, only, rel, read, walk, report, constants, walkAppCode } from './lib.mjs';

const REGISTRY = 'assets.json';
const FOLDER_END = '/';
const LISTED_BY = 'listedBy';
// a site's folders of data whose JSON names the shared files
const SITE_DATA = ['content', 'config', 'supplements'];
// code that turns a record's icon field into a shared icon's file: `${ICONS}${s.icon}.svg`, or '…/icons/' + icon + '.svg'
const ICON_FIELD_TO_FILE = /\.icon\}\.svg|\+ icon \+ '\.svg'/;
const SOURCE = /\.(m?js|html|css)$/;
const findings = [];
let rowsRead = 0;
let filesRead = 0;

// Owner names are relative to a source role, without the module extension. Walked files witness each owner.
function sourceOwners(src, code) {
  const owners = new Set();
  for (const file of code) {
    const members = relative(src, file).split(sep);
    if (members.length > 1) members.shift();
    const member = members.join('/');
    if (/\.m?js$/.test(member)) owners.add(member.replace(/\.m?js$/, ''));
    members.pop();
    while (members.length) {
      owners.add(members.join('/'));
      members.pop();
    }
  }
  return owners;
}

// a folder row: the files of the folder are the ones the manifest the row names lists in its `files`, no more
// and no fewer; the manifest is a path from the repository's root
function checkFolder(where, folder, row, files) {
  const listedBy = row[LISTED_BY];
  const file = typeof listedBy === 'string' ? join(ROOT, listedBy) : null;
  if (!file || !pathExists(file)) { findings.push(`${where}: ${folder} names no ${LISTED_BY} file that exists`); return; }
  const listed = JSON.parse(read(file)).files;
  if (listed === null || typeof listed !== 'object' || Array.isArray(listed) || Object.keys(listed).length === 0) { findings.push(`${where}: ${folder} is listed by ${listedBy}, which holds no files`); return; }
  const present = files.filter((f) => f.startsWith(folder)).map((f) => f.slice(folder.length));
  for (const name of present) if (!(name in listed)) findings.push(`${where}: ${folder}${name} is in the folder and ${listedBy} does not list it`);
  for (const name of Object.keys(listed)) if (!present.includes(name)) findings.push(`${where}: ${folder}${name} is listed by ${listedBy} and there is no such file`);
}

// a registry against its folder and the sources that name its files; `isShared`: the shared registry, whose files the
// sites name (in their code, their build.json, their content and config) and whose users are the sites
function check(dir, src, isShared = false) {
  if (!pathExists(dir)) return;
  const file = join(dir, REGISTRY);
  const files = walk(dir, (n) => n !== REGISTRY).map((f) => relative(dir, f).split(sep).join(posix.sep));
  if (!pathExists(file)) { findings.push(`${rel(dir)}: an assets folder with no registry (${REGISTRY})`); return; }
  const reg = JSON.parse(read(file));
  const where = rel(file);
  const rows = reg.files || {};
  rowsRead += Object.keys(rows).length;
  filesRead += files.length;
  const code = isShared ? walk(src, name => SOURCE.test(name)) : walkAppCode(src, name => SOURCE.test(name));
  const withBuild = (app, files) => {
    const build = join(app, 'build.mjs');
    return (pathExists(build) ? [...files, build] : files).map(read).join('\n');
  };
  const sites = isShared ? ALL_APPS.filter((a) => pathExists(join(ROOT, 'src', a, 'build.json'))) : [];
  const siteCode = new Map(sites.map(site => {
    const app = join(ROOT, 'src', site);
    return [site, withBuild(app, walkAppCode(app, name => SOURCE.test(name)))];
  }));
  const siteData = (a) => SITE_DATA.flatMap((d) => walk(d === 'content' ? join(ROOT, 'data', a, d) : join(ROOT, 'src', a, d), (n) => n.endsWith('.json')).map(read)).join('\n');
  const own = isShared ? code.map(read).join('\n') : withBuild(src, code);
  const sources = [own, ...sites.flatMap((a) => [siteCode.get(a), read(join(ROOT, 'src', a, 'build.json')), siteData(a)])].join('\n');
  // a site whose code makes a file of a record's "icon" field (`${ICONS}${s.icon}.svg`) names a shared icon by its bare
  // name in its data: "icon": "fsx" is icons/fsx.svg; in another site the same key names nothing
  const iconNames = new Set(sites.filter((a) => ICON_FIELD_TO_FILE.test(siteCode.get(a)))
    .flatMap((a) => [...siteData(a).matchAll(/"icon"\s*:\s*"([a-z0-9-]+)"/g)].map((m) => `icons/${m[1]}.svg`)));
  const owners = isShared ? new Set(sites) : sourceOwners(src, code);
  // the drawings code names through a constant: drawing(CREATURE_HEDGEHOG) names what CREATURE_HEDGEHOG holds
  const held = constants(code.filter(path => /\.m?js$/.test(path)));
  const drawn = new Set([...sources.matchAll(/(?:drawing|renderDrawing)\(([A-Z][A-Z0-9_]*)\b/g)].map((m) => held.get(m[1])).filter(Boolean));
  const folders = Object.keys(rows).filter((f) => f.endsWith(FOLDER_END));
  for (const f of files) if (!(f in rows) && !folders.some((folder) => f.startsWith(folder))) findings.push(`${where}: ${f} is not listed`);
  for (const [f, row] of Object.entries(rows)) {
    if (!f.endsWith(FOLDER_END) && !files.includes(f)) findings.push(`${where}: ${f} is listed, and there is no such file`);
    if (!row.is) findings.push(`${where}: ${f} does not say what it is`);
    if (!row.licence && !reg.licence) findings.push(`${where}: ${f} has no licence`);
    for (const u of row.usedBy || []) if (!owners.has(u)) findings.push(`${where}: ${f} is used by "${u}", which is no ${isShared ? 'site' : 'component or module'}`);
    if (f.endsWith(FOLDER_END)) { checkFolder(where, f, row, files); continue; }
    const name = basename(f).replace(/\.svg$/, '');
    if (!sources.includes(basename(f)) && !sources.includes(`drawing('${name}'`) && !sources.includes(`renderDrawing('${name}'`) && !drawn.has(name) && !iconNames.has(f)) findings.push(`${where}: ${f} is named by no source`);
  }
}

for (const a of APPS) check(join(ROOT, 'src', a, 'assets'), join(ROOT, 'src', a));
if (!only) check(join(ROOT, 'src/shared', 'assets'), join(ROOT, 'src/shared'), true);
report('assets', findings, [[rowsRead, 'registry rows', 'no assets/assets.json holds a row'], [filesRead, 'asset files']]);
