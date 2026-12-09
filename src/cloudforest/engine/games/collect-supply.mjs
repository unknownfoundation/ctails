// EDGE INJECT NAME COMMENT FLOW SHAPE MODULE DEAD
import {cardPlace,takeOpeningCard} from '../deck/card-places.mjs';
import {shuffleCards} from '../../../apps/cloudforest/lib/draw-cards.mjs';
import {independentQuestions} from '../questions/ranked-supply.mjs';
import {admitQuestions} from '../questions/question-ledger.mjs';
const COLLECT_JOKER_RANK='joker';
const COLLECT_HARD='hard';

export function collectListRule(rule,count) {
  if (!rule.listKits) return rule;
  const {defaultListEntries,unit,...settings}=rule;
  const {services,...kit}=rule.listKits.find(row=>row.services===count);
  return Object.fromEntries(Object.entries(settings).flatMap(([key,value])=>key==='listKits'
    ? [['fixedListEntries',services],['targetKitByType',kit]]
    : [[key,value]]));
}

export const collectQuestionFits=(question,place)=>place.service===undefined || question.service!==place.service;

export function collectIcons(questions) {
  return [...new Set(questions.filter(question=>question.hasServiceIcon).map(question=>question.service))].sort();
}

// the type of each entry of a list, in the order the kit names them: the simple entries first, then middle, then hard
function entryTypes(rule) {
  return Object.entries(rule.targetKitByType).flatMap(([type,count])=>Array(count).fill(type));
}

// Every entry of every list stands in the deck in entryCopies cards; beside them each seat brings spareCardsPerSeat cards
// of services on no list, so a seat's own cards stay a like share of the deck however many seats play.
function deckCards({lists,spares,spareCount,rule}) {
  const types=entryTypes(rule);
  const listed=lists.flatMap(list=>list.flatMap((service,entry)=>
    Array.from({length:rule.entryCopies},()=>({service,type:types[entry]}))));
  const spare=Array.from({length:spareCount},(_,index)=>({service:spares[index%spares.length],type:types[index%types.length]}));
  return [...listed,...spare];
}

function openingNeedsMoreSpares(rule,lists) {
  const entries=lists.flat();
  const spares=lists.length*rule.spareCardsPerSeat;
  // Every earlier hand can take from this seat's eligible cards. The deal must work in any shuffled order.
  return rule.restrictOpeningHand && lists.some((list,seat)=>{
    const otherCards=entries.filter(service=>!list.includes(service)).length*rule.entryCopies;
    return spares+otherCards<(seat+1)*rule.handSize;
  });
}

// Shuffling changes the names on the lists and spares, while every seat keeps the same eligibility counts.
export function collectOpeningSupply({icons,seats,entries,rule}) {
  if (icons.length<entries) return null;
  const lists=Array.from({length:seats},(_,seat)=>Array.from({length:entries},(_,entry)=>icons[(seat*entries+entry)%icons.length]));
  const spares=icons.filter(service=>!lists.some(list=>list.includes(service)));
  return {lists,spares,needsMoreSpares:openingNeedsMoreSpares(rule,lists)};
}

function savedSpareCount(rule,seats) {
  return seats*Math.max(rule.spareCardsPerSeat,rule.handSize);
}

export function collectDeckCounts(rule,lists) {
  const entries=lists.flat();
  const listed=entries.length*rule.entryCopies+rule.jokerCount;
  const count=listed+lists.length*rule.spareCardsPerSeat;
  // Old saves can hold a whole spare hand per seat. Their cards stay in play until the game ends.
  if (!rule.restrictOpeningHand || new Set(entries).size===entries.length) return [count];
  const savedCount=listed+savedSpareCount(rule,lists.length);
  return openingNeedsMoreSpares(rule,lists) ? [savedCount] : [count,savedCount];
}

function physicalRecipe({lists,spares,spareCount,rule,deck,random}) {
  const jokers=deck.jokerPictureIds.slice(0,rule.jokerCount).map(artId=>({type:COLLECT_HARD,artId}));
  const ranks=Object.entries(deck.rankKinds).filter(([kind])=>kind!==COLLECT_JOKER_RANK);
  function print({service,type,artId},index) {
    const id='place-'+index;
    if (artId) return cardPlace({id,rank:deck.rankKinds.joker[0],artId},deck);
    const choices=ranks.filter(([kind])=>deck.difficultyByKind[kind]===type).flatMap(([,values])=>values);
    const rank=choices[Math.floor(random()*choices.length)];
    const suit=deck.playSuits[Math.floor(random()*deck.playSuits.length)];
    return cardPlace({id,...(service && {service}),rank,suit},deck);
  }
  const stock=shuffleCards([...deckCards({lists,spares,spareCount,rule}),...jokers],random).map(print);
  const hands=lists.map(list=>{
    const allows=rule.restrictOpeningHand ? place=>place.kind!==COLLECT_JOKER_RANK && !list.includes(place.service) : null;
    return Array.from({length:rule.handSize},()=>takeOpeningCard(stock,allows));
  });
  return {hands,stock};
}

export function prepareCollect({questions,seats,rule,deck,random,answered,replaying}) {
  const selected=independentQuestions(questions,random,answered);
  const icons=shuffleCards(collectIcons(questions),random);
  const supply=collectOpeningSupply({icons,seats,entries:rule.fixedListEntries,rule});
  if (!supply || (supply.needsMoreSpares && !replaying)) return null;
  const {lists,spares,needsMoreSpares}=supply;
  const spareCount=needsMoreSpares ? savedSpareCount(rule,seats) : seats*rule.spareCardsPerSeat;
  // A spare shows a service on no list if the selected areas have one.
  const recipe=physicalRecipe({lists,spares:spares.length ? spares : [undefined],spareCount,rule,deck,random});
  const ledger=admitQuestions(selected.map(({id,area,band,service,rests_on})=>({id,area,band,service,rests_on})));
  return {recipe,lists,ledger};
}
