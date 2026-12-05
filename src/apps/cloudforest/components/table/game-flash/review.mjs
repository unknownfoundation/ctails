// Registered Flash scenes play legal picks on the same seeded opening board.
import { VERDICT_RIGHT, VERDICT_WRONG } from '../../../consts/states.mjs';
import {endOutcomes} from '../../../build/end-reviews.mjs';
import {scoreBands} from '../../../build/scripted-end.mjs';
import {ANSWERS_ALOUD} from '../../../consts/seats.mjs';
import {flash,flashPoints,flashQuestionForSlot} from '../../../lib/game-flash.mjs';
import {COVER_STATES,reviewPosition} from '../../../build/review-position.mjs';
import {forest} from '../../../build/page-data.mjs';

const BOARD_SEED=2037;

export function flashReview(params,{pages=forest.pages}={}) {
  const state=params.get('state') ?? 'pick';
  const reviewParams=new URLSearchParams(params);
  // Existing review addresses depict the spoken question, independently of setup's default.
  if (!reviewParams.has('answers')) reviewParams.set('answers',ANSWERS_ALOUD);
  const position=reviewPosition(flash,reviewParams,{seed:BOARD_SEED});
  const {move,answer}=position;
  if (params.get('screen')==='end') {
    if(params.has('end') || params.has('outcome')) return flashEnding(position,params);
    while (!position.table.endReason) {
      move('choose');
      answer(VERDICT_RIGHT);
      move('next');
    }
    return position.table;
  }
  if (state==='board-two') {
    const {length}=position.table.zones.laid;
    for (let turn=0;turn<length;turn++) {
      move('choose');
      answer(VERDICT_RIGHT);
      move('next');
    }
    return position.table;
  }
  if (state==='pick') return position.table;
  const {flash:{index, questions},pool,zones}=position.table;
  const cards=new Map(forest.cards.map(card=>[card.id,card]));
  const card=id=>cards.get(id);
  const clueLength=id=>{
    const slot=zones.laid.indexOf(id);
    const question=flashQuestionForSlot({board:index,questions,capacity:pool.length,slot,used:new Set(),card});
    return pages[question].prompt.clue?.length ?? 0;
  };
  const byClue=position.actions('choose').map(action=>action.id).sort((a,b)=>clueLength(b)-clueLength(a));
  if (!byClue.length) throw new Error('Flash review has no matching question for ' + params);
  move('choose',{id:byClue[0]});
  if (state==='signal30') return position.firstWarning();
  if (COVER_STATES.includes(state)) return position.cover(state);
  if (state==='late') answer('late');
  if (state==='shown') move('show');
  if (state==='marked') answer(VERDICT_RIGHT);
  return position.table;
}

// Play higher-value cards first so the final scoring turns have equal stakes.
function flashEnding(position,params){
  const opening=position.table;
  const count=opening.seats.length;
  const outcome=params.get('outcome');
  if(params.get('end')!=='board-empty' || !endOutcomes(count).includes(outcome)) throw new Error('Unreachable Flash end '+params);
  const bands=scoreBands(count,outcome);
  const turns=opening.zones.laid.length*opening.flash.total;
  const remaining=new Map(opening.seats.map(({id})=>[id,turns/count]));
  const goal=new Map(opening.seats.map(({id},index)=>[id,Math.max(...bands)-bands[index]]));
  const records=new Map(forest.cards.map(record=>[record.id,record]));
  while(!position.table.endReason){
    const t=position.table;
    const points=({id})=>flashPoints(records.get(t.flash.questions[t.zones.laid.indexOf(id)]),t.rules.game);
    const [choice]=position.actions('choose').sort((a,b)=>points(b)-points(a));
    const seat=t.turnSeat;
    position.move('choose',{id:choice.id});
    position.answer(remaining.get(seat)<=goal.get(seat)?VERDICT_RIGHT:VERDICT_WRONG);
    remaining.set(seat,remaining.get(seat)-1);
    position.move('next');
  }
  return position.table;
}
