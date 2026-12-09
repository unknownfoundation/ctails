// A proofing frame has fixed markup and no script that can introduce another class.
import { parse, walk } from '../../../../scripts/check/html.mjs';
import { readOrderedRules } from '../../../../scripts/lib/stylesheet-rules.mjs';

import { matchButtonFrame } from './button-frame-selector.mjs';

const NAMED_ANIMATION = /^@keyframes\s+([-\w]+)\s*$/i;

const LAYER_BLOCK = /^@layer\s+([\w.-]+)\s*$/i;
const LAYER_ORDER = /^@layer\s+([\w.,\s-]+);$/i;
const layerPath = (parent, name) => parent ? parent + '.' + name : name;

export function buttonFrames(page) {
  const frames = new Map();
  for (const node of walk(parse(page))) {
    if (node.name !== 'iframe' || !node.attributes.srcdoc) continue;
    const product = node.parent?.attributes['data-button-family'];
    if (!product) continue;
    const markup = node.attributes.srcdoc;
    if (frames.has(product) && frames.get(product) !== markup) throw new Error('Different button frames for ' + product);
    frames.set(product, markup);
  }
  return frames;
}

function animationInputs(rules) {
  return rules.flatMap(({ body, header }) => {
    if (Array.isArray(body)) return animationInputs(body);
    return header && !NAMED_ANIMATION.test(header.trim()) ? [body] : [];
  });
}

function rulesForFrame(rules, matches, words) {
  const kept = [];
  for (const { statement, header, body } of rules) {
    if (statement) kept.push(statement);
    else if (Array.isArray(body)) {
      const scopeRoot = /^@scope\s+\((.*)\)\s*$/s.exec(header.trim())?.[1];
      if (scopeRoot && !matches(scopeRoot)) continue;
      const children = rulesForFrame(body, matches, words);
      if (children || header.trimStart().startsWith('@layer')) kept.push(header + '{' + children + '}');
    } else {
      const animation = NAMED_ANIMATION.exec(header.trim())?.[1];
      if (animation && words && !words.has(animation)) continue;
      if (header.trimStart().startsWith('@') || matches(header)) kept.push(header + '{' + body + '}');
    }
  }
  return kept.join('\n');
}

// The first appearance of a named layer sets its cascade order, even in a block with no specimen rule.
function collectUsedLayers(records, names, parent = '') {
  let hasStyle = false;
  for (const { statement, header, body } of records) {
    if (statement) {
      if (!LAYER_ORDER.test(statement)) hasStyle = true;
      continue;
    }
    if (!Array.isArray(body)) { hasStyle = true; continue; }
    const name = LAYER_BLOCK.exec(header)?.[1];
    const path = name ? layerPath(parent, name) : parent;
    if (collectUsedLayers(body, names, path)) {
      if (name) {
        const parts = path.split('.');
        while (parts.length) { names.add(parts.join('.')); parts.pop(); }
      }
      hasStyle = true;
    }
  }
  return hasStyle;
}

function serializeFrameLayers(records, used, registered = new Set(), parent = '') {
  const kept = [];
  for (const { statement, header, body } of records) {
    if (statement) {
      const order = LAYER_ORDER.exec(statement);
      if (!order) { kept.push(statement); continue; }
      const names = order[1].split(',').map(name => name.trim()).filter(name => used.has(layerPath(parent, name)));
      if (names.length) kept.push('@layer ' + names.join(', ') + ';');
      for (const name of names) registered.add(layerPath(parent, name));
    } else if (Array.isArray(body)) {
      const name = LAYER_BLOCK.exec(header)?.[1];
      const path = name ? layerPath(parent, name) : parent;
      const establishesOrder = name && used.has(path) && !registered.has(path);
      if (name) registered.add(path);
      // A conditional registration may never take effect outside its own block.
      const content = serializeFrameLayers(body, used, name ? registered : new Set(registered), path);
      if (content || establishesOrder) kept.push(header + '{' + content + '}');
    } else kept.push(header + '{' + body + '}');
  }
  return kept.join('\n');
}

export function selectButtonStyles(css, frame, companionStyles) {
  // A comment between two tokens still separates them. Strings and escapes retain their bytes.
  const source = css.replace(/"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\\[\s\S]|\/\*[\s\S]*?\*\//g,
    (token, offset) => token.startsWith('/*') ? (/\s/.test(css[offset - 1] ?? ' ') || /\s/.test(css[offset + token.length] ?? ' ') ? '' : '/**/') : token);
  const { records } = readOrderedRules(source);
  const matches = matchButtonFrame(frame);
  const selected = rulesForFrame(records, matches, null);
  const values = [frame, companionStyles, ...animationInputs(readOrderedRules(selected).records)].join('\n');
  // An escaped animation name may have another spelling in a declaration.
  const words = values.includes('\\') ? null : new Set(values.match(/[-\w]+/g));
  const filtered = readOrderedRules(rulesForFrame(records, matches, words)).records;
  const used = new Set();
  collectUsedLayers(filtered, used);
  collectUsedLayers(readOrderedRules(companionStyles).records, used);
  return serializeFrameLayers(filtered, used) + '\n';
}
