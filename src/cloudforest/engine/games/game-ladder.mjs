// The rung changes when the verdict is given and stays within the chosen height.
import {STATE_QUESTION,VERDICT_RIGHT,VERDICT_WRONG} from '../../../apps/cloudforest/consts/states.mjs';
import {GAME} from '../offer.mjs';
import {prepareRankedGame} from '../questions/ranked-supply.mjs';
import {rankSeats} from '../table-rank.mjs';
import {clockwiseSeat} from '../hands.mjs';

const LADDER_SIMPLE_TYPE='simple';
const LADDER_MIDDLE_TYPE='middle';
const NEXT_SEAT = 1;

export function ladderWeight(place,rule) {
  switch (place.type) {
    case LADDER_SIMPLE_TYPE: return rule.numberWeight;
    case LADDER_MIDDLE_TYPE: return rule.courtWeight;
    case 'hard': return rule.aceWeight;
    default: throw new Error('Invalid Ladder card type '+place.type);
  }
}

function initialRungs(seats,base) {
  return Object.fromEntries(seats.map(({id})=>[id,base]));
}

function rungAfterAnswer(before,weight,outcome,base,top) {
  return outcome===VERDICT_RIGHT ? Math.min(top,before+weight) : Math.max(base,before-weight);
}


function rungStep(table,id,seat,outcome) {
  const rule=table.rules.game;
  const before=table.ladder.rungs[seat];
  const after=rungAfterAnswer(before,ladderWeight(table.cardPlaces[id],rule),outcome,rule.base,rule.base+table.height);
  return [{kind:'rung',seat,delta:after-before}];
}

export const ladder=Object.freeze({
  id:GAME.ladder,phases:['choose',STATE_QUESTION,'shown','judged'],endReasons:['top','decks-spent'],
  prepare:prepareRankedGame,
  deal(table,play){
    table.ladder={rungs:initialRungs(table.seats,table.rules.game.base),rungsBeforeRetained:initialRungs(table.seats,table.rules.game.base)};
    play.dealRankedDeck();
  },
  fits:()=>true, keepsOnRebuild:()=>[],
  hit:(table,id,seat)=>rungStep(table,id,seat,VERDICT_RIGHT),
  miss:(table,id,seat)=>rungStep(table,id,seat,VERDICT_WRONG),
  nextSeat:(table,seat)=>clockwiseSeat(table,seat,NEXT_SEAT),
  wins:table=>table.ladder.rungs[table.turnSeat]===table.rules.game.base+table.height?[table.turnSeat]:[],
  rank:table=>rankSeats(table,seat=>table.ladder.rungs[seat]),
  retainVerdictTotals(table,retired){
    for(const {seat,delta} of retired) table.ladder.rungsBeforeRetained[seat]+=delta;
  },
  validate(table){
    const state=table.ladder, rule=table.rules.game, top=rule.base+table.height;
    const rungs={...state?.rungsBeforeRetained};
    if(!state?.rungs || Object.keys(state).length!==2 || [state.rungs,rungs].some(values=>Object.keys(values).length!==table.seats.length ||
      table.seats.some(({id})=>!Number.isInteger(values[id])||values[id]<rule.base||values[id]>top))) return false;
    if(!table.ledger.discarded && Object.values(rungs).some(value=>value!==rule.base)) return false;
    for(const {seat,placeId,delta,outcome} of table.results){
      const after=rungAfterAnswer(rungs[seat],ladderWeight(table.cardPlaces[placeId],rule),outcome,rule.base,top);
      if(after-rungs[seat]!==delta) return false;
      rungs[seat]=after;
    }
    return table.seats.every(({id})=>state.rungs[id]===rungs[id]);
  }
});
