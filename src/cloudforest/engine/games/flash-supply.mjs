// Flash keeps the remaining question order between boards and can deal from a new pass.
import { BANDS } from '../deck/deck-vocabulary.mjs';
import { shuffleCards } from '../../../apps/cloudforest/lib/draw-cards.mjs';
import { independentQuestions } from '../questions/ranked-supply.mjs';

const isAce=card=>card.band===BANDS.at(-1);

export function flashBoardSize(rule,seats) {
  return rule.boardSizeBySeats['forSeats'+seats];
}

export function prepareFlash({questions,random,answered,rule,seats}) {
  let independent=independentQuestions(questions,random,answered);
  const reservations=rule.boardCountBySeats['forSeats'+seats]*rule.hardPlacesPerBoard;
  const aces=independent.filter(isAce).length;
  if (aces<reservations && questions.filter(isAce).length>aces) {
    const withAces=independentQuestions(questions,null,answered,isAce);
    if (withAces.filter(isAce).length>aces) independent=withAces;
  }
  const ordered=shuffleCards(independent.map(card=>card.id),random)
    .sort((first,second)=>Number(answered.has(first))-Number(answered.has(second)));
  return {ordered};
}

export function flashBoardQuestions({ordered,offset,size,hardPlaces,laterBoards,card}) {
  const questions=[];
  const available=[...ordered];
  while (questions.length<size) {
    const start=offset%available.length;
    const candidates=available.slice(start);
    const requested=questions.length<hardPlaces ? BANDS.toReversed().find(band=>
      candidates.some(id=>card(id).band===band)) : null;
    // A later board needs its own ace if it starts before this pass has cleared.
    const reserve=Math.min(laterBoards*hardPlaces,candidates.length-(size-questions.length));
    const holdAce=!requested && reserve>0 && isAce(card(candidates[0])) &&
      candidates.filter(id=>isAce(card(id))).length<=reserve;
    const index=requested ? candidates.findIndex(id=>card(id).band===requested) :
      holdAce ? candidates.findIndex(id=>!isAce(card(id))) : 0;
    const selected=start+Math.max(0,index);
    const [id]=available.splice(selected,1);
    available.splice(start,0,id);
    questions.push(id);
    offset++;
  }
  return {questions,ordered:available};
}
