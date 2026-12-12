// Run the answer painters against shipped records and word payloads, without starting a browser.
import { openSourceFiles } from '../../repository/source-files.mjs';
import { realpathSync } from 'node:fs';
import { createContext, runInContext, runInNewContext } from 'node:vm';
import { parse as parseScript } from 'acorn';
import { gunzipSync } from 'node:zlib';
import { WEB_SEARCH_ENABLED } from '../../../src/shared/views/sources/web-search-config.mjs';
import { resolveSourcePageAddress } from '../../../src/shared/lib/source-addresses.mjs';
import { escapeHtml } from '../../../src/shared/lib/escape.mjs';
import { readPart } from '../../build/parts.mjs';
import { ROOT } from '../../build/places.mjs';
import { parse, textOf, walk } from '../html.mjs';
import { anchorsIn } from './judge.mjs';
import { emittedRendererGroups } from './emitted-renderers.mjs';

const TIMEOUT = 1000;
const LINES = /\n/g;
const OUTSIDE_ADDRESS = /^https?:\/\//i;
const SOURCE_COMMENTS = /^\/\/[^\n]*\n/gm;
// The answer evidence is drawn once the card's answer is revealed; the view reads only these fields of the table for it.
const REVEALED_TABLE = { question: { revealed: true, judged: false, picks: [], choices: [] }, phase: 'answered', answerLeftMs: 0 };
const legacyReferences = new Map();
function legacyReference(root) {
  if (legacyReferences.has(root)) return legacyReferences.get(root);
  const sources = openSourceFiles(root);
  const paths = ['lib/source-addresses', 'lib/source-policy', 'views/sources/source-links',
    'views/sources/web-search-config', 'views/sources/web-search', 'views/sources/web-search-link']
    .map(path => 'src/shared/' + path + '.mjs');
  if (!paths.every(path => sources.exists(path))) {
    legacyReferences.set(root, null);
    return null;
  }
  const [addresses, policy, sourceDeclarations, ...webSearch] = paths.map(path =>
    sources.readFile(path, 'utf8').replace(/^import [^\n]*\n/gm, '').replace(/^export /gm, '').trim());
  const withoutComments = declarations => declarations.replace(SOURCE_COMMENTS, '').trim();
  const sourceModels = [addresses, policy];
  const reference = {
    sourceModels, sourceDeclarations,
    sourceModelsCode: sourceModels.map(withoutComments),
    crossProductSource: withoutComments(sourceDeclarations),
    balloonSource: sourceDeclarations.replace(/^\/\/[^\n]*\n/, ''),
    webSearchDeclarations: webSearch.map(withoutComments),
    webSearchLink: withoutComments(webSearch.at(-1)),
  };
  legacyReferences.set(root, reference);
  return reference;
}

function readOutput(outputs, name) {
  const output = outputs.find(file => file.file.endsWith('/' + name));
  if (!output) throw new Error('missing built ' + name);
  return output;
}

function partContent(assets, name) {
  const file = readOutput(assets, 'parts/' + name + '.js');
  const { content, problem } = readPart({ name, text: file.text });
  if (problem) throw new Error(file.path + ': ' + problem);
  return content;
}

function readDeclaration(text, name, { arrow = false, required = true } = {}) {
  const head = arrow ? 'const ' + name + ' = ' : 'function ' + name + '\\(';
  const declaration = new RegExp('^([ \\t]*)' + head + '[\\s\\S]*?^\\1}' + (arrow ? ';' : ''), 'm').exec(text);
  if (!declaration && !required) return null;
  if (!declaration) throw new Error('missing browser producer declaration ' + name);
  return { text: declaration[0], line: 1 + [...text.slice(0, declaration.index).matchAll(LINES)].length };
}

function wordPayload(page, id) {
  const node = [...walk(page.tree)].find(node => node.attributes?.id === id);
  return JSON.parse(node?.children.map(child => child.text ?? '').join('') ?? '');
}

function crossProductSourceBundle(text, root) {
  const emitted = emittedRendererGroups(text, root);
  if (emitted.length) return emitted.map(group=>group.text).join('\n');
  if (!text.includes('const SOURCE_MARK =')) return '';
  const reference = legacyReference(root);
  if (!reference) throw new Error('missing family source renderer reference');
  const { sourceModelsCode, crossProductSource, webSearchDeclarations } = reference;
  const withoutComments = text.replace(SOURCE_COMMENTS, '');
  if (![...sourceModelsCode, crossProductSource].every(declarations => withoutComments.includes(declarations))) throw new Error('browser bundle differs from the family source renderer');
  if (!withoutComments.includes('function renderWebSearch(')) return [...sourceModelsCode, crossProductSource].join('\n');
  if (!webSearchDeclarations.every(declarations => withoutComments.includes(declarations))) throw new Error('browser bundle differs from the family web search generator');
  return [...webSearchDeclarations, ...sourceModelsCode, crossProductSource].join('\n');
}

export function withoutCrossProductSource(text, root = ROOT) {
  const blank = source => source.replace(/[^\n]/g, ' ');
  if (text.includes('// src/shared/views/sources/source-links.mjs')) {
    // A changed renderer must remain visible to the script-link check.
    try {
      return emittedRendererGroups(text, root).toReversed().reduce((remaining,{start,end})=>
        remaining.slice(0,start)+blank(remaining.slice(start,end))+remaining.slice(end),text);
    } catch { return text; }
  }
  const reference = legacyReference(realpathSync(root));
  if (!reference) return text;
  const { sourceModels, sourceModelsCode, sourceDeclarations, balloonSource, crossProductSource, webSearchLink } = reference;
  return [...sourceModels, ...sourceModelsCode, sourceDeclarations, balloonSource, crossProductSource, webSearchLink]
    .reduce((remaining, declarations) => remaining.replace(declarations, blank), text);
}

function balloonModuleBody(text) {
  if (!text.includes('function answerLinks(')) return null;
  const tree = parseScript(text, { ecmaVersion: 'latest', sourceType: 'script' });
  const wrapper = tree.body.at(-1)?.expression;
  if (wrapper?.type !== 'CallExpression' || wrapper.callee.type !== 'ArrowFunctionExpression') return null;
  const body = wrapper.callee.body.body;
  return body?.at(-1)?.expression?.callee?.name === 'startPage' ? body : null;
}

function balloonModuleProbe(text, body, expression) {
  const startup = body.at(-1);
  if (startup?.type !== 'ExpressionStatement' || startup.expression.type !== 'CallExpression' || startup.expression.callee.name !== 'startPage') {
    throw new Error('Balloon browser module entry is missing');
  }
  // Run the actual built rendering functions with the shipped words, without starting the visit.
  return text.slice(0, startup.start) + 'WORDS = suppliedWords; renderSourceLinks = watchSourceRow(renderSourceLinks); result = ' +
    expression + ';' + text.slice(startup.end);
}

function watchCrossProductSource(text, root) {
  const watch = source => source + '\nrenderSourceLinks = watchSourceRow(renderSourceLinks);';
  if (text.includes('// src/shared/views/sources/source-links.mjs')) {
    const group=emittedRendererGroups(text, root).find(group=>group.path.endsWith('/source-links.mjs'));
    return text.slice(0,group.start)+watch(group.text)+'\n'+text.slice(group.end);
  }
  if (text.includes('var SOURCE_MARK =')) return watch(text);
  const reference = legacyReference(root);
  if (!reference) return text;
  const { sourceDeclarations, crossProductSource } = reference;
  if (text.includes(sourceDeclarations)) return text.replace(sourceDeclarations, watch);
  return text.replace(crossProductSource, watch);
}

function watchRows(calls) {
  return draw => options => {
    const html = draw(options);
    calls.push(...anchorsIn(parse(html)));
    return html;
  };
}

function producerAnchors(anchors, calls, line) {
  const identity = anchor => JSON.stringify([anchor.attributes.href, anchor.attributes['aria-label']]);
  const emitted = new Map();
  for (const called of calls) {
    const key = identity(called);
    emitted.set(key, (emitted.get(key) ?? 0) + 1);
  }
  return anchors.map(anchor => {
    const key = identity(anchor);
    const count = emitted.get(key) ?? 0;
    if (count) emitted.set(key, count - 1);
    return { ...anchor, line, madeByGroup: count > 0 };
  });
}

function markupOutput({ output, page, html, line, calls }) {
  return { output, page, anchors: producerAnchors(anchorsIn(parse(html)), calls, line) };
}

function requireEvidence(anchors) {
  if (!anchors.some(anchor => OUTSIDE_ADDRESS.test(anchor.attributes.href) && !Object.hasOwn(anchor.attributes, 'data-web-search'))) throw new Error('answer producer emitted no outside evidence');
}

function checkWebSearchVerdict(links, id, place) {
  const marked = links.filter(link => Object.hasOwn(link.attributes, 'data-web-search'));
  const expected = WEB_SEARCH_ENABLED && place;
  if (marked.length !== Number(Boolean(expected)) ||
      (expected && (marked[0] !== links.at(-1) || marked[0].attributes['data-web-search'] !== 'answer'))) {
    throw new Error(id + ': Search the web must appear exactly once, as the last link of the verdict’s final answer row');
  }
}

// The fault of one rendered link of a verdict, or null: the check reads the href the painter wrote, never the address the
// painter's own source function computed, so a link that is not the explanation's own card or a page of its fact is refused
// whichever branch drew it.
function findRenderedLinkFault({ link, factPages, cardAddress }) {
  const { href } = link.attributes;
  if (OUTSIDE_ADDRESS.test(href)) return factPages.some(page => resolveSourcePageAddress(page) === href) ? null : href + ' leads to a page the thread does not record';
  return href === cardAddress ? null : href + ' leads to a card its fact does not stand on';
}

// A link leads to evidence only when it carries the marks of its name and, for a page, of the fact it stands on; any other
// link is left to the link judge.
function isMarkedEvidence(link) {
  return Boolean(link.attributes['data-field-aria']) &&
    (!OUTSIDE_ADDRESS.test(link.attributes.href) || Boolean(link.attributes['data-stands-on']?.includes('.thread[')));
}

function balloonSources({ assets, pages, page, root }) {
  const output = readOutput(assets, 'balloon.js');
  const entry = readDeclaration(output.text, 'answerLinks');
  const moduleBody = balloonModuleBody(output.text);
  if (moduleBody) emittedRendererGroups(output.text, root);
  const declarations = moduleBody ? [] : ['questionSource', 'cardKey', 'resolveLinkSources', 'verdictReasonField', 'prepareAnswerLinks', 'prepareVerdictAnswerLinks'].map(name => readDeclaration(output.text, name).text);
  const say = moduleBody ? null : readDeclaration(output.text, 'say', { arrow: true });
  const WORDS = wordPayload(readOutput(pages, page), 'script-words');
  const expression = `(() => { const verdicts = questions.flatMap(question => {
      const order = question.choices.map(choice => choice.id).reverse();
      const right = question.choices.filter(choice => choice.is_right);
      const wrong = question.choices.filter(choice => !choice.is_right).slice(0, right.length).map(choice => choice.id);
      return [{ outcome: 'right', pickedIds: right.map(choice => choice.id) },
        { outcome: 'wrong', pickedIds: wrong }, { outcome: 'late', pickedIds: [] }].map(verdict => {
        const draw = verdictAnswerLinks({question, order, verdict, services, word: say, render: renderSourceLinks, escape});
        const rows = order.map(id => {
          const index = question.choices.findIndex(choice => choice.id === id);
          const choice = question.choices[index];
          const expected = [];
          const explanation = verdictReasonField(choice);
          if (choice[explanation]?.pointer) {
            const { card, awsPage } = resolveLinkSources({ question, index, explanation, services });
            for (const source of [card, awsPage]) {
              if (!source) continue;
              expected.push(resolveSourcePageAddress(source.address));
            }
          }
          return { html: draw.get(index) ?? '', expected };
        });
        return { id: question.id, last: order.findLastIndex(id =>
          right.some(choice => choice.id === id && choice.statement?.pointer)), rows };
      });
    });
    return ({ verdicts, evidence: questions.flatMap(question => question.choices.flatMap((choice, index) =>
      ['statement', 'difference'].filter(kind => choice[kind]?.text).map(explanation =>
        ({ question, index, explanation, sources: resolveLinkSources({ question, index, explanation, services }),
          html: answerLinks({ question, index, explanation, services,
          word: say, render: renderSourceLinks, escape }) })))) }); })()`;
  const run = moduleBody ? balloonModuleProbe(output.text, moduleBody, expression) :
    [watchCrossProductSource(crossProductSourceBundle(output.text, root), root), ...declarations, say.text, entry.text,
      readDeclaration(output.text, 'verdictAnswerLinks').text, expression].join('\n');
  const anchors = [];
  let parts;
  runInNewContext(readOutput(assets, 'parts/parts.js').text, {
    window: { CTales: { parts: { declare: declared => { parts = declared; } } } },
  }, { timeout: TIMEOUT });
  for (const { name } of parts) {
    const { questions, services } = JSON.parse(gunzipSync(Buffer.from(partContent(assets, name), 'base64')));
    const calls = [];
    const sandbox = { WORDS, suppliedWords: WORDS, questions, services, URL, escape: escapeHtml,
      watchSourceRow: watchRows(calls), result: null };
    const returned = runInNewContext(run, sandbox, { timeout: TIMEOUT });
    const results = moduleBody ? sandbox.result : returned;
    const painted = [];
    const reached = new Map();
    for (const { question, index, explanation, sources, html } of results.evidence) {
      const links = anchorsIn(parse(html));
      const choice = question.choices[index];
      const pointer = choice[explanation].pointer;
      const fact = question.thread.find(line => line.pointer === pointer);
      const factPages = fact.pages.length ? fact.pages : question.thread.flatMap(line => line.pages);
      const cardAddress = services[fact.card.service == null ? 'terms/' + fact.card.area + '/' + fact.card.term :
        fact.card.area + '/' + fact.card.service]?.href;
      for (const link of links) {
        const fault = findRenderedLinkFault({ link, factPages, cardAddress });
        if (fault) throw new Error(question.id + ': ' + fault + ' (fact ' + pointer + ')');
      }
      // A choice that repeats the right answer's links may carry fewer, and each is reached from the verdict as a whole.
      const wanted = [cardAddress, resolveSourcePageAddress(sources.awsPage.address)].filter(Boolean);
      const leading = links.filter(isMarkedEvidence).map(link => link.attributes.href);
      if (choice.is_right && explanation === 'statement' && new Set(leading).size !== wanted.length) {
        throw new Error(question.id + ': the right answer ' + choice.id + ' must carry its evidence links');
      }
      reached.set(question.id, { wanted: [...(reached.get(question.id)?.wanted ?? []), ...wanted.map(address => [pointer, address])],
        links: new Set([...(reached.get(question.id)?.links ?? []), ...leading]) });
      painted.push(...links);
    }
    // Every explanation's card and page is reachable from the verdict of its question, from this choice or another.
    for (const [id, { wanted, links }] of reached) {
      const lost = wanted.filter(([, address]) => !links.has(address));
      if (lost.length) throw new Error(id + ': ' + lost[0][1] + ' cannot be reached from the verdict (fact ' + lost[0][0] + ')');
    }
    for (const { id, last, rows } of results.verdicts) {
      for (const [index, { html, expected }] of rows.entries()) {
        const links = anchorsIn(parse(html));
        checkWebSearchVerdict(links, id, index === last);
        const evidence = links.filter(link => !Object.hasOwn(link.attributes, 'data-web-search'));
        if (evidence.length !== expected.length || evidence.some((link, at) =>
          !isMarkedEvidence(link) || link.attributes.href !== expected[at])) {
          throw new Error(id + ': live verdict sources must reach the cited card and AWS page in each choice row');
        }
        painted.push(...links);
      }
    }
    anchors.push(...producerAnchors(painted, calls, entry.line));
  }
  requireEvidence(anchors);
  return { output, page, anchors };
}

// This DOM seam is limited to the link painter's construction and serialization surface.
function createElement(name) {
  return {
    name, attributes: {}, children: [],
    set className(value) { this.attributes.class = value; },
    set href(value) { this.attributes.href = value; },
    set target(value) { this.attributes.target = value; },
    set rel(value) { this.attributes.rel = value; },
    set textContent(value) { this.children = [{ type: 'text', text: value }]; },
    setAttribute(key, value) { this.attributes[key] = value; },
    append(...children) { this.children.push(...children.map(child => typeof child === 'string' ? { type: 'text', text: child } : child)); },
    insertAdjacentHTML(_where, html) { this.children.push(...parse(html).children); },
    set innerHTML(html) { this.children = parse(html).children; },
  };
}

function forestWords({ assets, pages, page }) {
  const document = readOutput(pages, page);
  const words = wordPayload(document, 'words');
  for (const node of walk(document.tree)) {
    const key = node.attributes?.['data-label'];
    if (!key) continue;
    const form = node.attributes['data-form'] || 'one';
    words[key] ??= {};
    words[key][form] ??= textOf(node).trim();
  }
  return { ...words, ...partContent(assets, 'table').words };
}

function forestSources(input) {
  const { assets, page, root } = input;
  const output = readOutput(assets, 'board.js');
  const views = readOutput(assets, 'board-views.js');
  const WORDS = forestWords(input);
  const card = partContent(assets, 'deck-storage').find(card => card.page.sources.length && card.page.soup.length);
  if (!card) throw new Error('Forest storage deck has no answer evidence');
  const shared = crossProductSourceBundle(output.text, root);
  const entry = readDeclaration(output.text, 'answerLinks');
  const declarations = ['word', 'knowsWord', 'resolveSourceTopic', 'playElement']
    .map(name => readDeclaration(output.text, name).text);
  const adapter = readDeclaration(output.text, shared ? 'answerSourceRow' : 'cardSources', { required: !shared });
  const calls = [];
  const table = { ...REVEALED_TABLE, question: { ...REVEALED_TABLE.question, id: card.id } };
  const sandbox = createContext({ WORDS, card, table, URL, escapeHtml, pageDocument: { createElement }, window: {},
    watchSourceRow: watchRows(calls) });
  const paintedLinks = runInContext([watchCrossProductSource(shared, root), ...declarations, adapter?.text, entry.text,
    'answerLinks(card);'].join('\n'), sandbox, { timeout: TIMEOUT });
  const line = entry.line;
  const painted = typeof paintedLinks === 'string' ? markupOutput({ output, page, html: paintedLinks, line, calls }) :
    { output, page, anchors: producerAnchors(anchorsIn(paintedLinks), calls, line) };
  calls.length = 0;
  crossProductSourceBundle(views.text, root);
  runInContext(watchCrossProductSource(views.text, root), sandbox, { timeout: TIMEOUT });
  const view = `window.CTales.forestBoards.view({ table, actions: [], cards: new Map([[card.id, card]]),
    names: {}, word, knowsWord, escape: window.CTales.forestBoards.escape, render: ({ question }) => question().body })`;
  const viewLine = readDeclaration(views.text, 'sources').line;
  const webSearches = [];
  let evidence;
  for (const [revealed, judged, picks, place] of [
    [false, false, [], null], [true, false, [], null], [true, true, card.right, 'right'],
    [true, true, [card.wrong[0]], 'wrong'],
  ]) {
    calls.length = 0;
    Object.assign(table.question, { mode: judged ? 'pick' : 'aloud', revealed, judged, picks, choices: [...card.right, ...card.wrong] });
    table.results = judged ? [{ outcome: place }] : [];
    const html = runInContext(view, sandbox, { timeout: TIMEOUT });
    const markup = markupOutput({ output: views, page, html, line: viewLine, calls });
    checkWebSearchVerdict(markup.anchors, card.id, place);
    if (revealed) {
      requireEvidence(markup.anchors);
      evidence ??= markup;
    }
    webSearches.push(...markup.anchors.filter(anchor => Object.hasOwn(anchor.attributes, 'data-web-search')));
  }
  requireEvidence(painted.anchors);
  return [painted, { ...evidence, anchors: [...evidence.anchors, ...webSearches] }];
}

export function renderBrowserSources({ root = ROOT, ...input }) {
  root = realpathSync(root);
  const page = input.site + '/index.html';
  if (input.site === 'cloudballoon') return [balloonSources({ ...input, page, root })];
  if (input.site === 'cloudforest') return forestSources({ ...input, page, root });
  return [];
}
