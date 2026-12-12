// A sound as one file a page loads: the family's sound (src/shared/sound/sound-preference.mjs) set inside a function of its
// own, strict, after its settings (SETTINGS) and the name a page reaches it by (API), and for the family's press the
// press's own feature after it. Cloud Balloon's and Cloud Forest's builds write theirs (<site>/sound.js, from their
// config/sounds.json); dist.mjs writes the shared press where a page loads it (shared/sound/press.js). Nobody edits
// a built sound by hand. And the check that every sound a site's scripts play is one its settings hold.
import { openSourceFiles } from '../repository/source-files.mjs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { browserBundle, browserModulePaths, browserScriptSourcePaths } from './browser-bundle.mjs';
import { reviewQuerySource } from './review-addresses.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CROSS_PRODUCT_ROOT = join(ROOT, 'src/shared');
const PREFERENCE = 'src/shared/sound/sound-preference.mjs';
// the shared press: the address a page loads it by in dist/, and what it is made of
export const PRESS = {
  at: 'shared/sound/press.js',
  feature: 'src/shared/press-sound.mjs',
  settings: join(CROSS_PRODUCT_ROOT, 'config', 'sounds.json'),
  api: 'sound',
};
// a constant a script holds a sound's name in, and a call that plays one
const HELD = /\b(?:var|const|let)\s+([A-Z][A-Z0-9_]*)\s*=\s*'([^']*)'/g;
const PLAYED = /\bplay\(([^\n]*)/g;
// a name the script makes of parts ('sig' + n) is read in full elsewhere: only a whole name is checked
const WHOLE = /'([a-z0-9]+)'(?!\s*\+)/g;
const CONSTANT = /\b([A-Z][A-Z0-9_]*)\b/g;

export function soundSourceParts(root = ROOT) {
  const entries = [PREFERENCE, PRESS.feature];
  const sources = openSourceFiles(root);
  if (entries.every(file => !sources.exists(file))) return [];
  return [...new Set(entries.flatMap(entry => browserModulePaths(root, entry)))];
}

// The title identifies the sound without tying the delivered file to its source location.
export function soundScript({ title, settings, settingsFile, api, press = false }) {
  for (const entry of [PREFERENCE, ...(press ? [PRESS.feature] : [])]) browserModulePaths(ROOT, entry);
  const start = 'import { startSound } from "./' + PREFERENCE + '";';
  const settingSource = settingsFile
    ? 'import settings from "./' + relative(ROOT, settingsFile).split(sep).join('/') + '";'
    : 'const settings = ' + JSON.stringify(settings) + ';';
  const call = 'startSound(settings, ' + JSON.stringify(api) + ', ' + reviewQuerySource(process.env) + ')';
  const contents = [start, settingSource, press ? 'import { bindPress } from "./' + PRESS.feature + '";' : '',
    press ? 'bindPress(' + call + ');' : call + ';'].join('\n');
  const { text } = browserBundle(ROOT, { contents, output: 'sound.js', minifyWhitespace: true });
  return '// ' + title + ', built sound; nobody edits it by hand.\n' + text;
}

export function pressScript() {
  return soundScript({
    title: "The family's press",
    settingsFile: PRESS.settings,
    api: PRESS.api,
    press: true,
  });
}

// Every sound the scripts reached from the build manifest play is one the settings hold.
export function soundsPlayed(scriptsManifest, settings, warn, root = ROOT) {
  const sources = openSourceFiles(root);
  const files = browserScriptSourcePaths(root, scriptsManifest);
  const scripts = files.filter(file => /\.m?js$/.test(file)).map(file => [basename(file), sources.read(file, 'utf8')]);
  const held = new Map(scripts.flatMap(([, t]) => [...t.matchAll(HELD)].map((m) => [m[1], m[2]])));
  for (const [n, t] of scripts) for (const [, call] of t.matchAll(PLAYED)) {
    const names = [...[...call.matchAll(WHOLE)].map((m) => m[1]), ...[...call.matchAll(CONSTANT)].map((m) => held.get(m[1])).filter(Boolean)];
    for (const name of names) if (!settings.sounds[name]) warn(`${n} plays the sound "${name}", which config/sounds.json does not hold`);
  }
}
