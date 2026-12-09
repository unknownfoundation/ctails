// The tokens the sheets quote by value: a step of the family's scale, a token of the family's components or of the
// sheet's own (system.tokens.json), read from its tokens file and written as the sheet's words write a figure
// (120 ms, 1.4 s, 13 characters, 32 px, −6°).
import { openSourceFiles } from '../../../../scripts/repository/source-files.mjs';
import { join } from 'node:path';
import { APP, FAMILY_SRC, SOURCE_ROOT, sourceOf } from './paths.mjs';
import { warn } from './problems.mjs';

const FAMILY_FILES = [join(FAMILY_SRC, 'tokens', 'scale.tokens.json'), join(FAMILY_SRC, 'tokens', 'components.tokens.json')];
const ROOT_BLOCK = ':root';
const MS_PER_SECOND = 1000;
const PX_PER_REM = 16;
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

function productTokens(product) {
  if (!PRODUCT_VALUES.has(product)) {
    const source = join(sourceOf(product), product + '.tokens.json');
    PRODUCT_VALUES.set(product, readRootTokens([source]));
  }
  return PRODUCT_VALUES.get(product);
}

// a token's value, a reference to another token followed to its value
function value(name, product) {
  const token = (product ? productTokens(product).get(name) : undefined) ?? VALUES.get(name);
  if (token === undefined) { warn('no token ' + name); return '0'; }
  const ref = REFERENCE.exec(token);
  return ref ? value(ref[1], product) : token;
}
// a duration token in milliseconds (120), in seconds (1.4)
const ms = (name, product) => {
  const duration = value(name, product);
  return parseFloat(duration) * (duration.endsWith('ms') ? 1 : MS_PER_SECOND);
};
const seconds = (name, product) => ms(name, product) / MS_PER_SECOND;
// a length token in pixels; a width in characters (13 for 13ch); an angle as the sheet writes it (−6°)
const px = (name, product) => {
  const length = value(name, product);
  return parseFloat(length) * (length.endsWith('rem') ? PX_PER_REM : 1);
};
const count = (name, product) => parseFloat(value(name, product));

export { ms, seconds, px, count };
