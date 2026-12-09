// The family's sound scripts as the sheet of sounds loads them: the family's press (scripts/build/sound.mjs writes it,
// the family's sound with its press) and each product's own script as its build ships it
// (src/apps/<site>/dist/<site>/sound.js), each with the --snd-* lengths its product's bundled stylesheet gives it. The
// names content/sounds.json shows are checked against the names each script holds: the keys of its SOUNDS = { … }, or
// of the sounds of the SETTINGS its build set into it; a script played by a method of its own offers that method too.
import { readSoundNames } from '../../../../scripts/generate/design-system/sound-script-names.mjs';
import { openSourceFiles } from '../../../../scripts/repository/source-files.mjs';
import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { FAMILY_SRC, PRESS_SCRIPT, builtOf, addressOf } from './paths.mjs';
import { readProductConfig, pressSoundSettings, balloonSoundSettings, soundMeasurement } from './config.mjs';
import { SOUNDS, FIGURES } from './content.mjs';
import { readRawWord } from './locales.mjs';
import { formatSignedFigure } from './html.mjs';
import { warn } from './problems.mjs';
import { familyPress } from '../../../../scripts/build/sound.mjs';
import { ROOT } from '../../../../scripts/build/places.mjs';

const FAMILY = 'family';
const SOUND_FILE = join(FAMILY_SRC, 'features', 'sound.js');
const OWN_FILE = 'sound.js';
const LENGTH = /(--snd-[a-z0-9-]+)\s*:\s*([^;]+);/g;

const read = (file) => (existsSync(file) ? readFileSync(file, 'utf8') : (warn(`no ${relative(ROOT, file)}: build its product first`), ''));

// the --snd-* lengths of a product's bundled stylesheet, the last of each winning as in the cascade
function readProductSoundDurations(site) {
  const durations = {};
  for (const durationMatch of read(join(builtOf(site), `${site}.css`)).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(LENGTH)) durations[durationMatch[1]] = durationMatch[2].trim();
  return durations;
}

// each product's script: where this dist/ holds it, the address a sheet loads it by, the built file it is copied from
function listProductSoundScripts() {
  return SOUNDS.products.map((product) => (product.script === FAMILY
    ? { product: product, at: PRESS_SCRIPT.replace('../', ''), address: PRESS_SCRIPT, text: familyPress, built: null, tokens: {}, silent: [] }
    : { product: product, at: `${product.id}/${OWN_FILE}`, address: addressOf(product.id, OWN_FILE), text: () => read(join(builtOf(product.id), OWN_FILE)), built: join(builtOf(product.id), OWN_FILE), tokens: readProductSoundDurations(product.id), silent: Object.entries(readProductConfig(product.id, 'sounds.json').sounds)
      .filter(([, notes]) => notes.length === 0).map(([id]) => id) }));
}

// every name shown is a sound of its script, every sound of a script is named once
function checkSoundNames(resources = listProductSoundScripts()) {
  for (const resource of resources) {
    const sourceText = resource.text(), product = resource.product;
    const named = product.sounds.map((sound) => sound.id);
    const held = readSoundNames(sourceText);
    if (product.method && !new RegExp(`\\bsound\\.${product.method} = `).test(sourceText)) warn(`${product.id}: its script does not offer ${product.api}.${product.method}()`);
    for (const id of held) if (!named.includes(id)) warn(`${product.id}: "${id}" is a sound of its script that content/sounds.json does not name`);
    for (const id of named) if (!held.includes(id)) warn(`${product.id}: content/sounds.json names "${id}", which its script does not hold`);
    for (const id of new Set(named)) if (named.filter((n) => n === id).length > 1) warn(`${product.id}: "${id}" is named twice`);
  }
}

// the key the family's sound keeps the bar's switch under
const readSoundSwitchKey = () => {
  const sources = openSourceFiles();
  if (!sources.exists(SOUND_FILE)) { warn(`no ${relative(ROOT, SOUND_FILE)}: build its product first`); return ''; }
  const registry = JSON.parse(sources.read(join(FAMILY_SRC, 'storage-keys.json'), 'utf8'));
  const manager = registry.managers.find(record => record.file === relative(ROOT, SOUND_FILE));
  return registry.keys.find(record => record.manager === manager?.manager)?.key ?? '';
};

function preparePressFacts() {
  const [soft] = pressSoundSettings.sounds.press;
  const [tick] = balloonSoundSettings.sounds.choose;
  return { pitch: tick.pitch, length: parseFloat(pressSoundSettings.lengths[soft.length]), band: soft.band,
    levels: Object.fromEntries(Object.entries(FIGURES.levels).map(([key, value]) => [key, formatSignedFigure(value)])),
    key: readSoundSwitchKey() };
}

function prepareSoundMeasurementPayload(resources) {
  return { products: resources.map(resource => ({ id: resource.product.id, api: resource.product.api, script: resource.address,
    tokens: resource.tokens, silent: resource.silent, method: resource.product.method || '' })),
    measure: soundMeasurement, words: { level: readRawWord('sounds.level'), unavailable: readRawWord('sounds.unavailable'),
      negative: readRawWord('number.negative'), silent: readRawWord('sounds.silent') } };
}

export { listProductSoundScripts, checkSoundNames, readSoundSwitchKey, preparePressFacts, prepareSoundMeasurementPayload };
