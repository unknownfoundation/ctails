// Compare executable values separately from the markup bytes that bind them to their owners.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { diff } from 'node:util';
import { parse } from '../check/html.mjs';

import { orderMarkupAttributes } from './css-markup-order.mjs';

const PARSER_MIN_BUFFER = 1024 * 1024;
const PARSER_BUFFER_FACTOR = 80;

const scriptExtensions = new Set(['.js', '.mjs', '.cjs']);
const htmlExtensions = new Set(['.html', '.htm']);
const styleTokens = [
  'style', 'cssText', 'setProperty', 'removeProperty', 'class', 'setAttribute', 'removeAttribute',
  'toggleAttribute', 'dataset', 'data-', 'hidden', 'insertRule', 'deleteRule', 'CSSStyleSheet',
  'adoptedStyleSheets', 'styleSheets', '<style', '<link', 'rel=', 'media', 'matchMedia', 'animate', 'id=',
  '.id', '.checked', '.disabled', '.open', '.inert', '.href', '.src', '.tabIndex', '.value',
  'innerHTML', 'textContent', 'createElement', '.append', '.prepend', 'insertAdjacentHTML',
  'insertBefore', 'replaceChild', '.remove(', '.focus(', '.close(', 'showModal', 'scrollIntoView',
].map(token => token.toLowerCase());
const computedWrite = /\]\s*(?:=(?!=|>)|(?:[+\-*/%&|^]|\*\*|&&|\|\||\?\?|<<|>>|>>>)=)/;

function splitDocument(text) {
  const markup = [], scripts = [];
  let end = 0;
  parse(text, (start, stop, script) => {
    markup.push(text.slice(end, start));
    scripts.push(script);
    end = stop;
  });
  markup.push(text.slice(end));
  return { markup, scripts };
}

// Read literal portions of templates separately from their interpolated expressions.
// Scan both slash interpretations: in JavaScript the surrounding grammar distinguishes division from a regexp.
function* literalSpans(script, recognizeRegExp) {
  const tokens = /\/\/[^\r\n]*|\/\*[\s\S]*?(?:\*\/|$)|"(?:\\(?:\r\n|[\s\S])|[^"\\\r\n])*"|'(?:\\(?:\r\n|[\s\S])|[^'\\\r\n])*'|[`{}/]/g;
  const pattern = /\/(?:\\[^\r\n]|\[(?:\\[^\r\n]|[^\]\\\r\n])*\]|[^\[\\/\r\n])+\/[a-z]*/y;
  const templateEnd = /\\[\s\S]|\$\{|`/g;
  const braces = [];
  for (let match; (match = tokens.exec(script));) {
    const token = match[0];
    if (token[0] === '"' || token[0] === "'") {
      yield [match.index, tokens.lastIndex];
    } else if (recognizeRegExp && token === '/') {
      pattern.lastIndex = match.index;
      if (pattern.test(script)) tokens.lastIndex = pattern.lastIndex;
    } else if (token === '{' && braces.length) {
      braces[braces.length - 1]++;
    } else if (token === '`' || (token === '}' && braces.length && --braces[braces.length - 1] === 0)) {
      if (token === '}') braces.pop();
      templateEnd.lastIndex = tokens.lastIndex;
      let end;
      do { end = templateEnd.exec(script); } while (end && end[0][0] === '\\');
      if (end?.[0] === '${') braces.push(1);
      tokens.lastIndex = end ? templateEnd.lastIndex : script.length;
      yield [match.index, tokens.lastIndex];
    }
  }
}

function scriptLines(script, baseContains, recognizeRegExp) {
  const lines = script.split(/\r\n|[\r\n]/).map((text,index) => ({
    number: index + 1, text, key: '', newLiteral: false,
  }));
  // Keep spaces inside quoted values. A value spanning lines can change on any of them.
  let index = 0, line = 0;
  function collect(text, literal) {
    const fresh = literal && baseContains && !baseContains(text);
    for (const [offset, part] of text.split(/\r\n|[\r\n]/).entries()) {
      if (offset) line++;
      lines[line].key += literal ? part : part.replace(/\s/g,'');
      if (fresh) lines[line].newLiteral = true;
    }
  }
  for (const [start, end] of literalSpans(script, recognizeRegExp)) {
    collect(script.slice(index,start),false);
    collect(script.slice(start,end),true);
    index = end;
  }
  collect(script.slice(index),false);
  return lines;
}

function comparisonLines(script, baseContains) {
  const lines = scriptLines(script, baseContains, false);
  if (script.includes('/')) {
    const alternate = scriptLines(script, baseContains, true);
    for (const [index, line] of lines.entries()) {
      if (alternate[index].newLiteral) line.newLiteral = true;
      if (alternate[index].key !== line.key) line.key = JSON.stringify([line.key, alternate[index].key]);
    }
  }
  return lines.filter(row => row.key.length);
}

function hasStyleSignal(line) {
  const lower = line.text.toLowerCase();
  return line.newLiteral || styleTokens.some(token => lower.includes(token)) || computedWrite.test(line.text);
}

function readScriptPairs(pairs) {
  const sources = pairs.flat();
  const input = JSON.stringify(sources);
  const parser = fileURLToPath(new URL('./css-script-syntax.mjs', import.meta.url));
  const run = spawnSync(process.execPath,['--expose-internals',parser],{
    input, encoding:'utf8', maxBuffer:Math.max(PARSER_MIN_BUFFER, PARSER_BUFFER_FACTOR * Buffer.byteLength(input)),
  });
  if (run.error || run.status !== 0) throw Error('cannot inspect JavaScript syntax: ' + (run.error?.message ?? run.stderr.trim()));
  const syntax = JSON.parse(run.stdout);
  return pairs.map((_,index) => syntax.slice(index*2,index*2+2));
}

function renameable(token) {
  return token.name && !token.pinned && !styleTokens.some(signal => token.text.toLowerCase().includes(signal));
}

function lineShapes(syntax, source) {
  const raw = source.toLowerCase().split(/\r\n|[\r\n\u2028\u2029]/);
  return syntax.lines.map((tokens,index) => JSON.stringify([
    tokens.map(token => renameable(token) ? Boolean(token.declaration) : token.ordered ?? token.text),
    styleTokens.map(signal => raw[index].split(signal).length),
  ]));
}

// Require every occurrence of a proposed binding name to have the same counterpart, even on quiet lines.
function compareBindings(pairs,sources) {
  const baseNames = new Set(), beforeUses = new Map(), afterUses = new Map(), agreements = new Map();
  const alignments = [];
  function count(uses, name) { uses.set(name,(uses.get(name) ?? 0)+1); }
  for (const [section,[left,right]] of pairs.entries()) {
    const aligned = [];
    alignments.push(aligned);
    if (!left || !right) continue;
    for (const name of left.names) baseNames.add(name);
    for (const [side,uses] of [[left,beforeUses],[right,afterUses]]) {
      for (const line of side.lines) for (const token of line) if (token.name) count(uses,token.name);
    }
    let removed = 0, added = 0;
    for (const [side] of diff(lineShapes(left,sources[section][0]),lineShapes(right,sources[section][1]))) {
      if (side === 0) {
        const a = left.lines[removed], b = right.lines[added];
        aligned.push({removed:removed+1,added:added+1,a,b});
      }
      if (side !== -1) removed++;
      if (side !== 1) added++;
    }
    const declarations = new Map();
    for (const {a,b} of aligned) {
      for (const [i,token] of a.entries()) {
        if (token.declaration && b[i].declaration) declarations.set(token.binding,b[i].binding);
      }
    }
    for (const {a,b} of aligned) {
      for (const [i,token] of a.entries()) {
        if (!renameable(token) || token.name === b[i].name || declarations.get(token.binding) !== b[i].binding) continue;
        if (!agreements.has(token.name)) agreements.set(token.name,new Map());
        count(agreements.get(token.name),b[i].name);
      }
    }
  }
  const mapping = new Map();
  const complete = pairs.every(pair => pair.every(Boolean)) && sources.every(pair => pair.every(text => !/[\u2028\u2029]/.test(text)));
  for (const [before,targets] of agreements) {
    if (targets.size !== 1) continue;
    const [[after,count]] = targets;
    if (complete && !baseNames.has(after) && count === beforeUses.get(before) && count === afterUses.get(after)) mapping.set(before,after);
  }
  const matches = alignments.map(aligned => {
    const removedLines = new Set(), addedLines = new Set();
    for (const {removed,added,a,b} of aligned) {
      if (!a.some((token,i) => token.text !== b[i].text)) continue;
      if (a.every((token,i) => (token.ordered ?? token.text) === (b[i].ordered ?? b[i].text) ||
        (renameable(token) && mapping.get(token.name) === b[i].name))) {
        removedLines.add(removed);
        addedLines.add(added);
      }
    }
    return {removedLines,addedLines};
  });
  return {matches,renames:Array.from(mapping,([before,after]) => ({before,after}))};
}

function compareScript(before, after, baseContains, section, result, matches) {
  if (before === after) return;
  const left = comparisonLines(before), right = comparisonLines(after, baseContains);
  let removed = 0, added = 0;
  // Node's sequence diff identifies an entry from the first input with +1 and the second with -1.
  for (const [side] of diff(left.map(line => line.key), right.map(line => line.key))) {
    if (side === 0) { removed++; added++; continue; }
    const field = side === 1 ? 'removedLines' : 'addedLines';
    const line = side === 1 ? left[removed++] : right[added++];
    result.counts[field]++;
    if (hasStyleSignal(line) && !matches[field].has(line.number)) {
      result[field].push({ ...section, line: line.number, text: line.text });
    }
  }
}

export function compareScriptChanges(extension, before, after) {
  const result = { markupChanged: false, removedLines: [], addedLines: [], counts: { removedLines: 0, addedLines: 0 } };
  let pairs;
  let baseContains = literal => before.includes(literal);
  const html = htmlExtensions.has(extension);
  if (html) {
    const orderedBefore = orderMarkupAttributes(before), orderedAfter = orderMarkupAttributes(after);
    if (orderedBefore === orderedAfter) return {...result,attributeOrderOnly:true};
    let left = splitDocument(before), right = splitDocument(after);
    const sameMarkup = (a,b) => a.markup.length === b.markup.length && a.markup.every((part,i) => part === b.markup[i]);
    if (!sameMarkup(left,right) && (orderedBefore !== before || orderedAfter !== after)) {
      const first = splitDocument(orderedBefore), second = splitDocument(orderedAfter);
      if (sameMarkup(first,second)) { left = first; right = second; }
    }
    result.markupChanged = !sameMarkup(left,right);
    if (left.scripts.length === 0 && right.scripts.length === 0) return null;
    baseContains = literal => before.includes(literal) || left.scripts.some(script => script.includes(literal));
    pairs = Array.from({length:Math.max(left.scripts.length,right.scripts.length)},(_,i) => [left.scripts[i] ?? '',right.scripts[i] ?? '']);
  } else if (scriptExtensions.has(extension)) {
    pairs = [[before,after]];
  } else {
    return null;
  }
  const syntax = readScriptPairs(pairs);
  if (!result.markupChanged && pairs.some(([left,right]) => left !== right) &&
      pairs.every(([left,right],i) => (syntax[i][0]?.orderedSource ?? left) === (syntax[i][1]?.orderedSource ?? right))) {
    return {...result,attributeOrderOnly:true};
  }
  const {matches,renames} = compareBindings(syntax,pairs);
  if (renames.length) result.renames = renames;
  for (const [i,[left,right]] of pairs.entries()) {
    compareScript(left,right,baseContains,html ? {section:i+1} : {},result,matches[i]);
  }
  return result;
}
