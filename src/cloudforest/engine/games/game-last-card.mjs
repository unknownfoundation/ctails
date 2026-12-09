// Suit and rank follow the last effective face, even when a missed court covers it.
import {STATE_QUESTION,VERDICT_RIGHT} from '../../../apps/cloudforest/consts/states.mjs';
import {LAST_CARD_JOKER,LAST_CARD_QUEEN} from './last-card-effect.mjs';
import {GAME} from '../offer.mjs';
import {prepareRankedGame} from '../questions/ranked-supply.mjs';
import {rankSeats} from '../table-rank.mjs';
import {clockwiseSeat,handZone} from '../hands.mjs';
const LAST_CARD_STATE_KEYS=['followSuit', 'followCard', 'direction', 'pending'];


function followingSeat(table,seat,steps=table.rules.shared.starterAdvance) {
  return clockwiseSeat(table,seat,steps*table.lastCard.direction+table.seats.length);
}

function lastCardFit(table,id) {
  const face=table.cardPlaces[id];
  const {followSuit,followCard}=table.lastCard;
  return followSuit===null || face.kind===LAST_CARD_JOKER || face.suit===followSuit ||
    face.rank===table.cardPlaces[followCard]?.rank;
}

function rightPlay(table,id,seat) {
  const {kind,suit}=table.cardPlaces[id];
  const rules=table.rules.game;
  const steps=kind===LAST_CARD_JOKER?[]:[{kind:'follow',suit,card:id}];
  const remaining=table.zones[handZone(seat)].length;
  if(kind==='jack') steps.push({kind:'nextSeat',seat:followingSeat(table,seat,table.rules.shared.starterAdvance+rules.jackSkipCount)});
  if(kind===LAST_CARD_QUEEN && remaining) steps.push({kind:'choice',of:'drop',count:rules.queenExtraCount});
  if(kind==='king') steps.push({kind:'owe',seat:followingSeat(table,seat),reason:'king',count:rules.kingDrawCount});
  if(kind==='ace'){
    steps.push({kind:'reverse'});
    if(table.seats.length===rules.aceReplaySeatCount) steps.push({kind:'nextSeat',seat});
  }
  if(kind===LAST_CARD_JOKER && remaining) steps.push({kind:'choice',of:'suit',count:1});
  return steps;
}

function missedPlay(table,id,seat) {
  const {kind,suit}=table.cardPlaces[id];
  const {wrongDrawCount,kingDrawCount}=table.rules.game;
  const steps=[{kind:'owe',seat,reason:kind==='king'?'king':'penalty',count:kind==='king'?kingDrawCount:wrongDrawCount}];
  if(kind==='number' || kind!==LAST_CARD_JOKER && table.lastCard.followSuit===null) steps.push({kind:'follow',suit,card:id});
  return steps;
}

export const lastCardGame=Object.freeze({
  id:GAME.lastCard,phases:['choose',STATE_QUESTION,'shown','judged','owing','remove','suit'],endReasons:['empty-hand','decks-spent'],
  prepare:prepareRankedGame,
  deal(table,play){
    table.lastCard={followSuit:null,followCard:null,direction:1,pending:null};
    play.dealRankedDeck();
  },
  fits:lastCardFit,hit:rightPlay,miss:missedPlay,nextSeat:followingSeat,
  resolve(table,choice,value){
    if(choice==='drop') return [{kind:'drop',card:value}];
    if(choice==='suit') return [{kind:'follow',suit:value,card:table.lastCard.pending.id}];
    throw new Error('Unknown Last card choice '+choice);
  },
  keepsOnRebuild(table){
    const {followCard,pending}=table.lastCard;
    const kept=followCard?[followCard]:[];
    if(pending && pending.id!==followCard) kept.push(pending.id);
    return kept;
  },
  wins:table=>table.zones[handZone(table.turnSeat)].length?[]:[table.turnSeat],
  rank:table=>rankSeats(table,seat=>table.answerCounts[seat].rightAnswers),
  validate(table){
    const state=table.lastCard;
    if(!state || Object.keys(state).length!==LAST_CARD_STATE_KEYS.length || !LAST_CARD_STATE_KEYS.every(key=>Object.hasOwn(state,key)) || ![1,-1].includes(state.direction) || (state.followSuit===null)!==(state.followCard===null)) return false;
    if(state.followCard!==null && (!table.zones.pile.includes(state.followCard) || !table.rules.shared.deck.playSuits.includes(state.followSuit))) return false;
    if(table.seats.some(({id})=>!table.zones[handZone(id)].length && id!==table.turnSeat && !table.finishingRound?.reached.includes(id))) return false;
    if(state.followCard===null && table.zones.pile.some(id=>table.cardPlaces[id].kind!==LAST_CARD_JOKER &&
      !(table.question && !table.question.judged && table.question.placeId===id))) return false;
    if(!table.askedThisTurn) return state.pending===null;
    const pending=state.pending, last=table.ledger.attempts.at(-1);
    if(!pending || Object.keys(pending).length!==2 || last?.seat!==table.turnSeat || pending.id!==last?.placeId || !table.zones.pile.includes(pending.id)) return false;
    if(table.phase==='remove' || table.phase==='suit'){
      if(last.outcome!==VERDICT_RIGHT||!table.zones[handZone(table.turnSeat)].length ||
        table.cardPlaces[pending.id].kind!==(table.phase==='remove'?LAST_CARD_QUEEN:LAST_CARD_JOKER)) return false;
    }
    return table.phase==='remove'?Number.isInteger(pending.dropsLeft)&&pending.dropsLeft>=1&&pending.dropsLeft<=table.rules.game.queenExtraCount:pending.dropsLeft===0;
  }
});
