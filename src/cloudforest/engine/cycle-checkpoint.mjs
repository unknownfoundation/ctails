// A checkpoint may only rest where the engine can accept the next press.
import {OPEN_QUESTION_PHASE} from './questions/question-ledger.mjs';
import {GAME} from './offer.mjs';
import {JOKER_KIND_ID} from './deck/deck-vocabulary.mjs';
import {handZone} from './hands.mjs';

export function validCycleCheckpoint(t,rule){
  const currentKey=rule.id===GAME.lastCard?'lastCard':rule.id;
  if(!t[currentKey] || ['lastCard',GAME.ladder,GAME.collect,GAME.flash].some(key=>key!==currentKey && Object.hasOwn(t,key))) return false;
  const seats=t.seats.map(({id})=>id);
  const hands=seats.map(handZone);
  const zones=['deck','pile',...hands];
  const whole=value=>Number.isSafeInteger(value)&&value>=0;
  if(Object.keys(t.zones).length!==zones.length || !zones.every(name=>Array.isArray(t.zones[name])) ||
    !whole(t.takenThisTurn)||!whole(t.rebuilds)||t.rebuilds>=t.rules.game.deckRebuildLimit ||
    ['stock','deckNote'].some(key=>Object.hasOwn(t,key)) || typeof t.askedThisTurn!=='boolean') return false;
  const asks=[OPEN_QUESTION_PHASE,'shown','judged'].includes(t.phase);
  if(Boolean(t.question)!==asks || (asks && (t.question.seats?.[0]!==t.turnSeat ||
    t.question.revealed!==(t.phase!==OPEN_QUESTION_PHASE)||t.question.judged!==(t.phase==='judged'))) ||
    t.askedThisTurn!==(asks || ['suit','remove'].includes(t.phase) ||
      t.phase==='owing' && (Boolean(t.lastCard?.pending)||Boolean(t.collect)))) return false;
  const owed=t.owed;
  if(!owed || Object.keys(owed).length!==seats.length ||
    seats.some(seat=>!Array.isArray(owed[seat]) || owed[seat].some(take=>
      !take || Object.keys(take).length!==2 || !whole(take.count) || !take.count ||
      !(t.lastCard && (take.reason==='king' || take.reason==='penalty' && seat===t.turnSeat) ||
        t.collect && take.reason==='refill' && seat===t.turnSeat)))) return false;
  if(Boolean(owed[t.turnSeat].length)!==(t.phase==='owing')) return false;
  if(!t.zones.deck.length && (t.collect || t.phase==='owing' || t.phase==='choose' &&
    !t.zones[handZone(t.turnSeat)].some(id=>rule.fits(t,id)))) return false;
  if(!t.cardQuestions || typeof t.cardQuestions!=='object' || Array.isArray(t.cardQuestions)) return false;
  if(!t.collect){
    const cards=Object.values(t.cardPlaces);
    const faces=cards.filter(face=>face.kind!==JOKER_KIND_ID);
    const handCards=hands.flatMap(name=>t.zones[name]);
    if(faces.length!==t.rules.game.deckSize || faces.some(face=>!face.suit) ||
      new Set(faces.map(face=>face.rank+'-'+face.suit)).size!==faces.length ||
      Object.keys(t.cardQuestions).length!==handCards.length ||
      handCards.some(id=>!Object.hasOwn(t.ledger.questions,t.cardQuestions[id])) ||
      asks && (t.question.owner!=='pile'||t.question.placeId!==t.zones.pile.at(-1))) return false;
  } else if(Object.keys(t.cardQuestions).length) return false;
  if(t.finishingRound!==null){
    const {reached,toPlay}=t.finishingRound??{};
    if(!Array.isArray(reached)||!reached.length||!Array.isArray(toPlay)) return false;
    const ids=[...reached,...toPlay];
    if(new Set(ids).size!==ids.length || ids.some(id=>!seats.includes(id)) ||
      !toPlay.length || seats.some(id=>!toPlay.includes(id)&&owed[id].length)) return false;
    const first=seats.indexOf(t.starter);
    const ordered=[...seats.slice(first),...seats.slice(0,first)];
    if(toPlay[0]!==t.turnSeat) return false;
    const remaining=ordered.slice(ordered.indexOf(t.turnSeat)).filter(id=>!reached.includes(id));
    if(remaining.length!==toPlay.length || remaining.some((id,i)=>id!==toPlay[i])) return false;
  }
  return true;
}
