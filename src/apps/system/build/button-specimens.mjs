// Take controls from the product builds so the specimens use the markup and assets the products actually ship.
import { readBuiltFile, extractControl, resolveControlAddresses } from './button-resource.mjs';
import { escapeHtmlValue } from './html.mjs';

const SOUP_PAGE = 'cloudsoup/databases/amazon-aurora/index.html';
const FOREST_PAGE = 'cloudforest/index.html';
const BALLOON_PAGE = 'cloudballoon/index.html';
const SUNSET_PAGE = 'cloudsunset/index.html';
const INTERACTION_STATES = ['rest', 'hover', 'press', 'focus'];
const OPEN_STATE = 'open';
const DISABLED_STATE = 'disabled';
const FORCED_STATES = { hover: 'hover', press: 'pressed', focus: 'focus' };
const NO_PREVIEW_ATTRIBUTES = /\s(?:autofocus|hidden|disabled)(?=[\s>])|\s(?:id|aria-controls|aria-expanded|aria-disabled)="[^"]*"/g;

function prepareButtonExample(markup, { source, wrap = html => html, open = false, disabled = false, field = false } = {}) {
  const states = [...INTERACTION_STATES, ...(open ? [OPEN_STATE] : []), ...(disabled ? [DISABLED_STATE] : [])];
  const clean = (source ? resolveControlAddresses(markup, source) : markup).replace(NO_PREVIEW_ATTRIBUTES, '');
  return { states, draw(state) {
    const forced = FORCED_STATES[state];
    const marker = forced ? ` data-specimen-state="${forced}"` : '';
    const attributes = marker + (state === OPEN_STATE ? ' aria-expanded="true"' : '') + (state === DISABLED_STATE ? ' disabled' : '');
    const marked = clean.replace(/^<\w+/, tag => tag + attributes);
    return wrap(field ? marked.replace('<input ', '<input' + marker + ' ') : marked);
  } };
}

function readSoupButtonExamples() {
  const markup = readBuiltFile(SOUP_PAGE);
  const webSearch = extractControl(markup, 'a', 'class="web-search-mark"');
  const step = extractControl(markup, 'a', 'class="btn btn-quiet step"');
  const label = extractControl(markup, 'label', 'class="find-l vh"').replace(/<[^>]+>/g, '');
  // The field's wrapper draws the rim and holds its magnifier.
  const field = /<div class="field">.*?<\/div>/.exec(markup)[0].replace(/<button\b.*?<\/button>/, '')
    .replace('<input ', `<input aria-label="${escapeHtmlValue(label)}" `);
  const style = /<style>([^<]*--leaving-mark:[^<]*)<\/style>/.exec(markup)[1];
  return { style, controls: {
    areas: prepareButtonExample(extractControl(markup, 'button', 'class="pr areas-button"'), { open: true, disabled: true }),
    webSearch: prepareButtonExample(webSearch),
    serviceStep: prepareButtonExample(step, { source: SOUP_PAGE }),
    searchField: prepareButtonExample(field, { field: true, wrap: html => `<div class="find">${html}</div>` }),
  } };
}

function readBalloonButtonExamples() {
  const markup = readBuiltFile(BALLOON_PAGE);
  return { controls: {
    start: prepareButtonExample(extractControl(markup, 'button', 'data-do="start"'), { disabled: true }),
    back: prepareButtonExample(extractControl(markup, 'button', 'data-do="back"'), { disabled: true }),
    leave: prepareButtonExample(extractControl(markup, 'button', 'data-do="leave"'), {
      wrap: html => `<div class="family-sheet family-sheet-confirmation specimen-stop" role="alertdialog"><div class="family-sheet-actions">${html}</div></div>`,
    }),
  } };
}

function readForestButtonExamples() {
  const home = readBuiltFile(FOREST_PAGE);
  const part = readBuiltFile('cloudforest/parts/table.js');
  const { board } = JSON.parse(part.slice(part.indexOf(',') + 1, part.lastIndexOf(')')));
  const end = readBuiltFile('cloudforest/parts/end.js');
  const { markup: results } = JSON.parse(end.slice(end.indexOf(',') + 1, end.lastIndexOf(')')));
  const sprite = /<svg\b[^>]*\bclass="[^"]*sprite[^"]*"[^>]*>[\s\S]*?<\/svg>/.exec(home)[0];
  return { sprite, controls: {
    next: prepareButtonExample(extractControl(home, 'button', 'class="btn set-next"'), { disabled: true }),
    rules: prepareButtonExample(extractControl(board, 'a', 'id="rules-open"'), {
      wrap: html => `<div class="tools specimen-tools">${html}</div>`, disabled: true,
    }),
    back: prepareButtonExample(extractControl(home, 'button', 'class="btn btn-quiet set-back"'), {
      wrap: html => `<div class="c-sheet">${html}</div>`, disabled: true,
    }),
    anotherGame: prepareButtonExample(extractControl(results, 'a', 'id="end-other"'), { source: FOREST_PAGE,
      wrap: html => `<div class="c-sheet">${html}</div>`,
    }),
  } };
}

function readSunsetButtonExamples() {
  const markup = readBuiltFile(SUNSET_PAGE);
  const tile = /<li class="cell"[^>]+><div class="cell-facts">([\s\S]*?)<\/div>([\s\S]*?)<\/li>/.exec(markup);
  const facts = tile[1];
  const button = extractControl(tile[2], 'button', 'class="btn cell-press"')
    .replace('<span class="cell-facts">', '<span class="cell-facts">' + facts);
  const tone = /data-soon="([^"]+)"/.exec(tile[0])[1];
  return { rootAttributes: ' data-moved', controls: {
    clear: prepareButtonExample(extractControl(markup, 'button', 'class="btn find-clear"'), { disabled: true }),
    back: prepareButtonExample(extractControl(markup, 'button', 'class="btn btn-quiet dial-back"'), { disabled: true }),
    entry: prepareButtonExample(button, { wrap: html => `<ol class="ends-bar specimen-tile"><li class="cell" data-soon="${tone}">${html}</li></ol>` }),
  } };
}

export const buttonSpecimensByProduct = {
  cloudsoup: { examples: readSoupButtonExamples },
  cloudballoon: { examples: readBalloonButtonExamples },
  cloudforest: { examples: readForestButtonExamples, screenStyles: ['components.css', 'table.css', 'screens.css'] },
  cloudsunset: { examples: readSunsetButtonExamples },
};
