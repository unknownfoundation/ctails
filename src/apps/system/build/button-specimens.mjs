// Take controls from the product builds so the specimens use the markup and assets the products actually ship.
import { readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { builtOf } from './paths.mjs';
import { E } from './html.mjs';

const SOUP_PAGE = 'cloudsoup/databases/amazon-aurora/index.html';
const FOREST_PAGE = 'cloudforest/index.html';
const BALLOON_PAGE = 'cloudballoon/index.html';
const SUNSET_PAGE = 'cloudsunset/index.html';
const INTERACTION_STATES = ['rest', 'hover', 'press', 'focus'];
const OPEN_STATE = 'open';
const DISABLED_STATE = 'disabled';
const FORCED_STATES = { hover: 'hover', press: 'pressed', focus: 'focus' };
const NO_PREVIEW_ATTRIBUTES = /\s(?:autofocus|hidden|disabled)(?=[\s>])|\s(?:id|aria-controls|aria-expanded|aria-disabled)="[^"]*"/g;

function builtFile(address) {
  const [product, ...segments] = address.split('/');
  return readFileSync(join(builtOf(product), ...segments), 'utf8');
}

function control(markup, tag, attribute) {
  const elements = /<(button|a|label)\b([^>]*)>[\s\S]*?<\/\1>/g;
  for (const [html, name, attributes] of markup.matchAll(elements)) {
    if (name === tag && attributes.includes(' ' + attribute)) return html;
  }
  throw new Error('No button specimen for ' + attribute);
}

function addresses(markup, source) {
  return markup.replace(/\b(src|href)="([^"]+)"/g, (original, attribute, address) => {
    if (/^(?:[a-z]+:|#)/i.test(address)) return original;
    const destination = posix.normalize(posix.join(posix.dirname(source), address));
    if (attribute === 'href') return `href="${posix.relative('system', destination)}" target="_blank" rel="noopener"`;
    const product = source.split('/')[0];
    const svg = readFileSync(join(builtOf(product), '..', destination));
    return `src="data:image/svg+xml;base64,${svg.toString('base64')}"`;
  });
}

function example(markup, { source, wrap = html => html, open = false, disabled = false, field = false } = {}) {
  const states = [...INTERACTION_STATES, ...(open ? [OPEN_STATE] : []), ...(disabled ? [DISABLED_STATE] : [])];
  const clean = (source ? addresses(markup, source) : markup).replace(NO_PREVIEW_ATTRIBUTES, '');
  return { states, draw(state) {
    const forced = FORCED_STATES[state];
    const marker = forced ? ` data-specimen-state="${forced}"` : '';
    const attributes = marker + (state === OPEN_STATE ? ' aria-expanded="true"' : '') + (state === DISABLED_STATE ? ' disabled' : '');
    const marked = clean.replace(/^<\w+/, tag => tag + attributes);
    return wrap(field ? marked.replace('<input ', '<input' + marker + ' ') : marked);
  } };
}

function soupExamples() {
  const markup = builtFile(SOUP_PAGE);
  const webSearch = control(markup, 'a', 'class="web-search-mark"');
  const step = control(markup, 'a', 'class="btn btn-quiet step"');
  const label = control(markup, 'label', 'class="find-l vh"').replace(/<[^>]+>/g, '');
  // The field's wrapper draws the rim and holds its magnifier.
  const field = /<div class="field">.*?<\/div>/.exec(markup)[0].replace(/<button\b.*?<\/button>/, '')
    .replace('<input ', `<input aria-label="${E(label)}" `);
  const style = /<style>([^<]*--leaving-mark:[^<]*)<\/style>/.exec(markup)[1];
  return { style, controls: [
    example(control(markup, 'button', 'class="pr areas-button"'), { open: true, disabled: true }),
    example(webSearch),
    example(step, { source: SOUP_PAGE }),
    example(field, { field: true, wrap: html => `<div class="find">${html}</div>` }),
  ] };
}

function balloonExamples() {
  const markup = builtFile(BALLOON_PAGE);
  return { controls: [
    example(control(markup, 'button', 'data-do="start"'), { disabled: true }),
    example(control(markup, 'button', 'data-do="back"'), { disabled: true }),
    example(control(markup, 'button', 'data-do="leave"'), {
      wrap: html => `<div class="family-sheet family-sheet-confirmation specimen-stop" role="alertdialog"><div class="family-sheet-actions">${html}</div></div>`,
    }),
  ] };
}

function forestExamples() {
  const home = builtFile(FOREST_PAGE);
  const part = builtFile('cloudforest/parts/table.js');
  const { board } = JSON.parse(part.slice(part.indexOf(',') + 1, part.lastIndexOf(')')));
  const end = builtFile('cloudforest/parts/end.js');
  const { markup: results } = JSON.parse(end.slice(end.indexOf(',') + 1, end.lastIndexOf(')')));
  const sprite = /<svg\b[^>]*\bclass="[^"]*sprite[^"]*"[^>]*>[\s\S]*?<\/svg>/.exec(home)[0];
  return { sprite, controls: [
    example(control(home, 'button', 'class="btn set-next"'), { disabled: true }),
    example(control(board, 'a', 'id="rules-open"'), {
      wrap: html => `<div class="tools specimen-tools">${html}</div>`, disabled: true,
    }),
    example(control(home, 'button', 'class="btn btn-quiet set-back"'), {
      wrap: html => `<div class="c-sheet">${html}</div>`, disabled: true,
    }),
    example(control(results, 'a', 'id="end-other"'), { source: FOREST_PAGE,
      wrap: html => `<div class="c-sheet">${html}</div>`,
    }),
  ] };
}

function sunsetExamples() {
  const markup = builtFile(SUNSET_PAGE);
  const tile = /<li class="cell"[^>]+><div class="cell-facts">([\s\S]*?)<\/div>([\s\S]*?)<\/li>/.exec(markup);
  const facts = tile[1];
  const button = control(tile[2], 'button', 'class="btn cell-press"')
    .replace('<span class="cell-facts">', '<span class="cell-facts">' + facts);
  const tone = /data-soon="([^"]+)"/.exec(tile[0])[1];
  return { rootAttributes: ' data-moved', controls: [
    example(control(markup, 'button', 'class="btn find-clear"'), { disabled: true }),
    example(control(markup, 'button', 'class="btn btn-quiet dial-back"'), { disabled: true }),
    example(button, { wrap: html => `<ol class="ends-bar specimen-tile"><li class="cell" data-soon="${tone}">${html}</li></ol>` }),
  ] };
}

export const specimens = {
  cloudsoup: { examples: soupExamples },
  cloudballoon: { examples: balloonExamples },
  cloudforest: { examples: forestExamples, screenStyles: ['components.css', 'table.css', 'screens.css'] },
  cloudsunset: { examples: sunsetExamples },
};
