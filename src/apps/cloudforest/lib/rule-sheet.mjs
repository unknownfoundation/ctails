// EDGE INVENT INJECT NAME COMMENT FLOW SHAPE ERROR ESCAPE MODULE DEAD
// The compact sections are the rule sheet's only source of structure.
const LAST_CARD_RULE_ID='last-card';
const NUMERIC_LINES = Object.freeze({
  [LAST_CARD_RULE_ID]:{
    wrongDrawCount:'last-card.draw',
    deckRebuildLimit:'last-card.decks',
    deckSize:'last-card.decks',
    'deckChoices[]':'last-card.decks',
    jackSkipCount:'last-card.jack',
    queenExtraCount:'last-card.queen',
    kingDrawCount:'last-card.king',
    aceReplaySeatCount:'last-card.ace',
    jokerCount:'last-card.joker'
  },
  ladder:{
    'heights[]':'ladder.height',
    base:'ladder.opening',
    deckRebuildLimit:'ladder.decks',
    deckSize:'ladder.decks',
    'deckChoices[]':'ladder.decks',
    numberWeight:'ladder.number',
    courtWeight:'ladder.court',
    aceWeight:'ladder.ace'
  },
  collect:{
    'deckChoices[]':'collect.end.decks',
    deckRebuildLimit:'collect.end.decks',
    handSize:'collect.game.opening',
    fixedListEntries:'collect.game.goal',
    'targetKitByType.simple':'collect.game.targets',
    'targetKitByType.middle':'collect.game.targets',
    'targetKitByType.hard':'collect.game.targets',
    entryCopies:'collect.game.targets',
    spareCardsPerSeat:'collect.game.targets',
    jokerCount:'collect.knowing.joker'
  },
  flash:{
    // a band's points are printed on its cards in the rules page's rows; the line that teaches them is the right answer's
    'pointsByPrintedBand.low':'flash.chooseCard',
    'pointsByPrintedBand.middle':'flash.chooseCard',
    'pointsByPrintedBand.court':'flash.chooseCard',
    'pointsByPrintedBand.ace':'flash.chooseCard',
    initialScore:'flash.chooseCard',
    scoreFloor:'flash.chooseCard',
    hardPlacesPerBoard:'flash.board',
    'boardSizeBySeats.forSeats1':'flash.board',
    'boardSizeBySeats.forSeats2':'flash.board',
    'boardSizeBySeats.forSeats3':'flash.board',
    'boardSizeBySeats.forSeats4':'flash.board',
    'boardCountBySeats.forSeats1':'flash.board',
    'boardCountBySeats.forSeats2':'flash.board',
    'boardCountBySeats.forSeats3':'flash.board',
    'boardCountBySeats.forSeats4':'flash.board'
  }
});

export function ruleSheetProblems(words) {
  return words === undefined ? [] : ['locales/rules.json#sheet: the rules use compact sections only'];
}

export function numericRuleLine(game,path) {
  if (!Object.hasOwn(NUMERIC_LINES,game)) return null;
  const lines=NUMERIC_LINES[game];
  return Object.hasOwn(lines,path) ? lines[path] : null;
}
