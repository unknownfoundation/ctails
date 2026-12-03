// EDGE INJECT NAME COMMENT FLOW SHAPE MODULE DEAD
import {cardPlace} from './card-places.mjs';
import {shuffleCards} from './draw-cards.mjs';
import {independentQuestions} from './ranked-supply.mjs';
import {admitQuestions} from './question-ledger.mjs';
const COLLECT_JOKER_RANK='joker';
const COLLECT_HARD='hard';
// how many shuffles a deal may take to open with no list already filled
const COLLECT_DEAL_ATTEMPTS=64;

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
function deckCards({lists,spares,rule}) {
  const types=entryTypes(rule);
  const listed=lists.flatMap(list=>list.flatMap((service,entry)=>
    Array.from({length:rule.entryCopies},()=>({service,type:types[entry]}))));
  const spare=Array.from({length:lists.length*rule.spareCardsPerSeat},(_,index)=>({service:spares[index%spares.length],type:types[index%types.length]}));
  return [...listed,...spare];
}

// The whole deck is shuffled and every seat is dealt its hand from the top, at random. A hand that would open with its list
// already filled is dealt again from a new shuffle; where the selected services are too few for any deal to avoid it, cards
// of that hand lose their service until it is not, so no seat starts finished.
function physicalRecipe({lists,spares,rule,deck,random}) {
  const jokers=deck.jokerPictureIds.slice(0,rule.jokerCount).map(artId=>({type:COLLECT_HARD,artId}));
  const ranks=Object.entries(deck.rankKinds).filter(([kind])=>kind!==COLLECT_JOKER_RANK);
  let nextIndex=0;
  function print({service,type,artId}) {
    const id='place-'+nextIndex++;
    if (artId) return cardPlace({id,rank:deck.rankKinds.joker[0],artId},deck);
    const choices=ranks.filter(([kind])=>deck.difficultyByKind[kind]===type).flatMap(([,values])=>values);
    const rank=choices[Math.floor(random()*choices.length)];
    const suit=deck.playSuits[Math.floor(random()*deck.playSuits.length)];
    return cardPlace({id,...(service && {service}),rank,suit},deck);
  }
  const cards=[...deckCards({lists,spares,rule}),...jokers];
  const deal=shuffled=>lists.map((_,seat)=>shuffled.slice(seat*rule.handSize,(seat+1)*rule.handSize));
  const isFilled=(hand,list)=>{
    const jokersHeld=hand.filter(card=>card.artId).length;
    const missing=list.filter((service,index)=>list.indexOf(service)===index)
      .reduce((sum,service)=>sum+Math.max(0,list.filter(entry=>entry===service).length-hand.filter(card=>card.service===service).length),0);
    return missing<=jokersHeld;
  };
  let shuffled=shuffleCards(cards,random);
  for (let attempt=1;attempt<COLLECT_DEAL_ATTEMPTS && deal(shuffled).some((hand,seat)=>isFilled(hand,lists[seat]));attempt++) {
    shuffled=shuffleCards(cards,random);
  }
  const hands=deal(shuffled).map((dealt,seat)=>{
    let hand=dealt;
    while (isFilled(hand,lists[seat])) {
      const index=hand.findIndex(card=>!card.artId && lists[seat].includes(card.service));
      if (index<0) throw new Error('Collect: a hand of jokers alone fills its list');
      hand=hand.map((card,slot)=>slot===index ? {type:card.type} : card);
    }
    return hand;
  });
  const stock=shuffled.slice(lists.length*rule.handSize);
  return {hands:hands.map(hand=>hand.map(print)),stock:stock.map(print)};
}

export function prepareCollect({questions,seats,rule,deck,random,answered}) {
  const selected=independentQuestions(questions,random,answered);
  const icons=shuffleCards(collectIcons(questions),random);
  if (!icons.length) throw new Error('Collect needs a service with an icon');
  // each list holds different services while the selected areas have enough of them; a small selection repeats them
  const entries=rule.fixedListEntries;
  const lists=Array.from({length:seats},(_,seat)=>Array.from({length:entries},(_,entry)=>icons[(seat*entries+entry)%icons.length]));
  const listed=new Set(lists.flat());
  // a spare card shows a service on no list where the selected areas have one, and no service where they have none
  const spares=icons.filter(service=>!listed.has(service));
  const recipe=physicalRecipe({lists,spares:spares.length ? spares : [undefined],rule,deck,random});
  const ledger=admitQuestions(selected.map(({id,area,band,service,rests_on})=>({id,area,band,service,rests_on})));
  return {recipe,lists,ledger};
}
