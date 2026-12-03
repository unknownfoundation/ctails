// EDGE INJECT NAME COMMENT FLOW SHAPE MODULE DEAD
// Collect: a seat plays a card it does not need from its hand and answers it. A right answer sends the card to the pile and
// the seat takes the deck's top in its place; a wrong or late one leaves the card in the hand, to be asked again with
// another question. A seat finishes when its hand fills its list of services; a joker fills any one missing entry.
import {GAME} from './offer.mjs';
import {prepareCollect,collectIcons,collectQuestionFits} from './collect-supply.mjs';
import {clockwiseSeat,handZone} from './hands.mjs';
import {questionCandidates} from './question-ledger.mjs';
import {rankSeats} from './table-rank.mjs';

const COLLECT_STATE_KEYS=['aims'];
const CHOOSE='ready';
const QUESTION='question';
const JUDGED='judged';
const OWING='owing';
const JOKER='joker';
const LIST_MET='list-met';
const REFILL='refill';

const nextSeat=(table,seat=table.turnSeat)=>clockwiseSeat(table,seat,table.rules.shared.starterAdvance);

export function collectProgress(entries,places) {
  const available=[...places];
  const matched=entries.map(service=>{
    const index=available.findIndex(place=>place.service===service);
    if (index<0) return false;
    available.splice(index,1);
    return true;
  });
  let jokers=available.filter(place=>place.kind===JOKER).length;
  return matched.map(exact=>{
    if (exact || jokers===0) return exact;
    jokers--;
    return true;
  });
}

export function matchedEntries(table,seat) {
  return collectProgress(table.collect.aims[seat],table.zones[handZone(seat)].map(id=>table.cardPlaces[id]));
}

// Every card of the mover's hand can be played; the one played is the one the seat means to give up.
function playActions(table,{askable}) {
  const seat=table.turnSeat;
  return table.zones[handZone(seat)].filter(askable).map(id=>({type:'play',seat,id}));
}

// A card asks about another service in the selected areas; where none is free, any free question at its height will do,
// so a hand is never left without a card to play.
function collectQuestionOptions(table,id,bands) {
  const matches=questionCandidates(table.ledger,table.cardPlaces[id],{bands,accepts:collectQuestionFits});
  return matches.length ? matches : questionCandidates(table.ledger,table.cardPlaces[id],{bands,accepts:()=>true});
}

function dealCollect(table,play,admission) {
  const {seats,starter,rules}=table;
  const opening=admission.opening ?? {
    aims:Object.fromEntries(seats.map(({id},index)=>[id,admission.lists[index]])),
    hands:Object.fromEntries(seats.map(({id},index)=>[id,admission.recipe.hands[index].map(place=>place.id)])),
    stock:admission.recipe.stock.map(place=>place.id),
    places:[...admission.recipe.hands.flat(),...admission.recipe.stock],
    ledger:admission.ledger
  };
  const {aims,hands,stock,places,ledger}=opening;
  const physical=Object.fromEntries(places.map(place=>[place.id,place]));
  if (seats.some(({id})=>collectProgress(aims[id],hands[id].map(place=>physical[place])).every(Boolean))) {
    throw new Error('Collect opening has a completed list');
  }
  const owned=[...Object.values(hands).flat(),...stock];
  if (owned.length!==places.length || new Set(owned).size!==places.length ||
      owned.some(id=>!Object.hasOwn(physical,id)) ||
      seats.some(({id})=>hands[id].length!==rules.game.handSize)) throw new Error('Collect opening does not conserve its cards');
  table.collect={aims};
  table.cardPlaces=physical;
  table.ledger=ledger;
  table.zones=Object.fromEntries(Object.entries(hands).map(([id,places])=>[handZone(id),places]));
  table.zones.deck=[...stock];
  table.zones.pile=[];
  const first=seats.findIndex(({id})=>id===starter);
  const clockwise=[...seats.slice(first),...seats.slice(0,first)];
  for (let slot=0;slot<rules.game.handSize;slot++) {
    for (const {id:seat} of clockwise) play.emit('cardDealt',{id:hands[seat][slot],seat});
  }
  for (const {id:seat} of clockwise) play.emit('dealt',{seat,ids:hands[seat]});
}

export function collectStandings(table) {
  const {aims}=table.collect;
  return table.seats.map(({id:seat})=>{
    const matched=matchedEntries(table,seat);
    return {seat,keys:[matched.filter(Boolean).length],aimEntries:aims[seat],matchedEntries:matched};
  });
}

function validateCollect(table,{askable,offer}) {
  const {collect:state,question,phase,rules,zones,seats,turnSeat}=table;
  const seatIds=seats.map(({id})=>id);
  const {fixedListEntries,handSize,jokerCount,entryCopies,spareCardsPerSeat}=rules.game;
  const icons=new Set(collectIcons(offer.pool));
  const physical=Object.keys(table.cardPlaces);
  const placed=Object.values(zones).flat();
  const cardCount=seats.length*(fixedListEntries*entryCopies+spareCardsPerSeat)+jokerCount;
  const shortHand=seat=>phase===OWING && seat===turnSeat ? 1 : 0;
  if (!state || Object.keys(state).length!==COLLECT_STATE_KEYS.length || !Object.hasOwn(state,'aims') ||
      physical.length!==cardCount || placed.length!==physical.length || new Set(placed).size!==placed.length ||
      seatIds.some(seat=>!Array.isArray(state.aims[seat]) || state.aims[seat].length!==fixedListEntries ||
        state.aims[seat].some(service=>!icons.has(service)) ||
        zones[handZone(seat)]?.length!==handSize-shortHand(seat) ||
        matchedEntries(table,seat).every(Boolean) && !table.finishingRound?.reached.includes(seat))) return false;
  if (phase===CHOOSE) return question===null && playActions(table,{askable}).length>0;
  if (phase===OWING) return question===null && table.owed[turnSeat].some(debt=>debt.reason===REFILL);
  return Boolean(question) && zones[handZone(turnSeat)].includes(question.placeId);
}

export const collect=Object.freeze({
  id:GAME.collect,phases:[CHOOSE,QUESTION,'shown',JUDGED,OWING],endReasons:[LIST_MET,'decks-spent'],
  prepare:prepareCollect,deal:dealCollect,acceptsQuestion:collectQuestionFits,
  sources:playActions,questionFor:collectQuestionOptions,
  // a right answer gives the card up and owes the deck's top in its place; a miss keeps the card and burns the deck's top,
  // so the decks run out and the game ends even at a table that never answers right
  hit:(table,id,seat)=>[{kind:'giveUp',card:id,seat},{kind:'owe',seat,reason:REFILL,count:1}],
  miss:table=>[{kind:'discard',card:table.zones.deck[0]}],
  nextSeat,keepsOnRebuild:()=>[],
  wins:table=>[table.turnSeat].filter(seat=>matchedEntries(table,seat).every(Boolean)),
  rank:table=>rankSeats(table,seat=>matchedEntries(table,seat).filter(Boolean).length),
  validate:validateCollect
});
