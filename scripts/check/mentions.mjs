// Documents, source comments and literal diagnostics avoid dates, history, work markers and checkout names.
// Diagnostic calls contribute their literal JavaScript text. Values assembled or interpolated at runtime need caller tests.
// Data values and built distributions are outside the scan, but schema descriptions and authored fixtures are source.
//   node scripts/check/mentions.mjs [<site>] [--root=<folder>]
import { basename, join } from 'node:path';
import { existsSync } from 'node:fs';
import { ROOT, APPS, only, rel, read, walk, report } from './lib.mjs';

import { comments, diagnostics } from './mentions/comments.mjs';
import { BUG_REPORT, CALENDAR_DATE, OPEN_TASK, PROJECT_HISTORY } from './mentions/prose.mjs';

const MACHINE_PATH = /(?:^|[\s(`'":=])\/(?:Applications|Users|private|home|tmp|var|opt\/homebrew|usr\/local)\//;
const ABSOLUTE = /(?:^|[\s(`'":=<])(?:file:\/\/\/|\/(?!\/)(?:[\w.-]+\/|[\w.-]+\.[\w-]+\b)|[a-z]:[\\/][^\s]|\\\\[^\s\\]+[\\/]|~[\w.-]*[\\/]|\$(?:HOME|\{HOME\})[\\/]|%USERPROFILE%[\\/])/i;
const AI = /\b(AI|assistants?|agents?|LLMs?|Claude|Codex|Gemini|GPT|Copilot)\b/i;
// a code span that is one id joined by hyphens, an address's `#` or `?` before it allowed; or the address of a built
// page of a site (`cloudsoup/generative-ai/index.html`, with its `#` or `?`), a folder of ids joined by hyphens
const CODE_ID = /`(?:[#?]?[a-z0-9]+(?:-[a-z0-9]+)+|(?:cloud[a-z]+|system)(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*\/index\.html(?:[#?][a-z0-9=&-]+)?)`/g;
const STATE_QUERY = /`\?[a-z][a-z0-9-]*=[a-z0-9,-]+(?:&[a-z][a-z0-9-]*=[a-z0-9,-]+)*`/g;
const PROJECTS = new RegExp('\\b(?:' + [
  ['render', 'iq'].join(''), ['service', 'decoder'].join('-'), ['service', 'sunsets'].join('-'),
  ['cloud', 'family'].join(''), ['ctails', 'pipe' + 'line'].join('-'), ['aws', 'exams'].join('-'),
].join('|') + ')\\b|(?<![\\w-])' + ['pipe', 'line'].join('') + '(?![\\w-])', 'i');
// AWS's own names of Cloud Soup's areas and services (the converted area and card records), which a doc may write as they are:
// "Generative AI" is an area, "SageMaker AI" a service; the longest first, so a name is taken out whole
const SOUP_AREAS = join(ROOT, 'src/apps/cloudsoup/data/areas');
const AWS_NAMES = (existsSync(SOUP_AREAS) ? walk(SOUP_AREAS, (n) => n.endsWith('.json')) : [])
  .flatMap(file => {
    const area = JSON.parse(read(file));
    const cards = JSON.parse(read(join(SOUP_AREAS, '../cards', basename(file))));
    return [area.name.text, ...cards.flatMap(card => [card.name.text, card.shortName?.text])];
  })
  .filter((n) => typeof n === 'string' && (AI.test(n) || PROJECTS.test(n))).sort((a, b) => b.length - a.length);
// the label of the family's follow-up link is a word of the interface a doc must be able to quote; it is read from the
// family's locale file, so the allowed spelling is the one the pages show and nothing else
const SEARCH_WORDS = join(ROOT, 'src/family/locales/search.json');
const FOLLOW_UP_LABEL = existsSync(SEARCH_WORDS) ? JSON.parse(read(SEARCH_WORDS)).followUp?.label : undefined;
const INTERFACE_LABELS = typeof FOLLOW_UP_LABEL === 'string' && AI.test(FOLLOW_UP_LABEL) ? [FOLLOW_UP_LABEL] : [];
const findings = [];
let filesRead = 0;

function scanLine(file, line, text) {
  const words = [...AWS_NAMES, ...INTERFACE_LABELS].reduce((s, name) => s.split(name).join(''), text.replace(/User-Agent/g, ''));
  const prose = words.replace(CODE_ID, '').replace(STATE_QUERY, '');
  const location = `${rel(file)}:${line}`;
  for (const [pattern, reason, source] of [
    [ABSOLUTE, 'an absolute path or home path', text],
    [CALENDAR_DATE, 'a calendar date', text.replace(STATE_QUERY, '').replace(/https?:\/\/[^\s`<>]+/g, '')],
    [OPEN_TASK, 'an open task marker', words],
    [BUG_REPORT, 'a bug report', words],
    [PROJECT_HISTORY, 'time-relative wording', words],
    [AI, 'a mention of AI', prose],
    [PROJECTS, 'another project by name', words],
  ]) {
    if (pattern.test(source)) findings.push(`${location}: ${reason}: ${source.trim().slice(0, 90)}`);
  }
}

function scanDocument(file) {
  for (const [i, line] of read(file).split('\n').entries()) scanLine(file, i + 1, line);
}

function scanSource(file) {
  const source = read(file);
  const proseLines = new Map();
  let from = 0;
  let line = 1;
  const tokens = [...comments(file, source)];
  if (/\.m?js$/.test(file)) tokens.push(...diagnostics(source));
  for (const token of tokens.sort((a, b) => a.index - b.index)) {
    line += source.slice(from, token.index).split('\n').length - 1;
    from = token.index;
    for (const [offset, text] of token[0].split('\n').entries()) {
      const number = line + offset;
      proseLines.set(number, (proseLines.get(number) ?? '') + ' ' + text);
    }
  }
  for (const [i, text] of source.split('\n').entries()) {
    const raw = proseLines.get(i + 1) ?? '';
    if (MACHINE_PATH.test(text) && !ABSOLUTE.test(raw)) findings.push(`${rel(file)}:${i + 1}: an absolute path: ${text.trim().slice(0, 90)}`);
    if (raw) scanLine(file, i + 1, raw);
  }
}

const appRoots = APPS.map(app => join(ROOT, 'src/apps', app));
const roots = only ? [...appRoots, join(ROOT, 'docs', only)] : [ROOT];
for (const file of roots.flatMap(root => walk(root))) {
  const path = rel(file);
  if (path.endsWith('.md')) {
    scanDocument(file);
  } else if ((!/^src\/apps\/[^/]+\/data\//.test(path) || path.endsWith('.schema.json')) &&
    /\.(?:m?js|py|css|html|svg|json|ya?ml)$/.test(path)) {
    scanSource(file);
  } else continue;
  filesRead++;
}
report('mentions', findings, [[filesRead, 'docs and code files', 'no doc and no code file in scope']]);
