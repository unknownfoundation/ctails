// A board keeps its physical slots until the last verdict on it is acknowledged.
import {exactPicks} from '../../../apps/cloudforest/lib/draw-cards.mjs';
import {VERDICT_RIGHT} from '../../../apps/cloudforest/consts/states.mjs';
import {GAME} from '../offer.mjs';
import {clockwiseSeat} from '../hands.mjs';
import {flashBoardQuestions,flashBoardSize,prepareFlash} from './flash-supply.mjs';

const FLASH_BOARD_ZONE='laid';
const FLASH_QUESTION='question';

export function flashPoints(card,rule) {
  return rule.pointsByPrintedBand[card.band];
}

// points only go up: a right answer adds the card's points, a wrong or late one adds none
function flashScoreAfter(before,outcome,points) {
  return outcome===VERDICT_RIGHT ? before+points : before;
}

function flashScore(table,seat,results=table.results) {
  return results.filter(row=>row.seat===seat)
    .reduce((score,row)=>score+row.delta,table.rules.game.initialScore);
}

function slotPass(board, size, slot, capacity) {
  return Math.floor((board * size + slot) / capacity);
}

export function flashQuestionForSlot({board, questions, capacity, slot, used, card}) {
  const place = card(questions[slot]);
  const pass = slotPass(board, questions.length, slot, capacity);
  return questions.find((id, index) => {
    if (used.has(id) || slotPass(board, questions.length, index, capacity) !== pass) return false;
    const question = card(id);
    return question.area === place.area && question.band === place.band && question.kind === place.kind;
  }) ?? null;
}

function usedFlashQuestions(table) {
  const {results, pool} = table;
  return new Set(results.slice(results.length - results.length % pool.length).map(row => row.id));
}

function layBoard(table,play,ordered,index) {
  const rule=table.rules.game;
  const seats=table.seats.length;
  const size=flashBoardSize(rule,seats);
  const total=rule.boardCountBySeats['forSeats'+seats];
  const {questions,ordered:nextOrder}=flashBoardQuestions({
    ordered,offset:index*size,size,hardPlaces:rule.hardPlacesPerBoard,laterBoards:total-index-1,card:play.card
  });
  table.flash={index,total,ordered:nextOrder,questions,slots:{}};
  table.asked=[];
  table.zones.laid=questions.map((_,slot)=>'flash-'+index+'-'+slot);
  play.emit('boardLaid',{ids:table.zones.laid});
}

function closeFlashTurn(table,play) {
  table.question=null;
  if (table.asked.length===table.zones.laid.length) {
    const {index,total,ordered}=table.flash;
    if (index+1===total) return play.end('board-empty');
    layBoard(table,play,ordered,index+1);
  }
  table.phase='choose';
  table.turnSeat=clockwiseSeat(table,table.turnSeat,1);
  play.emit('turnOpened',{seat:table.turnSeat});
}

function validateFlash(table,{card,opening,replayChoices}) {
  const {seats,question,results,rules,completedTurns,zones,asked,starter,turnSeat,flash,stock,pool}=table;
  const rule=rules.game;
  const size=flashBoardSize(rule,seats.length);
  const total=rule.boardCountBySeats['forSeats'+seats.length];
  const board=Math.floor(completedTurns/size);
  if (!flash || flash.index!==board || flash.total!==total || board>=total || table.report!==null ||
      stock.length || Object.keys(zones).length!==1 || !Array.isArray(zones.laid) ||
      zones.laid.length!==size || !flash.slots || Array.isArray(flash.slots) ||
      Object.keys(flash.slots).length!==asked.length ||
      zones.laid.some((id,slot)=>id!=='flash-'+board+'-'+slot) ||
      !Array.isArray(flash.questions) || flash.questions.length!==size || flash.questions.some(id=>!pool.includes(id)) ||
      !Array.isArray(flash.ordered) || flash.ordered.length!==pool.length ||
      new Set(flash.ordered).size!==pool.length || flash.ordered.some(id=>!pool.includes(id)) ||
      !asked.every(id=>zones.laid.includes(id)) || turnSeat!==clockwiseSeat(table,starter,completedTurns) ||
      asked.length!==completedTurns%size+Number(Boolean(question)) ||
      results.length!==completedTurns+Number(Boolean(question?.judged))) return false;
  if (question && (question.owner!==FLASH_BOARD_ZONE || asked.at(-1)!==question.slotId ||
      question.id!==flash.slots[question.slotId] || question.seats.length!==1 || question.seats[0]!==turnSeat ||
      table.phase!==(question.judged?'judged':question.revealed?'shown':FLASH_QUESTION))) return false;
  if (!question && table.phase!=='choose') return false;

  const opened=opening();
  if (!opened || opened.starter!==starter ||
      JSON.stringify(opened.pool)!==JSON.stringify(pool)) return false;
  const layouts=[opened.flash.questions];
  let order=opened.flash.ordered;
  for (let index=1;index<=board;index++) {
    const next=flashBoardQuestions({ordered:order,offset:index*size,size,hardPlaces:rule.hardPlacesPerBoard,
      laterBoards:total-index-1,card});
    order=next.ordered;
    layouts.push(next.questions);
  }
  if (JSON.stringify(flash.questions)!==JSON.stringify(layouts.at(-1)) ||
      JSON.stringify(flash.ordered)!==JSON.stringify(order)) return false;
  const scores=new Map(seats.map(({id})=>[id,rule.initialScore]));
  const used=new Set();
  const usedSlots=new Set();
  const openings=question && !question.judged ? [...results,question] : results;
  const options=table.way==='pick' ? replayChoices(opened) : ()=>[];
  for (const [index,row] of openings.entries()) {
    const boardIndex=Math.floor(index/size);
    const slot=Number(row.slotId?.split('-').at(-1));
    const pass=Math.floor(index/pool.length);
    if (!Number.isSafeInteger(slot) || slot<0 || slot>=size || usedSlots.has(row.slotId) ||
        row.slotId!=='flash-'+boardIndex+'-'+slot || slotPass(boardIndex,size,slot,pool.length)!==pass ||
        row.id!==flashQuestionForSlot({board:boardIndex,questions:layouts[boardIndex],capacity:pool.length,slot,used,card}) ||
        (boardIndex===board && (row.slotId!==asked[index%size] || flash.slots[row.slotId]!==row.id))) return false;
    used.add(row.id);
    usedSlots.add(row.slotId);
    if (used.size===pool.length) used.clear();
    const choices=options(row.id);
    if (question?.slotId===row.slotId && JSON.stringify(question.choices)!==JSON.stringify(choices)) return false;
    if (row.picks.some(pick=>!choices.includes(pick))) return false;
    if (index===results.length) continue;
    if (table.way!=='pick' || row.outcome==='late') {
      if (row.picks.length) return false;
    } else {
      const {right}=card(row.id);
      if (row.picks.length!==right.length || exactPicks(row.picks,right)!==(row.outcome===VERDICT_RIGHT)) return false;
    }
    const before=scores.get(row.seat);
    const after=flashScoreAfter(before,row.outcome,flashPoints(card(row.id),rule));
    if (row.seat!==clockwiseSeat(table,starter,index) || row.delta!==after-before) return false;
    scores.set(row.seat,after);
  }
  return opened.draws===table.draws;
}

export const flash=Object.freeze({
  id:GAME.flash,prepare:prepareFlash,endReasons:['board-empty'],phases:['choose',FLASH_QUESTION,'shown','judged'],
  deal(table,play,{ordered}) {
    table.phase='choose';
    layBoard(table,play,ordered,0);
    play.emit('turnOpened',{seat:table.turnSeat});
  },
  validate:validateFlash,
  legalActions(table,{card}) {
    const seat=table.turnSeat;
    if (table.phase==='choose') {
      // A short batch can share a board with the following pass. Open the
      // following pass only after the last question in the current one clears.
      const available=table.zones.laid.filter(id=>!table.asked.includes(id));
      const {index:board, questions}=table.flash;
      const capacity=table.pool.length;
      const pass=slotPass(board,questions.length,table.asked.length,capacity);
      const used=usedFlashQuestions(table);
      return available.filter(id=>{
        const slot=table.zones.laid.indexOf(id);
        return slotPass(board,questions.length,slot,capacity)===pass &&
          flashQuestionForSlot({board,questions,capacity,slot,used,card})!==null;
      })
        .map(id=>({type:'choose',id,seat}));
    }
    return table.phase==='judged' ? [{type:'next',seat}] : [];
  },
  step(table,action,play) {
    switch (action.type) {
      case 'choose': {
        const {index, questions}=table.flash;
        const capacity=table.pool.length;
        const used=usedFlashQuestions(table);
        const slot=table.zones.laid.indexOf(action.id);
        const questionId=flashQuestionForSlot({board:index,questions,capacity,slot,used,card:play.card});
        return play.open(action.id,[action.seat],{zone:FLASH_BOARD_ZONE,questionId});
      }
      case 'verdict': {
        const [row]=action.rows;
        const rule=table.rules.game;
        const before=flashScore(table,row.seat,table.results.slice(0,-1));
        row.delta=flashScoreAfter(before,row.outcome,flashPoints(play.card(row.id),rule))-before;
        table.phase='judged';
        return;
      }
      case 'next': return closeFlashTurn(table,play);
      default: throw new Error('Unknown Flash action '+action.type);
    }
  },
  standings(table) {
    return table.seats.map(({id:seat})=>({seat,keys:[flashScore(table,seat),table.answerCounts[seat].rightAnswers]}));
  }
});
