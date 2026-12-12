// A sound as one file a page loads: the family's sound (src/shared/sound/sound-preference.js) set inside a function of its
// own, strict, after its settings (SETTINGS) and the name a page reaches it by (API), and for the family's press the
// press's own feature after it. Cloud Balloon's and Cloud Forest's builds write theirs (<site>/sound.js, from their
// config/sounds.json); dist.mjs writes the shared press where a page loads it (shared/sound/press.js). Nobody edits
// a built sound by hand. And the check that every sound a site's scripts play is one its settings hold.
import { openSourceFiles } from '../repository/source-files.mjs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { withoutLineComments } from './code-walk.mjs';
import { reviewQuerySource } from './review-addresses.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CROSS_PRODUCT_ROOT = join(ROOT, 'src/shared');
const PREFERENCE = join(CROSS_PRODUCT_ROOT, 'sound/sound-preference.js');
const PLAYER = join(CROSS_PRODUCT_ROOT, 'sound/sound-player.js');
const SYNTHESIS = join(CROSS_PRODUCT_ROOT, 'sound/sound-synthesis.js');
const SOUND_PARTS = [PLAYER, SYNTHESIS, PREFERENCE];
// the shared press: the address a page loads it by in dist/, and what it is made of
export const PRESS = {
  at: 'shared/sound/press.js',
  feature: join(CROSS_PRODUCT_ROOT, 'press-sound.js'),
  settings: join(CROSS_PRODUCT_ROOT, 'config', 'sounds.json'),
  api: 'sound',
};
// a constant a script holds a sound's name in, and a call that plays one
const HELD = /\b(?:var|const|let)\s+([A-Z][A-Z0-9_]*)\s*=\s*'([^']*)'/g;
const PLAYED = /\bplay\(([^\n]*)/g;
// a name the script makes of parts ('sig' + n) is read in full elsewhere: only a whole name is checked
const WHOLE = /'([a-z0-9]+)'(?!\s*\+)/g;
const CONSTANT = /\b([A-Z][A-Z0-9_]*)\b/g;

function read(f) { return openSourceFiles().read(f, 'utf8'); }

export function soundSourceParts() {
  return [...SOUND_PARTS, PRESS.feature].map(path => relative(ROOT, path).split(sep).join('/'));
}

// The title identifies the sound without tying the delivered file to its source location.
export function soundScript({ title, settings, api, then = '' }) {
  return [`// ${title}, built sound; nobody edits it by hand.`, '(() => {', "'use strict';",
    `const SETTINGS = ${JSON.stringify(settings)};`, `const API = '${api}';`, `const SOUND_QUERY = ${reviewQuerySource(process.env)};`,
    `${withoutLineComments(SOUND_PARTS.map(read).join('') + then)}})();`, ''].join('\n');
}

export function pressScript() {
  return soundScript({
    title: "The family's press",
    settings: JSON.parse(read(PRESS.settings)),
    api: PRESS.api,
    then: read(PRESS.feature),
  });
}

// every sound the scripts of a folder play, by its name or by a constant that holds it, is one the settings hold
export function soundsPlayed(folder, entries, settings, warn, root = ROOT) {
  const sources = openSourceFiles(root);
  const files = [...entries.map(file => join(folder, file)),
    ...['adapters', 'managers'].flatMap(role => sources.listRoleFiles(join(folder, role)))];
  const scripts = files.filter(file => file.endsWith('.js')).map(file => [basename(file), sources.read(file, 'utf8')]);
  const held = new Map(scripts.flatMap(([, t]) => [...t.matchAll(HELD)].map((m) => [m[1], m[2]])));
  for (const [n, t] of scripts) for (const [, call] of t.matchAll(PLAYED)) {
    const names = [...[...call.matchAll(WHOLE)].map((m) => m[1]), ...[...call.matchAll(CONSTANT)].map((m) => held.get(m[1])).filter(Boolean)];
    for (const name of names) if (!settings.sounds[name]) warn(`${n} plays the sound "${name}", which config/sounds.json does not hold`);
  }
}
