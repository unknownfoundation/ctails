// First-load bytes under the weight check's rules. HTML kinds and sections each partition the page.
// Markup details (for example a data attribute within a card) overlap.
// A stylesheet's source sections include their comment and indentation bytes. Files are counted once.
//   node scripts/inventory/weight-by-kind.mjs <built.html> [--dist=<site dist folder>]
import { basename, dirname, extname, relative, resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { firstLoad } from '../lib/first-load.mjs';

const MARKUP = {
  'cards (approximate)': /<div class="card"[^]*?<\/div><\/div><\/li>/g,
  'data-field': /\sdata-field=(?:"[^"]*"|'[^']*')/g,
  'data-label': /\sdata-label=(?:"[^"]*"|'[^']*')/g,
  'data-label-fill': /\sdata-label-fill=(?:"[^"]*"|'[^']*')/g,
  'data-supplement': /\sdata-supplement=(?:"[^"]*"|'[^']*')/g,
  'data-closed': /\sdata-closed-(?:set|value)=(?:"[^"]*"|'[^']*')/g,
  'svg': /<svg\b[^]*?<\/svg>/gi,
  'script': /<script\b[^]*?<\/script>/gi,
  'style': /<style\b[^]*?<\/style>/gi,
  'img': /<img\b[^>]*>/gi,
  'whitespace runs': /\s{2,}/g,
  'next list': /<ol class="next-list"[^]*?<\/ol>/g,
  'row heads': /<div class="row-head"[^]*?<\/button><\/div>/g,
  'card links': /<a class="card-out"[^]*?<\/a>/g,
  'visually hidden spans': /<span[^>]*class="visually-hidden"[^>]*>[^<]*<\/span>/g,
};
const LANDMARK = /^<(?:body|header|main|footer|section|nav|dialog|script|h2|aside)\b|^<(?:div|ol|svg) class="(?:card|hero|sky|tiles|next-list|sprite)"/i;
const HTML_TOKEN = /<!--[\s\S]*?-->|<![^>]*>|<\/?([a-z][\w:-]*)\b(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi;
const RAW_BODY = new Set(['script', 'style', 'textarea', 'title']);
const CSS_SECTION = /\/\* ---------- ((?:packages\/family|src\/apps)\/\S+)/g;
const COMMENT = /\/\*[^]*?\*\//g;
const INDENT = /^[ \t]+/gm;
const PICTURE = /\.(?:avif|gif|ico|jpe?g|png|svg|webp)$/i;
const bytes = text => Buffer.byteLength(text);

function measure(text, pattern) {
  let size = 0, count = 0;
  for (const [match] of text.matchAll(pattern)) { size += bytes(match); count++; }
  return {size, count};
}

function* sections(text, markers, label) {
  let from = 0, name = '(head)';
  for (const match of text.matchAll(markers)) {
    if (match.index > from) yield [name, text.slice(from, match.index)];
    from = match.index;
    name = label(match);
  }
  if (from < text.length) yield [name, text.slice(from)];
}

function readHtml(file) {
  const text = readFileSync(file, 'utf8');
  const kinds = new Map();
  const count = (kind, raw) => kinds.set(kind, (kinds.get(kind) ?? 0) + bytes(raw));
  const tokens = new RegExp(HTML_TOKEN);
  let at = 0, from = 0, section = '(head)', token;
  while ((token = tokens.exec(text))) {
    const [raw, tag] = token;
    count('text', text.slice(at, token.index));
    count(tag ? '<' + tag.toLowerCase() + '>' : raw.startsWith('<!--') ? 'comment' : 'declaration', raw);
    if (LANDMARK.test(raw)) {
      if (from < token.index) console.log(`html section\t${bytes(text.slice(from, token.index))}\t${section}`);
      section = raw;
      from = token.index;
    }
    at = tokens.lastIndex;
    if (tag && RAW_BODY.has(tag.toLowerCase()) && !raw.startsWith('</')) {
      const close = new RegExp('</' + tag + '\\s*>', 'ig');
      close.lastIndex = at;
      const end = close.exec(text)?.index ?? text.length;
      count(tag.toLowerCase() + ' body', text.slice(at, end));
      tokens.lastIndex = end;
      at = end;
    }
  }
  count('text', text.slice(at));
  console.log(`html section\t${bytes(text.slice(from))}\t${section}`);
  for (const [kind, size] of kinds) console.log(`html kind\t${size}\t${kind}`);
  for (const [name, pattern] of Object.entries(MARKUP)) {
    const {count, size} = measure(text, pattern);
    if (count) console.log(`markup\t${size}\t${count}\t${name}`);
  }
}

function readSheet(file) {
  const text = readFileSync(file, 'utf8');
  for (const [name, section] of sections(text, CSS_SECTION, match => match[1])) {
    console.log(`css section\t${bytes(section)}\t${measure(section, COMMENT).size} comment bytes\t${measure(section, INDENT).size} indentation bytes\t${name}`);
  }
}

function distOf(file) {
  for (let dir = dirname(file); dir !== dirname(dir); dir = dirname(dir)) if (basename(dir) === 'dist') return dir;
  throw new Error('give --dist=<folder> for a build folder with another name');
}

function inventory(args) {
  const [path, option] = args;
  if (!path || extname(path) !== '.html' || args.length > 2 || (option !== undefined && !/^--dist=.+/.test(option))) {
    throw new Error('expected <built.html> [--dist=<folder>]');
  }
  const page = resolve(path);
  const dist = option ? resolve(option.slice('--dist='.length)) : distOf(page);
  const {sizes, missing, bytes:total} = firstLoad(page, {dist, includeLazyImages: false});
  if (missing.length) throw new Error('missing local resource: ' + missing.join(', '));
  for (const [file, size] of sizes) {
    const kind = extname(file);
    const group = kind === '.html' ? 'html' : kind === '.css' ? 'stylesheet' :
      /\.m?js$/i.test(file) ? 'script' : PICTURE.test(file) ? 'picture' : 'other';
    console.log(`${group}\t${size}\t${relative(dist, file)}`);
    if (kind === '.html') readHtml(file);
    if (kind === '.css') readSheet(file);
  }
  console.log(`weight-by-kind: 1 page, ${sizes.size} files including the page, ${total} first-load bytes`);
}

try { inventory(process.argv.slice(2)); }
catch (error) { console.error('weight-by-kind: ' + error.message); process.exitCode = 2; }
