// A declared lower bound makes the generator independent of a browser. The document also measures the rendered target.
import { pixels, resolveToken, valuesAt } from './tokens.mjs';

const buttonFace = '.btn > span, .pr > .pr-face';
const declarations = {
  '.fam-sound': ['.fam-btn', 'block-size'],
  '.source-link': ['.source-link', 'min-block-size'],
  '.section-source': ['.section-source', 'min-block-size'],
  '.web-search-mark': ['.web-search-mark', 'min-block-size'],
  '.find input': ['.find .field input', 'min-block-size'],
  '#q': ['.find input', 'min-height'],
  '.chip': ['.chip > span', 'min-block-size'],
  '.side-row .go': ['.go-aa, .go', 'min-block-size'],
};

function declaredLength(css, selector, property) {
  const declaration = new RegExp(`(?:^|;)\\s*${property}:\\s*([^;]+)`);
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g);
  for (const [, head, body] of rules) {
    if (head.trim() !== selector) continue;
    const found = declaration.exec(body)?.[1]?.trim();
    if (found) return found;
  }
  throw new Error(`No declared ${property} for ${selector}`);
}

function controlMinimum(context, product, control, css) {
  const values = valuesAt(context, product);
  const readLength = expression => pixels(expression
    .replace(/var\((--[\w-]+),\s*(var\(--[\w-]+\))\)/g, (_, name, fallback) => values.get(name) ?? fallback)
    .replace(/var\((--[\w-]+)\)/g, (_, name) => resolveToken(values, name)));
  const expression = control.value ?? `var(${control.token})`;
  const value = readLength(expression);
  if (value < control.floor) throw new Error(`${control.token} gives ${value} px, below the ${control.floor} px floor`);
  const [selector, property] = control.selector === '.section-source' && control.token === '--icon-m'
    ? ['.section-source', 'block-size']
    : declarations[control.selector] ?? [buttonFace, 'min-block-size'];
  const renderedMinimum = readLength(declaredLength(css, selector, property));
  if (renderedMinimum < control.floor) {
    throw new Error(`${selector} declares ${renderedMinimum} px, below the ${control.floor} px floor for ${control.token}`);
  }
  return { ...control, value };
}

export { controlMinimum };
