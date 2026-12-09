// A reader of the markup the build writes, for the checks of the built pages: the page as a tree of elements and text
// nodes, each with the line it starts on. It reads what a browser would put in the tree for generated markup (tags,
// quoted attributes, void and self-closing elements, comments, the raw text of a script or a style, the entities a
// page writes) and nothing more: an end tag left out is closed only where the next tag shows it (`li`, `p`, `dd`, `dt`,
// `tr`, `td`, `th`, `option`; a block tag closes an open `p`, as a browser does), so the text after any other open tag
// stays inside it. A numeric entity past the last code point stays as written. No dependency, no Node built-in.

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
// elements whose content is code: no markup inside, and the text is no text of the page
const CODE = new Set(['script', 'style']);
// elements whose content is text with no markup inside
const PLAIN_TEXT = new Set(['textarea', 'title']);
// an opening tag that ends the open element of the same family
const ENDS = { li: ['li'], dt: ['dt', 'dd'], dd: ['dt', 'dd'], tr: ['tr'], td: ['td', 'th'], th: ['td', 'th'], option: ['option'], p: ['p'] };
const NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…',
  middot: '·', times: '×', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', copy: '©',
  shy: '­', thinsp: ' ', ensp: ' ', emsp: ' ', minus: '−', rarr: '→', larr: '←',
};
// an opening tag of one of these closes an open paragraph, as a browser's parser does, up to the nearest boundary
const BLOCKS = new Set(['address', 'article', 'aside', 'blockquote', 'details', 'dialog', 'div', 'dl', 'fieldset', 'figcaption', 'figure', 'footer', 'form',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hgroup', 'hr', 'main', 'menu', 'nav', 'ol', 'p', 'pre', 'search', 'section', 'table', 'ul']);
// a paragraph outside one of these is not the one a block inside it closes
const PARAGRAPH_BOUNDARY = new Set(['button', 'td', 'th', 'caption', 'table', 'template', 'object', 'marquee']);
const ENTITY = /&(?:#(\d+)|#[xX]([0-9a-fA-F]+)|([a-zA-Z][a-zA-Z0-9]*));/g;
const HEX = 16;
const MAX_CODE_POINT = 0x10ffff;
const COMMENT_OPEN = '<!--';
const COMMENT_CLOSE = '-->';
const TAG_NAME = /^[a-zA-Z][^\s/>]*/;
const ATTRIBUTE_NAME = /^[^\s=/>]+/;
const UNQUOTED_VALUE = /^[^\s>]+/;

// the text an entity stands for; an entity this reader does not know stays as written, and the check says so
export function decode(text) {
  return text.replace(ENTITY, (whole, decimal, hex, named) => {
    const codePoint = decimal !== undefined ? Number(decimal) : parseInt(hex, HEX);
    if (decimal !== undefined || hex !== undefined) return codePoint <= MAX_CODE_POINT ? String.fromCodePoint(codePoint) : whole;
    return NAMED_ENTITIES[named] ?? whole;
  });
}

// the open paragraph a block element closes: the nearest at or above `from`, unless a boundary stands between
function paragraphAbove(from) {
  for (let node = from; node.parent; node = node.parent) {
    if (node.name === 'p') return node;
    if (PARAGRAPH_BOUNDARY.has(node.name)) return null;
  }
  return null;
}

const element = (name, attributes, parent, line) => ({ type: 'element', name, attributes, children: [], parent, line });

// Reads one page. Returns the root (an element named `#document`), whose descendants are `{ type: 'element', name,
// attributes (an object, names in lower case), children, parent, line }` and `{ type: 'text', text, parent, line }`.
export function parse(html, visitScript, visitAttributes) {
  const root = element('#document', {}, null, 1);
  let open = root;
  let at = 0;
  let line = 1;

  const advance = (to) => {
    for (let i = at; i < to; i++) if (html[i] === '\n') line++;
    at = to;
  };
  const addText = (raw, decoded, startLine) => {
    if (raw !== '') open.children.push({ type: 'text', text: decoded ? decode(raw) : raw, parent: open, line: startLine });
  };
  const closeNamed = (name) => {
    for (let node = open; node.parent; node = node.parent) {
      if (node.name === name) { open = node.parent; return; }
    }
  };

  // the end of a tag that starts at `from`, past quoted values that hold a `>`; the attributes read on the way
  const readTag = (from) => {
    let i = from;
    const attributes = {};
    const ranges = visitAttributes && [];
    const keys = visitAttributes && new Set();
    let complete = true;
    function finish(end, selfClosing) {
      if (complete && ranges?.length > 1) visitAttributes(ranges, from, end);
      return { attributes, selfClosing, end };
    }
    while (i < html.length) {
      while (/\s/.test(html[i] ?? '')) i++;
      if (html[i] === '>') return finish(i + 1, false);
      if (html[i] === '/' && html[i + 1] === '>') return finish(i + 2, true);
      if (html[i] === '/') { complete = false; i++; continue; }
      const name = ATTRIBUTE_NAME.exec(html.slice(i))?.[0];
      if (!name) { complete = false; i++; continue; }
      const start = i;
      i += name.length;
      let end = i;
      while (/\s/.test(html[i] ?? '')) i++;
      let value = '';
      if (html[i] === '=') {
        i++;
        while (/\s/.test(html[i] ?? '')) i++;
        let valueStart;
        if (html[i] === '"' || html[i] === "'") {
          valueStart = i + 1;
          const close = html.indexOf(html[i], i + 1);
          const stop = close < 0 ? html.length : close;
          value = html.slice(i + 1, stop);
          i = stop + 1;
        } else {
          valueStart = i;
          value = UNQUOTED_VALUE.exec(html.slice(i))?.[0] ?? '';
          i += value.length;
        }
        end = i;
        if (visitScript && /^on/i.test(name)) visitScript(valueStart, valueStart + value.length, decode(value));
      }
      const key = name.toLowerCase();
      if (keys?.has(key)) complete = false;
      keys?.add(key);
      ranges?.push({ key, start, end });
      attributes[key] = decode(value);
    }
    return { attributes, selfClosing: false, end: html.length };
  };

  while (at < html.length) {
    const next = html.indexOf('<', at);
    const textEnd = next < 0 ? html.length : next;
    if (textEnd > at) {
      const startLine = line;
      const raw = html.slice(at, textEnd);
      advance(textEnd);
      addText(raw, true, startLine);
      continue;
    }
    if (visitAttributes && html.startsWith('<![CDATA[', at)) {
      const close = html.indexOf(']]>', at + '<![CDATA['.length);
      advance(close < 0 ? html.length : close + ']]>'.length);
      continue;
    }
    if (html.startsWith(COMMENT_OPEN, at)) {
      const close = html.indexOf(COMMENT_CLOSE, at + COMMENT_OPEN.length);
      advance(close < 0 ? html.length : close + COMMENT_CLOSE.length);
      continue;
    }
    const second = html[at + 1] ?? '';
    if (second === '!' || second === '?') {
      const close = html.indexOf('>', at);
      advance(close < 0 ? html.length : close + 1);
      continue;
    }
    if (second === '/') {
      const name = TAG_NAME.exec(html.slice(at + 2))?.[0];
      const close = html.indexOf('>', at);
      advance(close < 0 ? html.length : close + 1);
      if (name) closeNamed(name.toLowerCase());
      continue;
    }
    const name = TAG_NAME.exec(html.slice(at + 1))?.[0];
    if (!name) {
      const startLine = line;
      advance(at + 1);
      addText('<', false, startLine);
      continue;
    }
    const lower = name.toLowerCase();
    const startLine = line;
    const { attributes, selfClosing, end } = readTag(at + 1 + name.length);
    advance(end);
    if (ENDS[lower] && ENDS[lower].includes(open.name)) open = open.parent;
    if (BLOCKS.has(lower)) {
      const paragraph = paragraphAbove(open);
      if (paragraph) open = paragraph.parent;
    }
    const node = element(lower, attributes, open, startLine);
    open.children.push(node);
    // HTML ignores the self-closing slash on raw-text elements. Foreign elements can close themselves.
    const extraRawText = visitAttributes && /^(?:iframe|noscript|noembed|noframes|plaintext|xmp)$/.test(lower);
    const rawText = CODE.has(lower) || PLAIN_TEXT.has(lower) || extraRawText;
    if (VOID.has(lower) || (selfClosing && (!visitAttributes || !rawText ||
        [...lineage(open)].some(parent => parent.name === 'svg' || parent.name === 'math')))) continue;
    if (visitAttributes && lower === 'plaintext') { advance(html.length); continue; }
    if (rawText) {
      const close = html.slice(at).search(new RegExp(`</${lower}\\s*>`, 'i'));
      const stop = close < 0 ? html.length : at + close;
      const bodyLine = line;
      const body = html.slice(at, stop);
      if (lower === 'script' && !Object.hasOwn(attributes, 'src')) visitScript?.(at, stop, body);
      advance(stop);
      if (body !== '') node.children.push({ type: 'text', text: CODE.has(lower) ? body : decode(body), parent: node, line: bodyLine });
      const closeTag = /^<\/[^>]*>/.exec(html.slice(at))?.[0];
      if (closeTag) advance(at + closeTag.length);
      continue;
    }
    open = node;
  }
  return root;
}

// every node of a tree, in document order
export function* walk(node) {
  yield node;
  for (const child of node.children ?? []) yield* walk(child);
}

// the element and its ancestors, nearest first
export function* lineage(node) {
  for (let current = node; current; current = current.parent) yield current;
}

// a text as a reader sees it in a line: runs of white space are one space, the ends trimmed; the no-break space and
// the invisible word joiner are kept, since they are the data's own characters
export const collapse = (text) => text.replace(/[ \t\r\n\f]+/g, ' ').trim();

// the text of an element and everything inside it, in document order, for a check that compares a whole element
export function textOf(node) {
  let out = '';
  for (const member of walk(node)) if (member.type === 'text' && !CODE.has(member.parent?.name)) out += member.text;
  return out;
}

export const isCode = (textNode) => CODE.has(textNode.parent?.name);
