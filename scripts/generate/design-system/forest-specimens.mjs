// Freeze a table's presentation around the production deck, board and answer window.
import { renderLastCardFace } from '../../../src/cloudforest/views/table/last-card-face.mjs';
import { areaCards } from '../../../src/apps/cloudforest/components/shared/game-data/game-data.mjs';
import pile from '../../../src/cloudforest/views/table/pile.mjs';
import question from '../../../src/cloudforest/views/table/question.mjs';
import { lastCardBoard } from '../../../src/cloudforest/views/table/last-card-board.mjs';
import { boardView } from '../../../src/cloudforest/views/table/board-view.mjs';
import { buildReviewTable } from '../../../src/cloudforest/build/table-reviews.mjs';
import { tablePart } from '../../../src/cloudforest/views/table/table.mjs';
import {layoutTable} from '../../../src/cloudforest/managers/scene/table-layout.mjs';
import { createCardPlace as cardPlace } from '../../../src/cloudforest/engine/deck/card-places.mjs';
import { TABLE_LAYOUT } from '../../../src/cloudforest/build/config.mjs';
import { OWL_VARIANTS, SEATS, findPlayer, resolvePlayerWordKey } from '../../../src/cloudforest/build/content.mjs';
import { suitWord } from '../../../src/cloudforest/engine/deck/deck-vocabulary.mjs';
import { drawing } from '../../../src/cloudforest/build/drawings.mjs';
import { lastCardGame } from '../../../src/cloudforest/engine/games/game-last-card.mjs';
import { find, siteWord } from '../../../src/cloudforest/build/locales.mjs';
import { areaNames, forest, ruleBook } from '../../../src/cloudforest/build/page-data.mjs';
import { createTableEngine as tableEngine } from '../../../src/cloudforest/engine/table.mjs';
import { GAME } from '../../../src/cloudforest/engine/offer.mjs';
import { createSeededRandom } from '../../../src/shared/adapters/random.mjs';
import { escapeHtml as escape } from '../../build/escape.mjs';
import { ACTION_FLOOR, buttons, states, target } from './family-specimens.mjs';

const DESKTOP_WIDTH = 1440;
const PHONE_WIDTH = 360;
const DESKTOP_TABLE_HEIGHT = 844;
const FRAME_HEIGHT = { 1440: 900, 360: 740 };
const FACE_HEIGHT_FLOOR = 96;
const BACK_HEIGHT_FLOOR = 64;
const OWL_PROMPT_FLOOR = 20;
const game = GAME.lastCard;
const deck = ruleBook.shared.deck;
const rule = ruleBook.games[game];
const caption = forest.cards[0].area;
const seatNames = Object.fromEntries(SEATS.map((seat, index) => [String(index + 1), siteWord(resolvePlayerWordKey(findPlayer(seat.player)))]));
const cardKinds = { face: 'number', joker: 'joker', special: 'queen' };
const sprite = drawing('sprite');
const board = tablePart();
const playableRow = '.seat.is-turn .hand > li:nth-child(1 of :has([data-playable]))';
const handButton = playableRow + ' .pick';
const handStates = { 'hand-hover': playableRow, 'hand-focus': playableRow + ', ' + handButton,
  'hand-pressed': handButton, 'hand-disabled': handButton };
const word = (key, slots = {}, count) => siteWord(key, count).replace(/\{(\w+)\}/g, (_, name) => slots[name] ?? '{' + name + '}');
const owlWord = (key, values) => OWL_VARIANTS[key][0].replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '').trim();
const px = value => `${Math.round(value * 10) / 10}px`;
const style = properties => Object.entries(properties).map(([name, value]) => `--${name}:${px(value)}`).join(';');
const box = (name, { x, y, width, height }) => ({
  [name + '-x']: x, [name + '-y']: y, [name + '-w']: width, [name + '-h']: height,
});

function physicalFace(place) {
  return renderLastCardFace(place, { deck, rule, areaName: areaNames[place.caption], word, suitWord, escape });
}

function sampleFace(state, artId) {
  const kind = cardKinds[state];
  const place = cardPlace({ id: state, rank: deck.rankKinds[kind][0], suit: deck.playSuits[0], caption, artId }, deck);
  return physicalFace(place);
}

// the pause window shows only on a table marked as holding it, as the live pause marks it
function tableMarkup(markup, cover = '') {
  return `${sprite}<main data-screen="play"><section id="table" class="table" data-game="${game}" data-engine="${game}" data-hand-table data-state="choose" data-cover="${cover}"${cover === 'pause' ? ' data-pause-window' : ''} data-current-seat="1">${markup}</section></main>`;
}

function wideLayout() {
  const layout = layoutTable(TABLE_LAYOUT, {
    game, seatCount: SEATS.length, box: { width: DESKTOP_WIDTH, height: DESKTOP_TABLE_HEIGHT },
    turn: 0, counts: SEATS.map(({ hand }) => hand.filter(card => !['gone', 'drawn'].includes(card.state)).length),
  });
  const centre = layout.centre;
  const patches = layout.seats.flatMap(({ at, plate, row }, index) => {
    const selector = `.seat[data-p="${index + 1}"]`;
    return [
      { selector, attrs: { 'data-place': at, style: style({
        ...box('plate', plate), 'row-x': row.x, 'row-y': row.y, 'row-w': row.width,
        'row-step': row.step, 'hand-card-width': row.cardWidth,
      }) } },
      { selector: selector + ' .hand', attrs: { 'data-hand-scroll': row.isScrolling ? '' : null } },
    ];
  });
  return [...patches,
    { selector: '.table', attrs: { style: style({ 'table-hand-width': layout.cardWidth }) } },
    { selector: '.centre', attrs: { style: style({
      ...box('deck', centre.deck), ...box('pile', centre.pile),
      ...box('lantern', centre.lantern), ...box('centre', centre.box),
    }) } },
    { selector: '.turn-light', attrs: { style: style({
      lx: layout.turnLight.x, ly: layout.turnLight.y, 'turn-light-w': layout.turnLight.width, 'turn-light-h': layout.turnLight.height,
    }) } },
    ...['owl', 'hedgehog', 'mushroom'].map(name => {
      const bounds = layout.creatures[name];
      return { selector: '.c-' + name, attrs: bounds ? { style: style({
        'critter-x': bounds.x, 'critter-y': bounds.y, 'critter-w': bounds.width,
      }) } : { 'data-left-out': '' } };
    }),
  ].map(patch => ({ ...patch, width: DESKTOP_WIDTH }));
}

const widePatches = wideLayout();
const tablePatches = [
  { selector: '.seat.is-turn', attrs: { 'aria-current': 'true' } },
  { selector: '.owl-prompt', text: owlWord('choose', { name: seatNames['1'], detail: word('owl.detail.suit', { suit: word(suitWord(deck.playSuits[0])) }) }) },
  { selector: '.game-elapsed', text: '0:00' },
  { selector: '.top-card', html: sampleFace('face') },
  ...SEATS.flatMap((seat, index) => seat.hand.reduce((patches, card, at) => {
    if (!['gone', 'drawn'].includes(card.state)) patches.push({
      selector: `.seat[data-p="${index + 1}"] .hand > li:nth-child(${at + 1})`, attrs: { style: `--i:${patches.length}` },
    });
    return patches;
  }, [])),
  { selector: '.table', width: PHONE_WIDTH, attrs: { style: style({ 'table-hand-width': TABLE_LAYOUT.hand.phoneWidth }) } },
  ...widePatches,
];

function boardSpecimen(state) {
  const tools = state.startsWith('tools-');
  const patches = [...tablePatches];
  if (state === 'waiting-open') patches.push(
    { selector: '.seat[data-p="2"]', attrs: { 'data-hand-open': '' } },
    { selector: '.seat[data-p="2"] .hand-toggle', attrs: { 'aria-expanded': 'true' } },
  );
  return { markup: tableMarkup(board.board + board.cover), patches, full: true, width: 'both', height: FRAME_HEIGHT,
    stateSelector: tools ? '.tools #pause' : handStates[state],
    measure: tools ? target('.tools #pause', '--target', ACTION_FLOOR) : state === 'owl' ? target('.owl-prompt', null, OWL_PROMPT_FLOOR)
      : target('.seat.is-turn .pick', '--table-hand-width', FACE_HEIGHT_FLOOR) };
}

function questionSpecimen(state) {
  const answered = state === 'answer-open';
  const table = buildReviewTable(game, new URLSearchParams({ state: answered ? 'right' : 'played', seats: String(SEATS.length) }));
  const areas = forest.parts.map(({ id }) => id);
  const engine = tableEngine({ cards: forest.cards, areaOrder: areas, game: lastCardGame, rule,
    shared: ruleBook.shared, seeded: createSeededRandom, fingerprint: forest.fingerprint });
  const [record] = areaCards([forest.cards.find(card => card.id === table.question.id)]);
  const cards = new Map([[record.id, record]]);
  const { question: view } = boardView({ table, actions: engine.legalActions(table), cards, names: seatNames,
    render: lastCardBoard, word, knowsWord: key => find(key) !== undefined, escape });
  const window = question();
  const place = table.cardPlaces[table.question.placeId];
  const patches = [
    ...tablePatches,
    { selector: '.table', attrs: { 'data-question-face': answered ? 'answer' : 'ask' } },
    { selector: '.question-window', attrs: { 'data-game': game, hidden: null } },
    { selector: '.question-panel', attrs: { 'data-suit': view.suit, 'data-band': view.band, 'data-card': view.card } },
    { selector: '.top-card', html: physicalFace(place) },
    { selector: '.question-portraits', copy: `.seat[data-p="${table.question.seats[0]}"] .portrait` },
    { selector: '.question-content', html: view.body },
    { selector: '.question-actions', html: view.actions },
    ...(view.timed ? [{ selector: '.question-timer', html: window.pieces.timer }] : []),
  ];
  return { markup: tableMarkup(board.board + board.cover + window.markup), patches, full: true,
    width: 'both', height: FRAME_HEIGHT, dialog: '.question-window',
    measure: target('.question-window[open] .question-actions .btn', '--target', ACTION_FLOOR) };
}

const forestSpecimens = {
  'src/apps/cloudforest/components/shared/card/last-card-face.mjs': states(Object.keys(cardKinds), state => ({
    markup: sprite + (state === 'joker' ? deck.jokerPictureIds.map(id => sampleFace(state, id)).join('') : sampleFace(state)),
    width: 'both', measure: target('.last-card-face', '--default-card-width', FACE_HEIGHT_FLOOR),
  })),
  'src/apps/cloudforest/components/table/pile/pile.mjs': { back: () => ({
    markup: tableMarkup('<div class="centre">' + pile() + '</div>'),
    width: 'both', height: FRAME_HEIGHT, full: true,
    patches: widePatches.filter(({ selector }) => ['.centre', '.table'].includes(selector)),
    measure: target('.deck .cb', null, BACK_HEIGHT_FLOOR),
  }) },
  'src/apps/cloudforest/components/table/table/table.mjs': states([
    'turn', 'hand-hover', 'hand-pressed', 'hand-focus', 'hand-disabled', 'waiting-open', 'owl',
    ...buttons.map(state => 'tools-' + state),
  ], boardSpecimen),
  'src/apps/cloudforest/components/table/question/question.mjs': states(['question-open', 'answer-open'], questionSpecimen),
  'src/apps/cloudforest/components/table/pause/pause.mjs': states(['pause-open', 'leave-open'], state => ({
    markup: tableMarkup(board.board + board.cover, state === 'pause-open' ? 'pause' : 'abandon'),
    patches: [...tablePatches, { selector: '.cover-owl', text: owlWord('cover.pause', { name: seatNames['1'] }) },
      { selector: '#leave-owl', text: owlWord('cover.leave', {}) }],
    full: true, width: 'both', height: FRAME_HEIGHT, modal: state === 'leave-open' ? '#leave' : null,
    measure: target(state === 'leave-open' ? '#leave[open] .btn' : '#cover button, #cover a', '--target', ACTION_FLOOR),
  })),
};

export { forestSpecimens };
