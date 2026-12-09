// The tokens the sheets quote by value: a step of the family's scale, a token of the family's components or of the
// sheet's own (system.tokens.json), read from its tokens file and written as the sheet's words write a figure
// (120 ms, 1.4 s, 13 characters, 32 px, −6°).
import { openSourceFiles } from '../../../../scripts/repository/source-files.mjs';
import { join } from 'node:path';
import { APP, FAMILY_SRC, SOURCE_ROOT, sourceOf } from './paths.mjs';
import { warn } from './problems.mjs';
import { PX_PER_REM, MS_PER_SECOND } from './unit-conversions.mjs';

const FAMILY_FILES = [join(FAMILY_SRC, 'tokens', 'scale.tokens.json'), join(FAMILY_SRC, 'tokens', 'components.tokens.json')];
const ROOT_BLOCK = ':root';
const REFERENCE = /^var\((--[\w-]+)\)$/;

const VALUES = new Map([...readRootTokens(FAMILY_FILES), ...readRootTokens([join(APP, 'system.tokens.json')], SOURCE_ROOT)]);
const PRODUCT_VALUES = new Map();

function readRootTokens(files, root) {
  const values = new Map();
  const sources = openSourceFiles(root);
  for (const file of files) for (const block of JSON.parse(sources.read(file, 'utf8')).items) {
    if (block.selector !== ROOT_BLOCK || block.media) continue;
    for (const { name, $value } of block.tokens) if (name) values.set(name, $value);
  }
  return values;
}

function readProductTokens(product) {
  if (!PRODUCT_VALUES.has(product)) {
    const source = join(sourceOf(product), product + '.tokens.json');
    PRODUCT_VALUES.set(product, readRootTokens([source]));
  }
  return PRODUCT_VALUES.get(product);
}

// a token's value, a reference to another token followed to its value
function resolveTokenValue(name, product) {
  const token = (product ? readProductTokens(product).get(name) : undefined) ?? VALUES.get(name);
  if (token === undefined) { warn('no token ' + name); return '0'; }
  const reference = REFERENCE.exec(token);
  return reference ? resolveTokenValue(reference[1], product) : token;
}
// a duration token in milliseconds (120), in seconds (1.4)
const readTokenMilliseconds = (name, product) => {
  const duration = resolveTokenValue(name, product);
  return parseFloat(duration) * (duration.endsWith('ms') ? 1 : MS_PER_SECOND);
};
const readTokenSeconds = (name, product) => readTokenMilliseconds(name, product) / MS_PER_SECOND;
// a length token in pixels; a width in characters (13 for 13ch); an angle as the sheet writes it (−6°)
const readTokenPixels = (name, product) => {
  const length = resolveTokenValue(name, product);
  return parseFloat(length) * (length.endsWith('rem') ? PX_PER_REM : 1);
};
const readTokenCount = (name, product) => parseFloat(resolveTokenValue(name, product));

export { readTokenMilliseconds, readTokenSeconds, readTokenPixels, readTokenCount };
