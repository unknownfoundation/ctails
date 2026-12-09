// Registered Ladder scenes come from legal hands, turns and verdicts.
import { VERDICT_RIGHT, VERDICT_WRONG } from '../../apps/cloudforest/consts/states.mjs';
import {ladder} from '../engine/games/game-ladder.mjs';
import {COVER_STATES,reviewPosition} from './review-position.mjs';

const HAND_SEED=3;

const FULL_TABLE=4;
const REVIEW_SEED_LIMIT=64;

export function ladderReview(params) {
  const state=params.get('state') ?? 'choose';
  let position=reviewPosition(ladder,params,{seed:HAND_SEED});
  if(state==='down' && position.table.seats.length===FULL_TABLE){
    for(let seed=0;seed<REVIEW_SEED_LIMIT && !position.actions('play').some(({id})=>position.table.cardPlaces[id].kind==='ace');seed++){
      position=reviewPosition(ladder,params,{seed});
    }
  }
  const {move,answer}=position;
  function pick(kind) {
    const selected=position.actions('play').find(({id})=>position.table.cardPlaces[id].kind===kind);
    if (!selected && kind) throw new Error('No '+kind+' in Ladder review '+params);
    move('play',selected ? {id:selected.id} : {});
  }
  function turn(outcome,kind) {
    pick(kind);
    answer(outcome);
    move('next');
  }
  if (params.get('screen')==='end') {
    while (!position.table.endReason) turn(VERDICT_RIGHT);
    return position.table;
  }
  if (state==='choose') return position.table;
  if (state==='down') {
    turn(VERDICT_RIGHT,'number');
    for (const seat of position.table.seats.slice(1)) turn(VERDICT_WRONG);
  }
  const rungChange = state==='down' || state==='up';
  const clampedMiss = state==='down' && position.table.seats.length===FULL_TABLE;
  pick(clampedMiss ? 'ace' : rungChange ? 'number' : undefined);
  if (state==='signal30') return position.firstWarning();
  if (COVER_STATES.includes(state)) return position.cover(state);
  if (state==='up') answer(VERDICT_RIGHT);
  if (state==='down' || state==='stay') answer('wrong');
  if (state==='late') answer('late');
  if (state==='shown') move('show');
  return position.table;
}
