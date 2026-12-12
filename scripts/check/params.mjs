// Bundled scripts use registered address parameters through their named constants and read each registered parameter.
// The params check: the parameters of a site's address are its pages.json's (each page's "params", the one registry
// of them), set into its script as PARAM by scripts/build/js.mjs. In the parts of a site's script (its build.json,
// the family's among them) a parameter is read, and an address built, by PARAM.<name>, never by a name the part writes
// itself; every
// PARAM.<name> a part reads is registered; every parameter registered is read by a part. The family's sound reads
// its own parameter (SOUND_PARAM, `sound`), which every site registers. Its unit is a registered parameter, with the
// script parts counted beside; a run that reads none of either ends red, and so does a sound part that does not
// names its parameter.
//
//   node scripts/check/params.mjs [<site>] [--root=<folder>]
import { join } from 'node:path';
import { pathExists, ROOT, APPS, read, report } from './lib.mjs';
import { browserScriptSourcePaths } from '../build/browser-bundle.mjs';

const SOUND = 'src/shared/sound/sound-preference.mjs';
const SOUND_PARAM = /const SOUND_PARAM = '([a-z]+)'/;
// a parameter read by a name written in place: .get('x') or .has('x') on the address's parameters
const WRITTEN = /\b(?:params|address|p)\.(?:get|has)\(\s*['"]([A-Za-z]+)['"]/g;
// an address built with a parameter's name written into it: '?screen=end', '&game='
const BUILT = /['"][^'"\n]*[?&]([a-z]+)=[^'"\n]*['"]/g;
const READ = /\bPARAM\.([A-Za-z]+)\b/g;
const findings = [];
const bare = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

let parametersRead = 0;
let partsRead = 0;
const soundParam = SOUND_PARAM.exec(pathExists(join(ROOT, SOUND)) ? read(join(ROOT, SOUND)) : '')?.[1];
if (!soundParam) findings.push(`${SOUND}: holds no SOUND_PARAM, the name of the parameter the family's sound reads`);
for (const a of APPS) {
  const pagesPath = join(ROOT, 'src', a, 'pages.json'), build = join(ROOT, 'src', a, 'build.json');
  if (!pathExists(pagesPath)) continue;
  const registered = new Set(Object.values(JSON.parse(read(pagesPath)).pages).flatMap((p) => Object.keys(p.params || {})));
  const scripts = pathExists(build) ? JSON.parse(read(build)).scripts : null;
  const parts = scripts ? browserScriptSourcePaths(ROOT, scripts) ?? [] : [];
  parametersRead += registered.size;
  partsRead += parts.length;
  const read_ = new Set();
  for (const part of parts) {
    const text = bare(read(join(ROOT, part)));
    for (const [, name] of text.matchAll(WRITTEN)) findings.push(`${part}: reads the parameter "${name}" by a name it writes; read PARAM.${name}`);
    for (const [, name] of text.matchAll(BUILT)) findings.push(`${part}: builds an address with the parameter "${name}" written in; use PARAM.${name}`);
    for (const [, name] of text.matchAll(READ)) {
      read_.add(name);
      if (!registered.has(name)) findings.push(`${part}: reads PARAM.${name}, which src/${a}/pages.json does not register`);
    }
  }
  if (soundParam && !registered.has(soundParam)) findings.push(`src/${a}/pages.json: registers no "${soundParam}", which the family's sound reads`);
  if (soundParam) read_.add(soundParam);
  for (const name of registered) if (!read_.has(name)) findings.push(`src/${a}/pages.json: registers "${name}", which no part of its script reads`);
}
report('params', findings, [[parametersRead, 'registered parameters', 'no pages.json registers a parameter'], [partsRead, 'script parts', 'no build.json lists a script part']]);
