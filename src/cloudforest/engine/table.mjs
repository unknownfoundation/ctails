// Starts and advances a single shared-screen game using injected services.
import { collectListRule } from './games/collect-supply.mjs';
import { COLLECT_NO_LIST, defaultOfferCount, GAME, selectedOffer, SPOKEN_WAY } from './offer.mjs';
import { randomAt, drawStartingSeat, answeredIds, sampleChoices, exactPicks, requireWrongChoices } from '../../apps/cloudforest/lib/draw-cards.mjs';
import { countSeatAnswers } from './questions/answer-counts.mjs';
import { validTableCheckpoint } from './table-checkpoint.mjs';
import { snapshotVersion } from '../../apps/cloudforest/lib/table-snapshot.mjs';
import {rankedReportRows} from './table-rank.mjs';
import {cycleActions,startCycle,stepCycle} from './table-cycle.mjs';
import { cardSuit } from './deck/deck-vocabulary.mjs';
import { openQuestionAttempt, recordQuestionVerdict } from './questions/question-ledger.mjs';
import { initialTime, settleTime, changeCover, CHECKPOINT_MS } from '../../apps/cloudforest/lib/table-time.mjs';

const ABANDON = 'abandon';
const answerSecondsOf = milliseconds => milliseconds/MILLISECONDS;
export const QUESTION_PHASE = 'question';
const RESUMED = 'resumed';
export const RIGHT = 'right';
const WRONG = 'wrong';
const MILLISECONDS = 1000;
const SEED_RANGE = 4294967296;
const OUTCOMES = [RIGHT,WRONG,'late'];
const QUESTION_MODES = ['pick',SPOKEN_WAY];
const FINGERPRINT_OFFSET = 0x811c9dc5;
const FINGERPRINT_PRIME = 0x01000193;
const HEXADECIMAL=16;
const FINGERPRINT_WIDTH=8;
const COVER_ACTIONS = ['pause','hide','sleep','visible','wake','resume'];

function fingerprintRules(rules) {
  let hash=FINGERPRINT_OFFSET;
  const source=JSON.stringify(rules);
  for (let index=0;index<source.length;index++) hash=Math.imul(hash^source.charCodeAt(index),FINGERPRINT_PRIME);
  return (hash>>>0).toString(HEXADECIMAL).padStart(FINGERPRINT_WIDTH,'0');
}

function rankKeys(a,b) {
  const priority=(b.priority ?? 0)-(a.priority ?? 0);
  if (priority) return priority;
  for (const [i,value] of a.keys.entries()) if (value!==b.keys[i]) return b.keys[i]-value;
  return 0;
}

export function places(rows,firstPlace) {
  const sorted=[...rows].sort(rankKeys);
  let place=firstPlace;
  return sorted.map((row,i)=>{
    if (i && rankKeys(sorted[i-1],row)!==0) place=i+firstPlace;
    return {...row,place};
  });
}

function matchesAction(candidate,action) {
  const fields=Object.keys(action).filter(k=>!['now','revision','tableId'].includes(k));
  return fields.length===Object.keys(candidate).length && fields.every(k=>Object.hasOwn(candidate,k) && candidate[k]===action[k]);
}

const uniqueList = list => Array.isArray(list) && new Set(list).size===list.length;
const whole = n => Number.isSafeInteger(n) && n>=0;

export function missedCardRow(miss,card) {
  return {...miss,reference:{area:card.area,service:card.service,pointers:[...card.rests_on]}};
}

function mergeMisses(earlier,results) {
  const keyOf=(seat,id)=>JSON.stringify([seat,id]);
  const misses=new Map(earlier.map(({seat,id,count})=>[keyOf(seat,id),{seat,id,count}]));
  for (const {seat,id,outcome} of results) {
    if (outcome===RIGHT) continue;
    const key=keyOf(seat,id);
    const previous=misses.get(key);
    if (previous) previous.count++;
    else misses.set(key,{seat,id,count:1});
  }
  return [...misses.values()];
}

export function tableEngine({cards,areaOrder,game,rule,shared,seeded,fingerprint}) {
  if (game.id!==rule.id) throw new Error('Game and effective rules disagree');
  const {keepScreenAwake,owlVariants,portraits,...sharedPlay}=shared;
  const {dataGame,fingerprint:offerFingerprint,caption,captionShown,...gamePlay}=rule;
  const fixedBoard=game.id===GAME.flash;
  const usesPlaces=!fixedBoard;
  if (usesPlaces) delete sharedPlay.stock;
  else delete sharedPlay.deck;
  const ledgerRules={bands:rule.answerBandsByType,accepts:game.acceptsQuestion};
  const configuredRules=services=>structuredClone({shared:sharedPlay,game:collectListRule(gamePlay,services)});
  const playRules=configuredRules(rule.listKits ? rule.listKits.at(-1).services : undefined);
  const ruleFingerprint=fingerprintRules(playRules);
  // Existing Collect positions already hold their opening hands and can keep the rules they were dealt under.
  const legacyCollectRules=game.id===GAME.collect && Object.hasOwn(gamePlay,'restrictOpeningHand')
    ? structuredClone(playRules) : null;
  if (legacyCollectRules) delete legacyCollectRules.game.restrictOpeningHand;
  const legacyCollectFingerprint=legacyCollectRules && fingerprintRules(legacyCollectRules);
  // A saved Flash table retains the answer mode and exact rules it was dealt with.
  const legacyFlashRules=fixedBoard && rule.ways.includes('pick')
    ? {...playRules,game:{...playRules.game,ways:[SPOKEN_WAY]}} : null;
  const legacyFlashFingerprint=legacyFlashRules && fingerprintRules(legacyFlashRules);
  if (rule.ways.includes('pick')) {
    for (const card of cards) requireWrongChoices(card,shared.wrongChoiceCount);
  }
  const version = snapshotVersion(game.id);
  const {lastTicks} = shared.timer;
  const records=new Map(structuredClone(cards).map(c=>[c.id,c]));
  const candidateTables=new WeakSet();

  const card=id=>{
    if (!records.has(id)) throw new Error('Unknown play card '+id);
    return records.get(id);
  };

  const place=(t,id)=>{
    if (!Object.hasOwn(t.cardPlaces,id)) throw new Error('Unknown physical place '+id);
    return t.cardPlaces[id];
  };
  const candidates=(t,id)=>game.questionFor(t,id,ledgerRules.bands);
  const placeIsReady=(t,id)=>game.questionFor ? candidates(t,id).length>0 : Object.hasOwn(t.cardQuestions,id);
  const advance=(t,action,api)=>usesPlaces?stepCycle(t,action,game,api):game.step(t,action,api);

  function context(t,events) {
    const random=randomAt(t,seeded);
    const canAsk=usesPlaces ? id=>placeIsReady(t,id) : id=>!Object.hasOwn(t.flash.slots,id);
    const emit=(type,detail={})=>events.push({type,...detail});
    const zone=name=>{
      if (name==='stock') return t.stock;
      if (!Object.hasOwn(t.zones,name)) t.zones[name]=[];
      return t.zones[name];
    };
    const move=(id,from,to,{index}={})=>{
      const source=zone(from);
      const i=source.indexOf(id);
      if (i<0 || from===to || to==='stock') throw new Error('Invalid card move '+id+' from '+from+' to '+to);
      source.splice(i,1);
      const destination=zone(to);
      destination.splice(index ?? destination.length,0,id);
    };
    function open(id,seats,{zone:owner,mode=t.way,questionId:boundQuestion}={}) {
      if (!QUESTION_MODES.includes(mode) || !uniqueList(seats) || !seats.length || seats.some(s=>!t.seats.some(row=>row.id===s))) throw new Error('Invalid question mode or seats');
      if (t.question || !zone(owner).includes(id) || (!usesPlaces || !boundQuestion) && !canAsk(id)) throw new Error('Cannot open '+id);
      const choose=question=>mode==='pick' ? sampleChoices(question,random,shared.wrongChoiceCount) : [];
      let questionId=id, choices;
      if (usesPlaces) {
        const opened=openQuestionAttempt(t.ledger,place(t,id),{...ledgerRules,candidates:boundQuestion?[t.ledger.questions[boundQuestion]]:candidates(t,id),seat:seats[0],random,
          choices:question=>choose(card(question.id)),answered:new Set(t.previouslyAnswered)});
        const dropped=opened.ledger.discarded-t.ledger.discarded;
        const retired=t.results.splice(0,dropped);
        game.retainVerdictTotals?.(t,retired);
        if (dropped) t.earlierMisses=mergeMisses(t.earlierMisses,retired);
        for (const {seat,outcome} of retired) {
          const summary=t.earlierAnswers[seat];
          summary[outcome===RIGHT?'rightAnswers':'missedAnswers']++;
        }
        t.ledger=opened.ledger;
        questionId=opened.attempt.questionId;
        choices=opened.attempt.choices;
      } else {
        if (!boundQuestion) throw new Error('No matching Flash question for '+id);
        questionId=t.flash.slots[id]=boundQuestion;
        choices=choose(card(questionId));
        t.asked.push(id);
      }
      t.question={id:questionId,seats:[...seats],owner,mode,choices,required:card(questionId).right.length,picks:[],
        revealed:false,judged:false,...(usesPlaces?{placeId:id}:{slotId:id})};
      t.answerLeftMs=t.answerMs;
      t.signalsSent=[];
      t.phase=QUESTION_PHASE;
      emit('questionOpened',{id:questionId,seats:[...seats],choices:[...choices],
        ...(usesPlaces?{placeId:id}:{slotId:id})});
    }
    function reveal(extraPointers=[]) {
      const q=t.question;
      if (q.revealed) return;
      const c=card(q.id);
      const pointers=[...new Set([...c.rests_on,...extraPointers])];
      q.revealed=true;
      t.answerLeftMs=null;
      delete t.answerDeadline;
      t.phase='shown';
      emit('answerShown',{area:c.area,id:q.id,pointers});
    }
    function verdict(rows) {
      const q=t.question;
      if (q.judged || !q.revealed || rows.length!==q.seats.length || !q.seats.every(s=>rows.some(row=>row.seat===s))) {
        throw new Error('Invalid verdict for '+q.id);
      }
      const c=card(q.id);
      q.judged=true;
      const accepted=rows.map(row=>{
        if (!OUTCOMES.includes(row.outcome)) throw new Error('Unknown outcome '+row.outcome);
        const physical=usesPlaces ? place(t,q.placeId) : null;
        const fields=physical ? {placeId:q.placeId,kind:physical.kind,...(physical.suit && {suit:physical.suit})} :
          {kind:c.kind,suit:cardSuit(c),slotId:q.slotId};
        return {...row,id:q.id,...fields,picks:[...q.picks]};
      });
      t.results.push(...accepted);
      if (usesPlaces) t.ledger=recordQuestionVerdict(t.ledger,accepted[0].outcome);
      for (const {seat,outcome} of accepted) {
        t.answerCounts[seat][outcome===RIGHT?'rightAnswers':'missedAnswers']++;
      }
      const event={type:'verdict',id:q.id,seatOutcomes:accepted,deltas:[]};
      events.push(event);
      advance(t,{type:'verdict',rows:accepted},api);
      event.deltas=accepted.map(row=>row.delta ?? 0);
    }
    function end(reason) {
      if (t.endReason) throw new Error('Table has ended');
      if (!game.endReasons.includes(reason)) throw new Error('Unknown end reason '+reason);
      const misses=usesPlaces ? mergeMisses(t.earlierMisses,t.results) : t.results.filter(row=>row.outcome!==RIGHT);
      t.endReason=reason;
      t.report={reason,completedTurns:t.completedTurns,activeMs:t.activeMs,places:usesPlaces?rankedReportRows(t,game):places(game.standings(t),shared.firstPlace).map(row=>({
          ...row,...t.answerCounts[row.seat],turnMs:t.seatTimes[row.seat]
        })),
        misses:misses.map(miss=>missedCardRow(miss,card(miss.id)))};
      t.runningSince=null;
      emit('ended',{reason,report:t.report});
    }
    const api={random,emit,card,place:id=>place(t,id),zone,move,open,reveal,verdict,end,askable:canAsk};
    return api;
  }

  let recentCandidate;
  function tableOffer(areas,seats,histories,candidate) {
    const key=candidate && !Object.keys(histories).length ? JSON.stringify([areas,seats]) : null;
    if (key!==null && recentCandidate?.key===key) return recentCandidate.offer;
    const offer=selectedOffer({rule,cards:[...records.values()],areas,seats,histories});
    if (key!==null) recentCandidate={key,offer};
    return offer;
  }

  function validSetup(height,offer,services,replaying=false) {
    return !offer.reasons.some(({code})=>!replaying || code!==COLLECT_NO_LIST) &&
      (!rule.heights || offer.counts.includes(height)) &&
      (!rule.listKits || (replaying ? offer.menu.includes(services) : offer.counts.includes(services)));
  }

  function begin(draft,{seed,tableId,now,histories={}},candidate,{replaying=false}={}) {
    const rejected={table:null,events:[]};
    if (draft.game!==game.id || !Array.isArray(draft.seats) || !draft.seats.length || !rule.ways.includes(draft.way) ||
      !shared.timer.choices.includes(draft.answerSeconds) || !whole(seed) || seed>=SEED_RANGE || !tableId || !Number.isFinite(now)) return rejected;
    if (draft.seats.some(s=>!s || typeof s!=='object') ||
        (draft.areas!==undefined && (!uniqueList(draft.areas) || draft.areas.some(id=>!areaOrder.includes(id))))) return rejected;
    const seats=draft.seats.map(({id,slots,animals})=>({id,slots,animals}));
    if (!uniqueList(seats.map(s=>s.id)) || !seats.every(validSeat) || !uniqueList(seats.flatMap(s=>s.slots))) return rejected;
    if (seats.some(s=>s.slots.length!==1 || s.animals.length!==1) ||
        !uniqueList(seats.flatMap(s=>s.animals))) return rejected;
    const nameLimit=shared.seatNames?.maximumCharacters;
    const playerNames=Object.fromEntries(seats.flatMap(({id,slots})=>{
      const name=draft.players?.[slots[0]]?.name;
      return typeof name==='string' && name.trim() ? [[id,[...name.trim()].slice(0,nameLimit).join('')]] : [];
    }));
    const offer=tableOffer(draft.areas,seats.length,histories,candidate);
    const services=draft.services ?? defaultOfferCount(rule,offer);
    if (!validSetup(draft.height,offer,services,replaying)) return rejected;
    const decks=draft.decks ?? rule.deckRebuildLimit;
    if (rule.deckChoices && !rule.deckChoices.includes(decks)) return rejected;
    const areas=areaOrder.filter(id=>offer.areas.includes(id));
    const t={v:version,fingerprint,ruleFingerprint,game:game.id,tableId,revision:0,seats:structuredClone(seats),areas,playerNames,
      rules:configuredRules(services),answerMs:draft.answerSeconds*MILLISECONDS,way:draft.way,seed,draws:0,
      ...(!usesPlaces && {stock:[]}),zones:{},results:[],question:null,answerCounts:countSeatAnswers(seats,[]),
      completedTurns:0,starter:seats[0].id,turnSeat:seats[0].id,phase:null,
      endReason:null,report:null,signalSeconds:[...shared.timer.signals],...initialTime(now,seats)};
    if (usesPlaces) {
      t.earlierAnswers=countSeatAnswers(seats,[]);
      t.earlierMisses=[];
    }
    if (rule.heights) t.height=draft.height;
    if (rule.deckChoices) t.rules.game.deckRebuildLimit=decks;
    const events=[{type:'started',tableId,restartedAreas:offer.restart ? [...areas] : []}];
    const random=randomAt(t,seeded);
    t.starter=t.turnSeat=drawStartingSeat(seats,random);
    const answered=answeredIds(offer.pool,areas,histories);
    const prepared=game.prepare({questions:offer.pool,areas,seats:seats.length,rule:rule.listKits ? t.rules.game : rule,deck:shared.deck,random,answered,replaying});
    if (!prepared) return rejected;
    t.previouslyAnswered=[...answered].sort();
    if (fixedBoard) t.pool=[...prepared.ordered].sort();
    if(usesPlaces) startCycle(t,game,context(t,events),prepared);
    else game.deal(t,context(t,events),prepared);
    if (candidate) candidateTables.add(t);
    return {table:t,events};
  }

  function legalActions(t) {
    if (!t || t.endReason) return [];
    const actions=COVER_ACTIONS.filter(type=>changeCover({...t,covers:[...t.covers]},type,t.runningSince)).map(type=>({type}));
    // End game stands in every pause, whatever stopped the game: a tab left, a device asleep or the player's own Pause
    if (t.covers.length) actions.push({type:ABANDON});
    if (t.covers.length) return actions;
    const access=usesPlaces ? {place:id=>place(t,id),askable:id=>placeIsReady(t,id)} : {card};
    actions.push({type:'clock'},...(usesPlaces?cycleActions(t,game,access):game.legalActions(t,access)));
    const q=t.question;
    if (!q || q.judged) return actions;
    const fields={id:q.id,seat:q.seats[0]};
    if (q.mode==='pick' && !q.revealed) {
      const full=q.required>1 && q.picks.length>=q.required;
      for (const choice of q.choices) {
        if (!full || q.picks.includes(choice)) actions.push({type:'pick',choice,...fields});
      }
      if (q.picks.length===q.required) actions.push({type:'confirm',...fields});
    }
    if (q.mode===SPOKEN_WAY) {
      if (q.revealed) for (const outcome of [RIGHT,WRONG]) actions.push({type:'mark',outcome,...fields});
      else actions.push({type:'show',...fields});
    }
    return actions;
  }

  function clonePosition(previous) {
    if (usesPlaces) {
      const {cardPlaces,ledger,...rest}=previous;
      return {...structuredClone(rest),cardPlaces:{...cardPlaces},ledger:{...ledger}};
    }
    return structuredClone(previous);
  }

  function step(previous,action,ownedCandidate=false,answerStartsAt) {
    const reject={table:previous,events:[]};
    if (previous.tableId!==action.tableId || previous.revision!==action.revision || !Number.isFinite(action.now) ||
        (previous.runningSince!==null && action.now<previous.runningSince) ||
        !legalActions(previous).some(option=>matchesAction(option,action))) return reject;
    const t=ownedCandidate ? previous : clonePosition(previous);
    const events=settleTime(t,action.now,answerStartsAt);
    const play=context(t,events);
    const q=t.question;
    const clockExpired=events.some(event=>event.type==='timeUp');
    const judge=outcome=>play.verdict(q.seats.map(seat=>({seat,outcome})));
    if (clockExpired) {
      q.picks=[];
      play.reveal();
      judge('late');
    }
    if (COVER_ACTIONS.includes(action.type)) {
      changeCover(t,action.type,action.now);
      play.emit(!t.covers.length ? RESUMED : t.covers.includes('pause') ? 'resumeRequired' : 'covered',{reasons:[...t.covers]});
    } else if (action.type===ABANDON) {
      t.endReason=ABANDON; t.runningSince=null;
      play.emit('abandoned');
    } else if (!clockExpired && action.type!=='clock') {
      switch (action.type) {
        case 'next':
          if (q?.judged && !usesPlaces) t.completedTurns++;
          advance(t,action,play);
          break;
        case 'pick':
          if (q.required===1) q.picks=[action.choice];
          else if (q.picks.includes(action.choice)) q.picks=q.picks.filter(c=>c!==action.choice);
          else q.picks.push(action.choice);
          play.emit('picksChanged',{id:q.id,picks:[...q.picks]});
          break;
        case 'confirm': play.reveal(); judge(exactPicks(q.picks,card(q.id).right) ? RIGHT : WRONG); break;
        case 'show': play.reveal(); break;
        case 'mark': judge(action.outcome); break;
        default: advance(t,action,play);
      }
    }
    if (action.type!=='clock' || clockExpired || events.some(event=>event.type==='signal') ||
        t.activeMs-t.checkpointMs>=CHECKPOINT_MS) {
      t.revision++;
      t.checkpointMs=t.activeMs;
    }
    return {table:t,events};
  }

  function validSeat(s) {
    return s && typeof s.id==='string' && s.id.length>0 && Object.keys(s).every(k=>['id','slots','animals'].includes(k)) &&
      Array.isArray(s.slots) && uniqueList(s.slots) && s.slots.every(whole) &&
      Array.isArray(s.animals) && s.animals.every(a=>typeof a==='string' && (!portraits || portraits.includes(a)));
  }
  function replayOpening(saved) {
    const histories=Object.fromEntries(saved.areas.map(area=>[area,
      saved.previouslyAnswered.filter(id=>records.get(id)?.area===area)]));
    const draft={game:saved.game,seats:saved.seats,areas:saved.areas,
      height:saved.height,services:saved.rules.game.fixedListEntries,way:saved.way,answerSeconds:answerSecondsOf(saved.answerMs),
      ...(saved.rules.game.deckChoices && {decks:saved.rules.game.deckRebuildLimit})};
    return begin(draft,{seed:saved.seed,tableId:saved.tableId,now:0,histories},false,{replaying:true}).table;
  }

  const validate = table => validTableCheckpoint(table,{
    version,fingerprint,ruleFingerprint,game,rule,shared,areaOrder,records,playRules,tableOffer,validSetup,card,validSeat,
    legacyCollectRules,legacyCollectFingerprint,legacyFlashRules,legacyFlashFingerprint,configuredRules,
    whole,uniqueList,cardSuit,seedRange:SEED_RANGE,outcomes:OUTCOMES,
    answerSecondsOf,lastTicks,opening:()=>replayOpening(table),
    replayChoices:opened=>{
      const random=randomAt(opened,seeded);
      return id=>sampleChoices(card(id),random,shared.wrongChoiceCount);
    },
    ...(usesPlaces && {place:id=>place(table,id),askable:id=>placeIsReady(table,id)})
  });
  return {start:(draft,inputs)=>begin(draft,inputs),startCandidate:(draft,inputs)=>begin(draft,inputs,true),
    step:(table,action,answerStartsAt)=>step(table,action,false,answerStartsAt),legalActions,validate,areas:[...areaOrder],
    advanceCandidate(table,action) {
      if (!candidateTables.has(table)) throw new Error('A candidate trial must own its table');
      return step(table,action,true);
    }};
}
