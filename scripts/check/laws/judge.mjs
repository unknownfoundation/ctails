// The judgement of the laws check, for one site's built files: no price in a site's words, every choice a page shows is a
// choice of the data, and nothing loads from another host. Pure: the data a choice names comes as `context.resolve(ref)`.
//
//   Price: the text of a block (the text nodes of one block element, inline elements joined, so `<span>$</span>5` is `$5`) that
//   is a word of the site or lies in no mark (a `data-field` text comes from a local record), and
//   an `aria-label`, `title`, `alt`, `placeholder` or `aria-description`, holds a currency symbol beside a figure, a figure
//   beside a currency code, a figure beside "dollars", "euros" or "cents". A `hidden` subtree is read like any other.
//   Choice: an element `data-choice-from="<product>/<file>#<path>"` names, a choice in the local question or card record
//   (`choices[...]`, `wrong_choices[...]` or `answer`); inside an element `data-choices-from="<reference of the question or
//   the card>"` it names a choice of that one, every `button`, `li` and `label` of such an element is a choice and carries the
//   mark itself or inside an element that does, and such an element shows at least one.
//   Host: a built page, stylesheet, script or drawing loads nothing whose address is another host's (a scheme, `//`, or what
//   a browser reads as one: a backslash for a slash, tabs and line breaks inside, white space before): `src`, `srcset`,
//   `imagesrcset`, `poster`, `data`, `action`, `formaction`, `ping`, a `base` href, a `link` that is no declaration (an
//   alternate style sheet is one), an `href` of a drawing's `use`, `image` or `script`, a `url()` or `@import`, a refresh, an
//   import map, and a script's `fetch`, `import()`, a static `import` or `export` from, `new WebSocket`, `new Worker`, `.src =`
//   or request of an absolute address, in a script file, an inline script and an event attribute. A link a reader follows
//   (`<a href>`) loads nothing.
import { parse, walk, lineage, collapse, isCode } from '../html.mjs';
import { parseRef } from '../refs.mjs';
import { judgeSoupReference } from './soup-reference.mjs';
import { judgeTargets } from './targets.mjs';

const MARKS = ['data-label', 'data-field', 'data-supplement'];
const NOT_SHOWN = new Set(['head', 'template', 'noscript', 'defs', 'symbol']);
// elements that stay inside the line of their parent; any other starts a block of its own
const INLINE = new Set(['a', 'abbr', 'b', 'bdi', 'bdo', 'cite', 'code', 'data', 'dfn', 'em', 'i', 'kbd', 'label', 'mark', 'q', 's', 'samp', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'tspan', 'u', 'var']);
const TEXT_ATTRIBUTES = ['aria-label', 'title', 'alt', 'placeholder', 'aria-description'];
const CHOICE_ELEMENTS = new Set(['button', 'li', 'label']);
const CURRENCY_SYMBOL = '[$\u20ac\u00a3\u00a5\u20b9\u20bd\u00a2]';
const CURRENCY_CODE = '(?:USD|EUR|GBP|CHF|JPY|INR)';
const FIGURE = '\\d[\\d.,]*';
const PRICE = new RegExp([
  `${CURRENCY_SYMBOL}\\s?(?:\\d|[.,]\\d)`, `${FIGURE}\\s?${CURRENCY_SYMBOL}`, `\\b${CURRENCY_CODE}\\s?${FIGURE}`, `${FIGURE}\\s?${CURRENCY_CODE}\\b`,
  `${FIGURE}\\s?(?:U\\.?S\\.?\\s+)?(?:dollars?|euros?|cents?)\\b`,
].join('|'), 'i');
const CHOICE_PATH = /(?:^|\.)(?:choices|wrong_choices)\[[^\]]+\]$|(?:^|\.)answer$/;
// an address of another host: a scheme that reaches one, or no scheme and `//`
const FOREIGN = '(?:(?:https?|wss?|ftp):)?//';
const FOREIGN_ADDRESS = new RegExp(`^(?:${FOREIGN}|(?:https?|wss?|ftp):)`, 'i');
const IGNORED_IN_ADDRESS = /[\t\n\r]/g;
const BEFORE_ADDRESS = /^[\u0000-\u0020]+/;
const BACKSLASH = /\\/g;
const CSS_ADDRESSES = [/url\(\s*['"]?\s*([^'")\s]+)/gi, /@import\s+(?:url\(\s*)?['"]?\s*([^'")\s;]+)/gi];
// the call that loads, and the address up to its quote, so a finding names the host
const SCRIPT_ADDRESS = new RegExp(`(?:${[
  `\\b(?:fetch|importScripts|sendBeacon)\\s*\\(\\s*['"\`]\\s*${FOREIGN}`,
  `\\bnew\\s+(?:WebSocket|EventSource|Request|Worker|SharedWorker|Audio|Image)\\s*\\(\\s*['"\`]\\s*${FOREIGN}`,
  `\\bimport\\s*\\(\\s*['"\`]\\s*${FOREIGN}`,
  `\\b(?:import|export)\\b[^;'"\`]*?\\bfrom\\s*['"\`]\\s*${FOREIGN}`,
  `\\bimport\\s*['"\`]\\s*${FOREIGN}`,
  `\\.open\\s*\\(\\s*['"\`]\\w+['"\`]\\s*,\\s*['"\`]\\s*${FOREIGN}`,
  `\\.src\\s*=\\s*['"\`]\\s*${FOREIGN}`,
  `setAttribute\\s*\\(\\s*['"\`]src['"\`]\\s*,\\s*['"\`]\\s*${FOREIGN}`,
  `url\\(\\s*['"]?\\s*${FOREIGN}`,
].join('|')})[^'"\`\\s)]*`, 'gi');
const IMPORT_MAP_ADDRESS = new RegExp(`['"]\\s*${FOREIGN}[^'"\\s]*`, 'gi');
// a `link` whose every relation declares something about the page and fetches nothing
const LINK_DECLARES = new Set(['canonical', 'alternate', 'license', 'author', 'help', 'me', 'next', 'prev', 'search']);
const SCRIPT_TYPES = new Set(['', 'module', 'text/javascript', 'application/javascript', 'text/ecmascript', 'application/ecmascript']);
const IMPORT_MAP = 'importmap';
const LOADING_ATTRIBUTES = ['src', 'poster', 'data', 'action', 'formaction'];
const DRAWING_LOADERS = new Set(['use', 'image', 'feimage', 'script']);
const REFRESH = /url\s*=\s*(\S+)/i;
const EVENT_ATTRIBUTE = /^on[a-z]+$/;
const WHITE_SPACE = /\s+/;
const QUOTED_TEXT_LENGTH = 40;

const shown = (text) => (text.length > QUOTED_TEXT_LENGTH ? `${text.slice(0, QUOTED_TEXT_LENGTH)}...` : text);
const lineOf = (text, index) => text.slice(0, index).split('\n').length;
const isForeign = (address) => FOREIGN_ADDRESS.test(address.replace(IGNORED_IN_ADDRESS, '').replace(BEFORE_ADDRESS, '').replace(BACKSLASH, '/'));

// the addresses a stylesheet's text names, with the index each is at
const cssAddresses = (text) => CSS_ADDRESSES.flatMap((pattern) => [...text.matchAll(pattern)].map((match) => ({ address: match[1], index: match.index })));
const sourceSet = (value) => value.split(',').map((candidate) => candidate.trim().split(WHITE_SPACE)[0]);

// the addresses an element loads, each with the attribute that holds it
function loadsOf(node) {
  const out = [];
  const { attributes } = node;
  for (const name of LOADING_ATTRIBUTES) if (name in attributes) out.push([name, attributes[name]]);
  for (const name of ['srcset', 'imagesrcset']) if (name in attributes) for (const address of sourceSet(attributes[name])) out.push([name, address]);
  if ('ping' in attributes) for (const address of attributes.ping.split(WHITE_SPACE)) out.push(['ping', address]);
  if (node.name === 'base' && 'href' in attributes) out.push(['href', attributes.href]);
  if (node.name === 'link' && 'href' in attributes) {
    const relations = (attributes.rel ?? '').toLowerCase().split(WHITE_SPACE).filter(Boolean);
    if (relations.length === 0 || !relations.every((relation) => LINK_DECLARES.has(relation))) out.push(['href', attributes.href]);
  }
  if (DRAWING_LOADERS.has(node.name)) for (const name of ['href', 'xlink:href']) if (name in attributes) out.push([name, attributes[name]]);
  if (node.name === 'meta' && /^refresh$/i.test(attributes['http-equiv'] ?? '')) out.push(['content', REFRESH.exec(attributes.content ?? '')?.[1] ?? '']);
  if ('style' in attributes) for (const { address } of cssAddresses(attributes.style)) out.push(['style', address]);
  return out;
}

function judgeScriptText(path, text, firstLine, findings) {
  for (const match of text.matchAll(SCRIPT_ADDRESS)) findings.push(`${path}:${firstLine + lineOf(text, match.index) - 1}: loads ${shown(match[0].replace(/\s+/g, ' '))} from another host`);
}

function judgeMarkup(file, tree, findings) {
  for (const node of walk(tree)) {
    if (node.type === 'text' && node.parent?.name === 'style') {
      for (const { address, index } of cssAddresses(node.text)) if (isForeign(address)) findings.push(`${file.path}:${node.line + lineOf(node.text, index) - 1}: a style loads ${shown(address)} from another host`);
    }
    if (node.type === 'text' && node.parent?.name === 'script') {
      const type = (node.parent.attributes.type ?? '').toLowerCase();
      if (type === IMPORT_MAP) for (const match of node.text.matchAll(IMPORT_MAP_ADDRESS)) findings.push(`${file.path}:${node.line + lineOf(node.text, match.index) - 1}: an import map loads ${shown(match[0])} from another host`);
      else if (SCRIPT_TYPES.has(type)) judgeScriptText(file.path, node.text, node.line, findings);
    }
    if (node.type !== 'element') continue;
    for (const [attribute, address] of loadsOf(node)) if (isForeign(address)) findings.push(`${file.path}:${node.line}: <${node.name}> ${attribute} loads ${shown(address.trim())} from another host`);
    for (const [attribute, value] of Object.entries(node.attributes)) if (EVENT_ATTRIBUTE.test(attribute)) judgeScriptText(file.path, value, node.line, findings);
  }
}

function judgeStylesheet(file, findings) {
  for (const { address, index } of cssAddresses(file.text)) if (isForeign(address)) findings.push(`${file.path}:${lineOf(file.text, index)}: loads ${shown(address)} from another host`);
}

// a node (a text node by its place, an element by itself) a reader may see: in no head, template, fallback or sprite definition
const isShown = (node) => ![...lineage(node.type === 'text' ? node.parent : node)].some((ancestor) => NOT_SHOWN.has(ancestor.name));

// the block element a text node belongs to: the nearest ancestor that is no inline element
function blockOf(node) {
  for (const ancestor of lineage(node.parent)) if (!INLINE.has(ancestor.name)) return ancestor;
  return null;
}

function judgeChoice(page, node, context, findings) {
  const ref = node.attributes['data-choice-from'];
  const where = `${page.path}:${node.line}: <${node.name}> data-choice-from="${ref}"`;
  const parsed = parseRef(ref);
  if (parsed.error) { findings.push(`${where} ${parsed.error}`); return; }
  if (!CHOICE_PATH.test(parsed.path)) { findings.push(`${where} names no choice: its path does not end in choices[...], wrong_choices[...] or answer`); return; }
  const found = context.resolve(ref);
  if (!found.found) { findings.push(`${where} names no choice of the data: ${found.why}`); return; }
  const holder = [...lineage(node.parent)].find((ancestor) => 'data-choices-from' in ancestor.attributes);
  if (!holder) return;
  const question = parseRef(holder.attributes['data-choices-from']);
  const under = !question.error && question.file === parsed.file && (parsed.path.startsWith(`${question.path}.`) || parsed.path.startsWith(`${question.path}[`));
  if (!under) findings.push(`${where} lies in data-choices-from="${holder.attributes['data-choices-from']}" and is no choice of that question or card`);
}

// what a question or a card shows as a choice must each carry the mark, itself or in an element above it inside the container
function judgeChoices(page, container, findings) {
  const reference = container.attributes['data-choices-from'];
  const members = [...walk(container)].filter((member) => member.type === 'element');
  if (!members.some((member) => 'data-choice-from' in member.attributes)) findings.push(`${page.path}:${container.line}: <${container.name}> data-choices-from="${reference}" shows no element marked data-choice-from`);
  for (const member of members) {
    if (!CHOICE_ELEMENTS.has(member.name)) continue;
    const marked = [...lineage(member)].some((ancestor) => 'data-choice-from' in ancestor.attributes);
    if (!marked) findings.push(`${page.path}:${member.line}: <${member.name}> inside data-choices-from="${reference}" carries no data-choice-from: a choice with no source`);
  }
}

function judgePrice(page, findings) {
  const blocks = new Map();
  for (const node of walk(page.tree)) {
    if (node.type === 'element') {
      if (!isShown(node)) continue;
      for (const attribute of TEXT_ATTRIBUTES) {
        if (attribute in node.attributes && PRICE.test(node.attributes[attribute])) findings.push(`${page.path}:${node.line}: <${node.name}> ${attribute}="${shown(node.attributes[attribute])}" holds a price`);
      }
      continue;
    }
    if (isCode(node) || node.parent.name === 'style' || !isShown(node)) continue;
    const owner = [...lineage(node.parent)].find((ancestor) => MARKS.some((mark) => mark in ancestor.attributes));
    if (owner && 'data-field' in owner.attributes) continue;
    const block = blockOf(node);
    const group = blocks.get(block) ?? { line: node.line, text: '' };
    group.text += node.text;
    blocks.set(block, group);
  }
  let scanned = 0;
  for (const { line, text } of blocks.values()) {
    const collapsed = collapse(text);
    if (collapsed === '') continue;
    scanned++;
    if (PRICE.test(collapsed)) findings.push(`${page.path}:${line}: the text "${shown(collapsed)}" holds a price`);
  }
  return scanned;
}

export function judge({ pages, assets = [], context }) {
  const findings = [];
  let scannedTexts = 0;
  let shownChoices = 0;
  for (const page of pages) {
    judgeMarkup(page, page.tree, findings);
    judgeSoupReference(page, findings);
    scannedTexts += judgePrice(page, findings);
    for (const node of walk(page.tree)) {
      if (node.type !== 'element') continue;
      if ('data-choices-from' in node.attributes) judgeChoices(page, node, findings);
      if (!('data-choice-from' in node.attributes)) continue;
      shownChoices++;
      judgeChoice(page, node, context, findings);
    }
  }
  for (const file of assets) {
    if (file.kind === 'css') judgeStylesheet(file, findings);
    else if (file.kind === 'js') judgeScriptText(file.path, file.text, 1, findings);
    else if (file.kind === 'svg') judgeMarkup(file, parse(file.text), findings);
  }
  const targets = judgeTargets(pages, assets, findings);
  return { findings, counts: { 'scanned files': pages.length + assets.length, 'scanned texts': scannedTexts, 'shown choices': shownChoices, 'targets': targets } };
}
