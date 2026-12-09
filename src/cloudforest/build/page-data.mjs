// Page projections of the validated Forest content.
import { buildAddress } from '../../family/lib/addresses.mjs';
import { readForest, CARDS, rankOf } from './content.mjs';
import { requireWrongChoices } from '../../apps/cloudforest/lib/draw-cards.mjs';
import { effectiveRules } from './rules.mjs';
import { cardSuit } from '../engine/deck/deck-vocabulary.mjs';
import { CONFIG, DECK } from './config.mjs';

export const forest = readForest();
export const { areaNames } = forest;
export const ruleBook = effectiveRules(forest.rules);
for (const card of forest.cards) requireWrongChoices(card,ruleBook.shared.wrongChoiceCount);
const byId = new Map(forest.cards.map(card => [card.id, card]));
const artwork = new Map(CARDS.sheet.map(slot => [slot.suit + slot.rank, slot.art]));
const ranks = new Map(DECK.ranks.map(rank => [rank.rank, rank]));

export function printedRank(rank) {
  const definition = ranks.get(rank);
  if (!definition) throw new Error('Missing Forest rank in config/deck.json: ' + rank);
  return {...rankOf.get(rank),...definition};
}

export function printedCard(id, authoredSuit) {
  const play = byId.get(id);
  if (!play) throw new Error('Missing Forest review card ' + id);
  const page = forest.pages[id];
  if (!page) throw new Error('Missing Forest page for ' + id);
  const suit = authoredSuit ?? cardSuit(play);
  const art = artwork.get(suit + play.rank);
  if (!art) throw new Error('Missing Forest artwork for ' + suit + ' ' + play.rank + ' (' + id + ')');
  return { ...play, ...printedRank(play.rank), suit, art, page };
}

const rankFields = new Map(forest.rules.rank_bands.flatMap(({band,ranks}) => ranks.map((rank,i) =>
  [rank,'cloudforest/rules.json#rank_bands[band=' + band + '].ranks[' + i + ']'])));
export function rankField(rank) {
  if (!rankFields.has(rank)) throw new Error('Rules book rank bands are missing rank ' + rank);
  return rankFields.get(rank);
}
export const soupCardAddress = ({area,service}, pointer = null) => buildAddress({
  page:'cloudsoup/' + area + '/' + service + '/index.html', from:'cloudforest/index.html', anchor:pointer
});

function findLongestFace(text) {
  let longest = {id:null,length:0};
  for (const {id} of forest.cards) {
    const length = [...(text(forest.pages[id]) ?? '')].length;
    if (length > longest.length) longest = {id,length};
  }
  if (longest.id === null) throw new Error('The Forest deck has no text for a longest-face review');
  return longest.id;
}

export const faceIds = {...CONFIG.cardReviews.faces,
  clue:findLongestFace(page=>page.prompt.clue),explanation:findLongestFace(page=>page.explanation)};

// The visible hands and pile in the two-seat Last card drawing use the existing table positions.
const handFaces = new Map(CONFIG.cardReviews.hand.map(({slot,id}) => [slot,id]));
export function handFace(slot, written) {
  const id = faceIds[slot.play] ?? handFaces.get(slot.card) ?? forest.cards.find(c => cardSuit(c) === written.suit && c.rank === written.rank)?.id;
  return id ? printedCard(id) : null;
}
