// Parts are checked by the family loader and applied only to the view that requested them.
import { pageNotices } from '../../shared/interaction/page-notices.mjs';
import { word, bindSpokenWordField, readWord, WORDS } from './script-words.mjs';
import { pageDocument, table, $, $$, bindPauseControls, main, showEndingScreen, end } from '../board-page.mjs';
import { TABLE_TOOLS, TABLE_CENTRE, PAGE_HEADING, SEAT, HAND, DATA_LABEL } from '../managers/table/dom-hooks.mjs';
import { GAME } from '../engine/offer.mjs';
import { gameData, bindTableSeats, seats } from '../game-tables.mjs';
import { bindCreatures } from '../managers/scene/creature-motion.mjs';

let readQuestionWindow;
let bindQuestionWindow;
let bindHandRail;
let bindPauseCover;
let bindEndingDrawings;

export function connectParts({readQuestionWindow: readQuestionWindowInput, bindQuestionWindow: bindQuestionWindowInput, bindHandRail: bindHandRailInput, bindPauseCover: bindPauseCoverInput, bindEndingDrawings: bindEndingDrawingsInput}) {
  readQuestionWindow = readQuestionWindowInput;
  bindQuestionWindow = bindQuestionWindowInput;
  bindHandRail = bindHandRailInput;
  bindPauseCover = bindPauseCoverInput;
  bindEndingDrawings = bindEndingDrawingsInput;
}

  let loader;
  export let decks;
  let tableStyles;
  export const ForestPartError = class ForestPartError extends Error {};

  export async function part(name) {
    const result = await loader.retry(name);
    if (result.state !== 'ready') throw new ForestPartError(result.reason);
    return result.content;
  }

  export function showForestNotice(key, owner, retry) {
    pageNotices.show({ owner, words: word(key), label: key, retry });
  }

  export function showPartError(error, owner, retry) {
    if (!(error instanceof ForestPartError)) return showGameProblem(error);
    console.error(error);
    showForestNotice('notice.part', owner, retry);
  }

  function reloadGame() { location.reload(); }

  export function showGameProblem(error) {
    console.error(error);
    showForestNotice('notice.problem', reloadGame, reloadGame);
  }

  export function styleTable() {
    if (!tableStyles) tableStyles = new Promise((resolve, reject) => {
      const sheet = pageDocument.createElement('link');
      sheet.rel = 'stylesheet';
      sheet.href = 'table.css';
      sheet.onload = resolve;
      sheet.onerror = () => {
        sheet.remove();
        tableStyles = null;
        reject(new ForestPartError('table.css did not load'));
      };
      pageDocument.getElementById('table-style-end').before(sheet);
    });
    return tableStyles;
  }
  export async function loadDecks(ids) {
    await Promise.all(ids.filter(id => !decks.has(id)).map(async id => {
      const cards = await part('deck-' + id);
      decks.set(id, cards.map(card => ({...card, area:id})));
    }));
  }
  export async function loadTable(g) {
    const [base, question] = await Promise.all([tableResources(), part('game-last-card'), styleTable()]);
    table.innerHTML = base.board + base.cover;
    if (!(readQuestionWindow())) {
      table.insertAdjacentHTML('beforeend',question.markup);
      bindQuestionWindow(pageDocument.getElementById('question-window'),question.pieces.timer);
    }
    // the window's controls come in the focus order before the table's three buttons
    $(TABLE_TOOLS,table).before((readQuestionWindow()));
    const centre = $(TABLE_CENTRE,table);
    if (g===GAME.collect || !gameData.offers[g].handSize) {
      const panel = pageDocument.createElement('section');
      panel.className = 'g g-'+g;
      panel.dataset.g = g;
      centre.append(panel);
    }
    table.setAttribute('aria-labelledby', PAGE_HEADING);
    bindTableSeats($$(SEAT, table));
    seats.forEach(seat=>{ bindHandRail($(HAND,seat)); });
    bindPauseControls($('.heap .lantern', table),pageDocument.getElementById('pause'),pageDocument.getElementById('lamp'));
    bindPauseCover();
    bindSpokenWordField(pageDocument.getElementById('say'));
    $$(DATA_LABEL, table).forEach(readWord);
    bindCreatures();
  }
  let tableArtReady;
  async function tableResources() {
    const [base] = await Promise.all([part('table'),styleTable()]);
    if (!tableArtReady) {
      main.insertAdjacentHTML('beforebegin',base.art);
      Object.assign(WORDS,base.words);
      tableArtReady = true;
    }
    return base;
  }
  export async function loadEnd() {
    const [result] = await Promise.all([part('end'), styleTable()]);
    main.insertAdjacentHTML('beforeend', result.markup);
    bindEndingDrawings(result.drawings);
    showEndingScreen(main.lastElementChild);
    $$(DATA_LABEL, end).forEach(readWord);
  }

export function initializeParts() {
  loader = window.CTales.parts.start({ base: 'parts/' });
  decks = new Map();
  tableArtReady = false;
}

