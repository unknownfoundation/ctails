// Check a complete persisted position against the engine and its admitted stock.
import {JOKER_KIND_ID} from './deck/deck-vocabulary.mjs';
import { OPEN_QUESTION_PHASE,RIGHT_VERDICT,verifyQuestionLedger } from './questions/question-ledger.mjs';
import { cardPlace } from './deck/card-places.mjs';
import { countSeatAnswers, validAnswerCounts } from './questions/answer-counts.mjs';
import { exactPicks } from '../../apps/cloudforest/lib/draw-cards.mjs';
import {validCycleCheckpoint} from './cycle-checkpoint.mjs';
const CHECKPOINT_JOKER=JOKER_KIND_ID;
const CHECKPOINT_LATE='late';
const CHECKPOINT_RIGHT=RIGHT_VERDICT;
const RETIRED_SETUP_FIELDS=['length','round','deal','turnInRound','completed'];

// a table differs from its rule config only in the decks it chose
function hasTableRules(rules,playRules) {
  const chosen=rules?.game?.deckRebuildLimit;
  const offered=playRules.game.deckChoices;
  const expected=offered?.includes(chosen) ? {...playRules,game:{...playRules.game,deckRebuildLimit:chosen}} : playRules;
  return JSON.stringify(rules)===JSON.stringify(expected);
}

export function validTableCheckpoint(t, {
  version,fingerprint,ruleFingerprint,game,rule,shared,areaOrder,records,playRules,tableOffer,validSetup,card,validSeat,
  legacyCollectRules,legacyCollectFingerprint,legacyFlashRules,legacyFlashFingerprint,configuredRules,whole,uniqueList,cardSuit,seedRange,outcomes,
  answerSecondsOf,lastTicks,place,askable,opening,replayChoices
}) {
  if (t?.v!==version || t.fingerprint!==fingerprint || t.game!==game.id || !t.tableId || t.endReason ||
      typeof t.tableId!=='string' || typeof t.visible!=='boolean' ||
      !whole(t.revision) || !whole(t.seed) || t.seed>=seedRange || !whole(t.draws) || !game.phases.includes(t.phase) ||
      !Array.isArray(t.seats) || !t.seats.length || !t.seats.every(validSeat) || !uniqueList(t.seats.map(s=>s.id)) ||
      !t.seats.some(s=>s.id===t.turnSeat) || !uniqueList(t.covers) || !t.zones ||
      Array.isArray(t.zones) || typeof t.zones!=='object' ||
      !uniqueList(t.seats.flatMap(s=>s.slots)) || !uniqueList(t.seats.flatMap(s=>s.animals)) ||
      t.seats.some(s=>s.animals.length!==1 || s.slots.length!==1) ||
      !place && !Array.isArray(t.stock)) return false;
  const services=t.rules?.game?.fixedListEntries;
  if (rule.listKits && !rule.listKits.some(kit=>kit.services===services)) return false;
  const expectedRules=t.ruleFingerprint===ruleFingerprint ? rule.listKits ? configuredRules(services) : playRules
    : t.ruleFingerprint===legacyCollectFingerprint ? legacyCollectRules :
      t.ruleFingerprint===legacyFlashFingerprint ? legacyFlashRules : null;
  if (!expectedRules) return false;
  if (RETIRED_SETUP_FIELDS.some(field=>Object.hasOwn(t,field))) return false;
  const seatIds=t.seats.map(s=>s.id);
  if (!t.playerNames || Array.isArray(t.playerNames) ||
      Object.entries(t.playerNames).some(([id,name])=>!seatIds.includes(id) || typeof name!=='string' ||
        !name.trim() || name!==name.trim() || [...name].length>(shared.seatNames?.maximumCharacters ?? Infinity)) ||
      Object.hasOwn(t,'owl') ||
      !t.seatTimes || Object.keys(t.seatTimes).length!==seatIds.length ||
      seatIds.some(id=>!Number.isFinite(t.seatTimes[id]) || t.seatTimes[id]<0) ||
      Math.abs(Object.values(t.seatTimes).reduce((total,ms)=>total+ms,0)-t.activeMs)>
        Number.EPSILON*Math.max(1,t.activeMs)*seatIds.length) return false;
  if (!uniqueList(t.areas) || !t.areas.length || t.areas.some(id=>!areaOrder.includes(id)) ||
      !Object.values(t.zones).every(Array.isArray) || t.covers.some(r=>!['pause','away','sleep'].includes(r)) ||
      !Number.isFinite(t.activeMs) || t.activeMs<0 ||
      !Number.isFinite(t.checkpointMs) || t.checkpointMs<0 || t.checkpointMs>t.activeMs ||
      !(t.runningSince===null || Number.isFinite(t.runningSince)) ||
      !seatIds.includes(t.starter) || !expectedRules.game.ways.includes(t.way) ||
      !shared.timer.choices.includes(answerSecondsOf(t.answerMs)) ||
      !(t.answerLeftMs===null || Number.isFinite(t.answerLeftMs) && t.answerLeftMs>=0 && t.answerLeftMs<=t.answerMs) ||
      !uniqueList(t.signalsSent) || !Array.isArray(t.signalSeconds) ||
      JSON.stringify(t.signalSeconds)!==JSON.stringify(shared.timer.signals) ||
      t.answerLeftMs>0 && t.signalsSent.includes(0) ||
      t.signalsSent.some(s=>s!==0 && !lastTicks.includes(s) && !t.signalSeconds.includes(s)) ||
      !hasTableRules(t.rules,expectedRules)) return false;
  if (place) return validPlaceCheckpoint(t,{game,rule,shared,records,validSetup,tableOffer,card,whole,uniqueList,
    place,askable,opening});
  const offer=tableOffer(t.areas,t.seats.length,{});
  const allowed=new Set(offer.pool.map(record=>record.id));
  if (!validSetup(t.height,offer) || !uniqueList(t.previouslyAnswered) ||
      !t.previouslyAnswered.every(id=>allowed.has(id)) || !uniqueList(t.pool) || !t.pool.length ||
      t.pool.some(id=>!allowed.has(id)) || !uniqueList(t.asked) || !whole(t.completedTurns) ||
      !Array.isArray(t.results) || !validAnswerCounts(t.seats,t.results,t.answerCounts)) return false;
  const pointers=t.pool.flatMap(id=>card(id).rests_on);
  if (!uniqueList(pointers)) return false;
  const q=t.question;
  if (q===null && t.answerLeftMs!==null) return false;
  if (q!==null && (!q || !t.pool.includes(q.id) || q.mode!==t.way ||
      typeof q.revealed!=='boolean' || typeof q.judged!=='boolean' || q.judged && !q.revealed ||
      (q.revealed ? t.answerLeftMs!==null : !(t.answerLeftMs>0)) ||
      q.mode==='pick' && q.revealed && !q.judged ||
      !uniqueList(q.choices) || !uniqueList(q.picks) || q.picks.length>q.required ||
      q.picks.some(pick=>!q.choices.includes(pick)) ||
      q.judged && JSON.stringify(q.picks)!==JSON.stringify(t.results.at(-1)?.picks) ||
      q.required!==card(q.id).right.length || !Array.isArray(q.seats))) return false;
  if (t.results.some(row=>!row || !allowed.has(row.id) || !outcomes.includes(row.outcome) ||
      row.suit!==cardSuit(card(row.id)) || row.kind!==card(row.id).kind || !uniqueList(row.picks))) return false;
  return game.validate(t,{card,opening,replayChoices});
}


function validRetainedAnswers(table,whole) {
  const {seats,results,ledger,answerCounts,earlierAnswers,earlierMisses}=table;
  const current=countSeatAnswers(seats,results);
  if (!earlierAnswers || !Array.isArray(earlierMisses) || !answerCounts ||
      [earlierAnswers,answerCounts].some(summary=>Object.keys(summary).length!==seats.length)) return false;
  const missedBySeat=new Map(seats.map(({id})=>[id,0]));
  const missedPairs=new Set();
  for (const row of earlierMisses) {
    if (!row) return false;
    const {seat,id,count}=row;
    const pair=JSON.stringify([seat,id]);
    if (!missedBySeat.has(seat) || !Object.hasOwn(ledger.questions,id) ||
        !whole(count) || count===0 || missedPairs.has(pair)) return false;
    missedPairs.add(pair);
    missedBySeat.set(seat,missedBySeat.get(seat)+count);
  }
  let discarded=0;
  for (const {id} of seats) {
    const earlier=earlierAnswers[id], total=answerCounts[id];
    if (!earlier || Object.keys(earlier).length!==2 ||
        !total || Object.keys(total).length!==2 || !whole(earlier.rightAnswers) || !whole(earlier.missedAnswers) ||
        missedBySeat.get(id)!==earlier.missedAnswers ||
        total.rightAnswers!==earlier.rightAnswers+current[id].rightAnswers ||
        total.missedAnswers!==earlier.missedAnswers+current[id].missedAnswers) return false;
    discarded+=earlier.rightAnswers+earlier.missedAnswers;
  }
  return discarded===ledger.discarded;
}

function validPlaceCheckpoint(t,{game,rule,shared,records,validSetup,tableOffer,card,whole,uniqueList,place,askable,opening}) {
  const {cardPlaces,ledger,question:q,results}=t;
  const {deck}=shared;
  const collect=Boolean(game.acceptsQuestion);
  const owned=Object.values(t.zones).flat();
  const offer=tableOffer(t.areas,t.seats.length,{});
  if ((!collect && !validSetup(t.height,offer)) || !cardPlaces || !uniqueList(owned) ||
      owned.length!==Object.keys(cardPlaces).length || !owned.every(id=>Object.hasOwn(cardPlaces,id)) ||
      !ledger?.questions || !Array.isArray(ledger.attempts) || !Array.isArray(results) ||
      !uniqueList(t.previouslyAnswered) || !t.previouslyAnswered.every(id=>t.areas.includes(records.get(id)?.area))) return false;

  try {
    for (const [id,physical] of Object.entries(cardPlaces)) {
      const {rank,suit,artId,caption,service}=physical;
      if (physical.id!==id || (collect ? caption!==undefined : caption!==undefined || service!==undefined) ||
          JSON.stringify(cardPlace({id,...(collect && service ? {service} : {}),rank,suit,artId},deck))!==JSON.stringify(physical)) return false;
    }
    verifyQuestionLedger(ledger,rule=>{throw new Error(rule);},{boundAtDraw:!collect});
  } catch { return false; }
  const admitted=Object.entries(ledger.questions);
  if (!admitted.length ||
      admitted.some(([id,{area,band,rests_on,service}])=>{
        const source=records.get(id);
        return !source || source.area!==area || source.band!==band || !t.areas.includes(area) ||
          JSON.stringify(source.rests_on)!==JSON.stringify(rests_on) || collect && source.service!==service;
      })) return false;
  if (collect) {
    const initial=opening();
    if (!initial || JSON.stringify(initial.collect.aims)!==JSON.stringify(t.collect?.aims) ||
        Object.keys(initial.ledger.questions).length!==admitted.length ||
        admitted.some(([id])=>!Object.hasOwn(initial.ledger.questions,id))) return false;
  }

  const jokers=Object.values(cardPlaces).filter(physical=>physical.kind===CHECKPOINT_JOKER);
  if (jokers.length!==(rule.jokerCount ?? 0) || !uniqueList(jokers.map(({artId})=>artId))) return false;
  const settled=ledger.attempts.filter(attempt=>attempt.outcome!==null);
  const seats=t.seats.map(({id})=>id);
  if(settled.length!==results.length || results.some(row=>!row || !seats.includes(row.seat)) ||
    !validRetainedAnswers(t,whole) || !whole(t.completedTurns) ||
    t.completedTurns!==ledger.discarded+settled.length-Number(t.askedThisTurn && ![OPEN_QUESTION_PHASE,'shown'].includes(t.phase)) ||
    !validCycleCheckpoint(t,game)) return false;
  for (const attempt of ledger.attempts) {
    const physical=cardPlaces[attempt.placeId], source=records.get(attempt.questionId);
    if (!physical || !source || !seats.includes(attempt.seat)) return false;
  }
  if (results.some((row,index)=>{
    const attempt=settled[index];
    const physical=place(attempt.placeId);
    if (row.id!==attempt.questionId || row.placeId!==attempt.placeId || row.seat!==attempt.seat ||
      row.outcome!==attempt.outcome || row.kind!==physical.kind || row.suit!==physical.suit ||
      !uniqueList(row.picks) || row.picks.some(value=>!attempt.choices.includes(value))) return true;
    if (t.way!=='pick' || row.outcome===CHECKPOINT_LATE) return row.picks.length!==0;
    const {right}=card(row.id);
    return row.picks.length!==right.length || exactPicks(row.picks,right)!==(row.outcome===CHECKPOINT_RIGHT);
  })) return false;
  if (!q) {
    if (t.answerLeftMs!==null || ledger.attempts.at(-1)?.outcome===null) return false;
  } else {
    const attempt=ledger.attempts.at(-1);
    if (!attempt || q.id!==attempt.questionId || q.placeId!==attempt.placeId || q.seats?.length!==1 ||
        q.seats[0]!==attempt.seat || q.mode!==t.way || !t.zones[q.owner]?.includes(q.placeId) ||
        typeof q.revealed!=='boolean' || typeof q.judged!=='boolean' || q.judged!==(attempt.outcome!==null) ||
        q.mode==='pick' && q.revealed && !q.judged ||
        q.judged && JSON.stringify(q.picks)!==JSON.stringify(results.at(-1)?.picks) ||
        (q.revealed ? t.answerLeftMs!==null : !(t.answerLeftMs>0)) ||
        !uniqueList(q.choices) || JSON.stringify(q.choices)!==JSON.stringify(attempt.choices) ||
        !uniqueList(q.picks) || q.picks.some(value=>!q.choices.includes(value))) return false;
    const source=card(q.id);
    if (q.required!==source.right.length || q.picks.length>q.required ||
        q.choices.length!==(q.mode==='pick'?source.right.length+shared.wrongChoiceCount:0) ||
        q.choices.some(choice=>![...source.right,...source.wrong].includes(choice)) ||
        (q.mode==='pick' && !source.right.every(choice=>q.choices.includes(choice)))) return false;
  }
  return game.validate(t,{place,askable,offer});
}
