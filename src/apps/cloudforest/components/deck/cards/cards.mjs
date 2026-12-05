// A game's rules page, its cards: the cards that game deals, drawn as its table draws them, row by row from the lowest to the
// highest, each row in the four suits, with the rule line that says what the row does.
import { E } from '../../../build/html.mjs';
import { DECK } from '../../../build/config.mjs';
import { forest, printedCard, rankField, ruleBook } from '../../../build/page-data.mjs';
import { T } from '../../../build/locales.mjs';
import { BANDS } from '../../../lib/deck.mjs';
import { flashPoints } from '../../../lib/game-flash.mjs';
import { GAME } from '../../../lib/offer.mjs';
import { gameRuleSource } from '../../../lib/rule-fields.mjs';
import { card } from '../../shared/card/card.mjs';
import { collectCardFace, collectJokerFace, playFace } from '../../shared/rules/rule-pictures.mjs';
import { gameRuleLine } from '../../shared/rules/rules.mjs';

const JOKER = 'joker';
const DECK_NUMBER_KIND = Object.keys(DECK.rankKinds)[0];
// a number card stands for its row at a height in the middle of the numbers
const NUMBER_EXAMPLE_RANK = '7';
// the court cards each have a row of their own, in the deck's order, though in some games they play alike
const COURT_KINDS = ['jack', 'queen', 'king'];
// Flash draws the question cards; each question kind is printed in the play suit it shares a sign with
const FLASH_SUIT_OF = { cone:'what', leaf:'how', acorn:'when', mushroom:'which' };
const CORNER_RANK = /<b class="rk"[^>]*>[^<]*<\/b>/;
const COURT_ROW = 'court';
const COLLECT_JOKER_LINE = 'rules.collect.knowing.joker';
// the kinds whose effects Last card prints, in the deck's own order: every kind but the numbers and the jokers
const EFFECT_KINDS = Object.keys(DECK.rankKinds).filter(kind => kind !== JOKER && kind !== DECK_NUMBER_KIND);

const LINES = {
  simple: 'deck.simple', middle: 'deck.middle', hard: 'deck.hard',
};
const RANK_WORDS = { [DECK_NUMBER_KIND]: 'deck.rowNumbers', jack: 'deck.rowJack', queen: 'deck.rowQueen',
  king: 'deck.rowKing', ace: 'deck.rowAce', joker: 'deck.rowJokers' };

// the cards' feet name the questions' areas as the table's cards do: an area a suit, in the areas' own order
const EXAMPLE_AREAS = Object.entries(forest.areaNames).slice(0, DECK.playSuits.length).map(([id, name]) => ({ id, name }));
const areaOf = index => EXAMPLE_AREAS[index % EXAMPLE_AREAS.length];

const ROWS = { [GAME.lastCard]: lastCardRows, [GAME.ladder]: ladderRows, [GAME.collect]: collectRows, [GAME.flash]: flashRows };
const wordLine = key => `<span data-label="${key}">${T(key)}</span>`;

function row(label, faces, line, { decorative = false } = {}) {
  return `<li class="card-row"><span class="row-label">${label}</span><span class="row-line">${line}</span>` +
    `<ul class="row-faces"${decorative ? ' aria-hidden="true"' : ''}>${faces.map(face => '<li>' + face + '</li>').join('')}</ul></li>`;
}

function numbersLabel() {
  const [from, to] = [DECK.rankKinds.number[0], DECK.rankKinds.number.at(-1)];
  const fill = JSON.stringify({ from: { field: rankField(from) }, to: { field: rankField(to) } });
  return `<span data-label="${RANK_WORDS.number}" data-label-fill='${fill}'>${T(RANK_WORDS.number, { from, to })}</span>`;
}
function rankLabel(kind) {
  return kind === DECK_NUMBER_KIND ? numbersLabel() : wordLine(RANK_WORDS[kind]);
}
function jokerFaces(draw) {
  return DECK.jokerPictureIds.map((artId, index) => draw(artId, index));
}

function lastCardRows(book) {
  const line = key => gameRuleLine(GAME.lastCard, 'rules.last-card.' + key, book);
  const face = (suit, index, kind) => playFace(book, suit, DECK.rankKinds[kind][0], kind, true, null, undefined, areaOf(index));
  const joker = (artId, index) => playFace(book, JOKER, DECK.rankKinds.joker[0], JOKER, false, null, artId, areaOf(index));
  return [
    row(rankLabel(DECK_NUMBER_KIND), DECK.playSuits.map((suit, index) => playFace(book, suit, NUMBER_EXAMPLE_RANK, undefined, false, null, undefined, areaOf(index))), wordLine(LINES.simple)),
    ...EFFECT_KINDS.map(kind => row(rankLabel(kind), DECK.playSuits.map((suit, index) => face(suit, index, kind)), line(kind))),
    row(rankLabel(JOKER), jokerFaces(joker), line(JOKER)),
  ];
}

function ladderRows(book) {
  const line = key => gameRuleLine(GAME.ladder, 'rules.ladder.' + key, book);
  const face = (kind, rank) => DECK.playSuits.map((suit, index) => playFace(book, suit, rank, kind, false, null, undefined, areaOf(index)));
  return [
    row(rankLabel(DECK_NUMBER_KIND), face(DECK_NUMBER_KIND, NUMBER_EXAMPLE_RANK), line('number')),
    ...COURT_KINDS.map(kind => row(rankLabel(kind), face(kind, DECK.rankKinds[kind][0]), line(COURT_ROW))),
    row(rankLabel('ace'), face('ace', DECK.rankKinds.ace[0]), line('ace')),
  ];
}

function collectRows(book) {
  const face = collectCardFace;
  const joker = artId => collectJokerFace(artId, book);
  const pictureRow = (label, faces, line) => row(label, faces, line, { decorative: true });
  return [
    pictureRow(rankLabel(DECK_NUMBER_KIND), DECK.playSuits.map(suit => face(suit, NUMBER_EXAMPLE_RANK, DECK_NUMBER_KIND)), wordLine(LINES.simple)),
    ...COURT_KINDS.map(kind => pictureRow(rankLabel(kind), DECK.playSuits.map(suit => face(suit, DECK.rankKinds[kind][0], kind)), wordLine(LINES.middle))),
    pictureRow(rankLabel('ace'), DECK.playSuits.map(suit => face(suit, DECK.rankKinds.ace[0], 'ace')), wordLine(LINES.hard)),
    pictureRow(rankLabel(JOKER), jokerFaces(joker), gameRuleLine(GAME.collect, COLLECT_JOKER_LINE, book)),
  ];
}

function flashRows(book) {
  const rule = book.games[GAME.flash];
  const difficulty = { low: LINES.simple, middle: LINES.simple, [COURT_ROW]: LINES.middle, ace: LINES.hard };
  return BANDS.map(band => {
    const points = rule.pointsByPrintedBand[band];
    const worthSetting = gameRuleSource(GAME.flash, 'pointsByPrintedBand.' + band).setting;
    const faces = DECK.playSuits.map(suit => {
      const record = forest.cards.find(entry => entry.band === band && entry.suit === FLASH_SUIT_OF[suit]);
      if (!record) throw new Error('Flash: no ' + band + ' card in the ' + suit + ' suit');
      return card(printedCard(record.id)).replace(/ data-id="[^"]*"/, '')
        .replace(CORNER_RANK, `<b class="rk worth" data-label="deck.worth" data-label-fill='${JSON.stringify({ n: { setting: worthSetting } })}'>` + E(T('deck.worth', { n: flashPoints(record, rule) })) + '</b>');
    });
    const label = `<span data-label="score.points" data-label-fill='{"count":${points}}'>${T('score.points', { count: points }, points)}</span>`;
    return row(label, faces, wordLine(difficulty[band]));
  });
}


export default (game, book = ruleBook) => {
  const rows = ROWS[game];
  if (!rows) throw new Error('No card rows for the game ' + game);
  return `  <section class="plank game-cards" aria-labelledby="cards-h">
    <h2 id="cards-h" data-label="deck.cards">${T('deck.cards')}</h2>
    <ul class="card-rows">
${rows(book).join('\n')}
    </ul>
  </section>

`;
};
