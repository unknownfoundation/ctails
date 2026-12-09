// EDGE INVENT INJECT NAME COMMENT FLOW SHAPE ERROR ESCAPE MODULE DEAD
// The built table reads the checked game offers and deals cards from these deferred area parts.
import { forest, printedCard, ruleBook, soupCardAddress } from '../../../../../cloudforest/build/page-data.mjs';
import { card as smallCard, serviceIcon } from '../../../../../cloudforest/views/table/card.mjs';
import { CONFIG, TABLE_LAYOUT } from '../../../../../cloudforest/build/config.mjs';
import { ANIMALS, OWL_BOARD_LINES, TYPING } from '../../../../../cloudforest/build/content.mjs';
import { rulesFile } from '../../../../../cloudforest/views/rules/rules.mjs';

export const TILE_SIZE = 24;
const serviceNames = new Map(forest.cards.map(card => [card.service,forest.pages[card.id].service.name]));

export const areaCards = cards => cards.map(record => {
  const printed = {...printedCard(record.id,record.suit),kind:record.kind};
  const { prompt, explanation, quote, service, thread } = printed.page;
  const source = quote?.page_address ?? thread.flatMap(row => row.pages)[0];
  if (!source) throw new Error('No AWS page for ' + record.id);
  // Public deck parts have a fixed field order, independent of the JSON file's key order.
  const {id, area, service:serviceId, topic, family, kind, rank, band, creature, height,
    hasClue, stripHidden, hasServiceIcon, rests_on, right, wrong} = record;
  const soup = [...new Map(thread.map(({card,pointer}) => {
    const name = serviceNames.get(card.service);
    if (!name) throw new Error('No name for supporting service ' + card.service);
    return [soupCardAddress(card,pointer),name];
  }))];
  return {id, area, service:serviceId, topic, family, kind, suit:printed.suit, rank, band, creature, height,
    ...(record.ace_reason === null ? {} : {ace_reason:record.ace_reason}),
    hasClue, stripHidden, ...(hasServiceIcon && {hasServiceIcon}), rests_on, right, wrong,
    choiceVersion:record.choiceVersion, choiceLabels:record.choiceLabels,
    face:smallCard(printed), print:printed.print, page:{
    prompt, explanation,
    service:service.name, tile:serviceIcon(service,TILE_SIZE,area),
    soup:soup.map(([address]) => address), soupNames:soup.map(([,name]) => name), sources:[source]
  }};
});

// the settings' comments are for the person editing the file; the page needs the numbers alone
function withoutComments({ comments, ...settings }) {
  return settings;
}

function data() {
  const offers = Object.fromEntries(Object.entries(ruleBook.games).map(([id,rule]) => {
    const { dataGame, ...offer } = rule;
    return [id, offer];
  }));
  const {shared} = ruleBook;
  const layout=withoutComments(TABLE_LAYOUT);
  // each game's Rules control leads to that game's rules page
  const rulesPages = Object.fromEntries(CONFIG.games.map(game => [game, rulesFile(game)]));
  return { games:CONFIG.games, rulesPages, offers, fingerprint:forest.fingerprint, shared, owlBoardLines: OWL_BOARD_LINES, animals: ANIMALS, typing: TYPING,
    pauseOwlLookMs:CONFIG.pauseOwlLookMs,
    layout };
}

export default () => `<script type="application/json" id="game-data">${JSON.stringify(data()).replaceAll('<', '\\u003c')}</script>
`;
