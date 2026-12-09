// The rules borrow the table’s card faces and sprite, at the scale of a reading margin.
import { E } from '../../../apps/cloudforest/build/html.mjs';
import { T, fillMark } from '../../build/locales.mjs';
import { forest, printedCard, rankField } from '../../build/page-data.mjs';
import { use } from '../../build/drawings.mjs';
import { gameRuleSource } from './rule-fields.mjs';
import { suitWord } from '../../engine/deck/deck-vocabulary.mjs';
import { lastCardFace } from '../table/last-card-face.mjs';
import { card, serviceIcon } from '../table/card.mjs';
import { flashPoints } from '../../engine/games/game-flash.mjs';
import { GAME } from '../../engine/offer.mjs';
import { TILE_SIZE } from '../../../apps/cloudforest/components/shared/game-data/game-data.mjs';
import { collectFace } from '../table/collect-face.mjs';

const LAST_CARD = 'last-card';
const JOKER = 'joker';
const DRAW_FAN_SIZE = 3;
const BACKS = {
  hand: (game,book) => book.games[game].handSize ?? book.shared.handSize,
  draw: () => DRAW_FAN_SIZE,
};
// a played card in a rule line is a plain face, its suit and its rank, in every game
const FACES = { 'cone-four':['cone','4'], 'leaf-seven':['leaf','7'], 'acorn-seven':['acorn','7'] };
const FLASH_CARD = 'flash-card';
// the printed band a Flash card picture shows
const FLASH_EXAMPLE_BAND = 'middle';
const RUNG_BAR = 'rung-bar';
const SERVICE_LIST = 'list';
// a card drawn beside words is a picture, so its spoken name is left to the table
const SPOKEN_NAME = / role="img" aria-label="[^"]*"/;
const LIST_EXAMPLE_ICONS = 2;
const COUNTS = {jack:'jackSkipCount', queen:'queenExtraCount', king:'kingDrawCount'};
const MARKS = {
  empty:['rule-empty-card','rule-empty-card'],
};

// area, when given, is the question's area the card names at its foot, as the table's cards do
export function playFace(book,suit,rank,kind='number',showEffects=false,followMark=null,jokerPicture=book.shared.deck.jokerPictureIds[0],area=null) {
  const {deck} = book.shared;
  const rule = book.games[LAST_CARD];
  const artId = kind === JOKER ? jokerPicture : undefined;
  return lastCardFace({rank,kind,suit,artId,caption:area?.id}, {
    deck, rule, showEffects, followMark, decorative:true, word:T, suitWord, escape:E, areaName:area?.name,
    mark:(key,count) => {
      const field = COUNTS[kind];
      const source = count === undefined ? '' : ' ' + fillMark({count:gameRuleSource(LAST_CARD,field)});
      return ' data-label="' + key + '"' + source;
    },
    markRank:value => ' data-field="' + E(rankField(value)) + '"',
  });
}

// services as a list shows them: two AWS icons stand for the list, small enough to keep to the picture's column
function serviceList() {
  const tiles=[];
  const seen=new Set();
  for (const record of forest.cards) {
    if (tiles.length===LIST_EXAMPLE_ICONS) break;
    if (!record.hasServiceIcon || seen.has(record.service)) continue;
    seen.add(record.service);
    tiles.push(serviceIcon(forest.pages[record.id].service,TILE_SIZE,record.area));
  }
  if (tiles.length<LIST_EXAMPLE_ICONS) throw new Error('Collect rules: no '+LIST_EXAMPLE_ICONS+' services with an icon to draw');
  return '<span class="rule-service-list">'+tiles.join('')+'</span>';
}

// Collect's card as its table draws it: the service's icon at its foot; the first card with an icon stands for every service
export function collectCardFace(suit,rank,kind) {
  const example = forest.cards.find(record => record.hasServiceIcon);
  if (!example) throw new Error('Collect: no card with a service icon to draw');
  const named = forest.pages[example.id].service;
  const service = { service: named.name, tile: serviceIcon(named, TILE_SIZE, example.area) };
  return collectFace({ id: suit + rank, kind, rank, suit, service: example.service },
    { service, word: T, suitWord, escape: E, markRank: value => ' data-field="' + E(rankField(value)) + '"' }).replace(SPOKEN_NAME, '');
}

// Collect's joker as its table draws it
export function collectJokerFace(artId,book) {
  return collectFace({ id: artId, kind: JOKER, rank: book.shared.deck.rankKinds.joker[0], artId }, { word: T, suitWord, escape: E }).replace(SPOKEN_NAME, '');
}


// a Flash card as its board lays it: what it is worth in the corner, its creature, and no caption
function flashCardFace(book) {
  const record = forest.cards.find(entry => entry.band === FLASH_EXAMPLE_BAND);
  if (!record) throw new Error('Flash rules: no ' + FLASH_EXAMPLE_BAND + ' card to draw');
  return card(printedCard(record.id), { isCaptioned: false }).replace(/ data-id="[^"]*"/, '')
    .replace(/<b class="rk"[^>]*>[^<]*<\/b>/, '<b class="rk worth" data-label="deck.worth" data-label-fill=\'' +
      JSON.stringify({ n: { setting: gameRuleSource(GAME.flash, 'pointsByPrintedBand.' + FLASH_EXAMPLE_BAND).setting } }) + '\'>' +
      E(T('deck.worth', { n: flashPoints(record, book.games.flash) })) + '</b>');
}

// a fan of backs as wide as the picture column, whatever its count, each back a card's size
function backs(count) {
  return '<span class="rule-deck-example" style="--rule-backs:' + count + '">' + '<span class="cb"></span>'.repeat(count) + '</span>';
}

export function rulePicture(picture,game,book) {
  const {deck} = book.shared;
  if (Object.hasOwn(BACKS,picture)) return backs(BACKS[picture](game,book));
  if (Object.hasOwn(FACES,picture)) return playFace(book,...FACES[picture]);
  if (Object.hasOwn(MARKS,picture)) return use(...MARKS[picture]);
  if (picture === 'pile') {
    return playFace(book,JOKER,deck.rankKinds.joker[0],JOKER,false,deck.playSuits[0]);
  }
  // a list of services: two of their AWS icons
  if (picture === SERVICE_LIST) return serviceList();
  if (picture === FLASH_CARD) return flashCardFace(book);
  // the rung bar of a seat's plate, partly filled: the top is reached when it is full
  if (picture === RUNG_BAR) return '<span class="rule-rungs"><span></span></span>';
  throw new Error('Unknown rules picture ' + picture);
}
