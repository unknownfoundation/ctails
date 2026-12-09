// Legal moves on the generated deck keep gallery positions reachable in live play.
import {ANSWERS_ALOUD} from '../../apps/cloudforest/consts/seats.mjs';
import {VERDICT_RIGHT} from '../../apps/cloudforest/consts/states.mjs';
import {seeded} from '../../shared/adapters/random.mjs';
import {forest, ruleBook} from './page-data.mjs';
import {SEATS, seated} from './content.mjs';
import {defaultOfferCount, selectedOffer} from '../engine/offer.mjs';
import {seatsForTable} from '../../apps/cloudforest/lib/table-seats.mjs';
import {tableEngine} from '../engine/table.mjs';

const SECOND_MS = 1000;
const HEIGHT_PARAM='height';
const SERVICES_PARAM='services';

export const COVER_STATES = ['paused','away','back','slept'];

export function reviewPosition(game, params, options = {}) {
  const rule = ruleBook.games[game.id];
  const PARAM_SEATS = 'seats';
  const count = Number(params.get(PARAM_SEATS) ?? SEATS.length);
  const animals = Array.from({length:count},(_,slot)=>seated(slot).animal);
  const seats = seatsForTable(count,animals);
  const engine = tableEngine({game,rule,shared:ruleBook.shared,seeded,
    cards:options.cards ?? forest.cards,areaOrder:forest.parts.map(p => p.id),
    fingerprint:forest.fingerprint});
  const offer = selectedOffer({rule,cards:options.cards ?? forest.cards,seats:count,
    answerSeconds:ruleBook.shared.timer.chosen,game});
  const draft = {game:game.id,seats,way:params.get('answers') ?? rule.ways[0],
    answerSeconds:ruleBook.shared.timer.chosen,
    ...(rule.heights && {height:Number(params.get(HEIGHT_PARAM) ?? defaultOfferCount(rule,offer))}),
    ...(rule.listKits && {services:Number(params.get(SERVICES_PARAM) ?? defaultOfferCount(rule,offer))})};
  let now = 0;
  const inputs = {seed:options.seed ?? 0,tableId:'review-' + game.id,now};
  let {table} = engine.start(draft,inputs);
  if (!table) throw new Error('Unavailable review ' + game.id + ' ' + params);
  const actions = type => engine.legalActions(table).filter(action => action.type === type);
  function move(type, fields = {}, elapsed = 0) {
    const action = actions(type).find(candidate => Object.entries(fields).every(([k,v]) => candidate[k] === v));
    if (!action) throw new Error('No ' + type + ' for ' + game.id + ' ' + params + ' in ' + table.phase);
    now += elapsed;
    const next = engine.step(table,{...action,tableId:table.tableId,revision:table.revision,now});
    if (next.table === table) throw new Error('Rejected review move ' + type);
    table = next.table;
    return next.events;
  }
  function answer(outcome) {
    if (outcome === 'late') return move('clock',{},table.answerLeftMs);
    if (table.question.mode === ANSWERS_ALOUD) {
      move('show');
      return move('mark',{outcome});
    }
    const source=(options.cards ?? forest.cards).find(card=>card.id===table.question.id);
    if (outcome!==VERDICT_RIGHT) move('pick',{choice:table.question.choices.find(choice=>!source.right.includes(choice))});
    for (const choice of source.right.slice(0,table.question.required-table.question.picks.length)) move('pick',{choice});
    return move('confirm');
  }
  function cover(state) {
    for (const type of ({paused:['pause'],away:['hide'],back:['hide','visible'],slept:['sleep','wake']}[state] ?? [])) move(type);
    return table;
  }
  function firstWarning() {
    move('clock',{},table.answerLeftMs-ruleBook.shared.timer.signals[0]*SECOND_MS);
    return table;
  }
  return {cover,firstWarning,canRestore:()=>engine.validate(table),get table() {return table;}, actions, move, answer};
}
