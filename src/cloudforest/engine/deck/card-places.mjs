// A physical place can change hands without carrying the question last played there.
import { handReceipts } from '../../../apps/cloudforest/lib/draw-cards.mjs';

const JOKER_KIND='joker';
const NUMBER_KIND='number';
const ACE_KIND='ace';
const COURT_BAND='court';

export function cardPlace(place,deck) {
  const kind = Object.entries(deck.rankKinds).find(([,ranks])=>ranks.includes(place.rank))?.[0];
  if (!kind) throw new Error('Unknown place rank: '+place.rank);
  const {suit,artId,...physical}=place;
  const type=deck.difficultyByKind[kind];
  if (kind===JOKER_KIND) {
    const picture=artId ?? deck.jokerPictureIds[0];
    if (!deck.jokerPictureIds.includes(picture)) throw new Error('Unknown joker picture: '+picture);
    return {...physical,kind,type,artId:picture};
  }
  if (suit!==undefined && !deck.playSuits.includes(suit)) throw new Error('Unknown place suit: '+suit);
  const printedBand=kind===NUMBER_KIND ? Object.entries(deck.numberPrintBands).find(([,ranks])=>ranks.includes(place.rank))?.[0]
    : kind===ACE_KIND ? ACE_KIND : COURT_BAND;
  if (!printedBand) throw new Error('No printed band for rank '+place.rank);
  return {...physical,kind,type,printedBand,...(suit!==undefined && {suit})};
}

// A skipped face remains in place for the next seat or the first draw.
export function takeOpeningCard(stock, allows) {
  const index=allows ? stock.findIndex(allows) : 0;
  if (index<0 || index>=stock.length) throw new Error('Opening hand lacks eligible cards');
  return stock.splice(index,1)[0];
}

export function dealOpeningHands({stock,seats,starter,handSize,allows}) {
  const first=seats.indexOf(starter);
  if (first<0 || stock.length<handSize*seats.length) throw new Error('Opening hands lack a starter or stock');
  const order=[...seats.slice(first),...seats.slice(0,first)];
  const deck=[...stock];
  const receipts=handReceipts(order,handSize,()=>takeOpeningCard(deck,allows)).map(({id,seat})=>({placeId:id,seat}));
  const hands=Object.fromEntries(seats.map(seat=>[seat,[]]));
  for (const {placeId,seat} of receipts) hands[seat].push(placeId);
  return {hands,receipts,stock:deck};
}
