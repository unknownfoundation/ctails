// Count accepted attempts by the seat recorded in each verdict.
const RIGHT_OUTCOME = 'right';

export function countSeatAnswers(seats,results) {
  const counts=Object.fromEntries(seats.map(({id})=>[id,{rightAnswers:0,missedAnswers:0}]));
  for (const {seat,outcome} of results) counts[seat][outcome===RIGHT_OUTCOME?'rightAnswers':'missedAnswers']++;
  return counts;
}

export function validAnswerCounts(seats,results,counts) {
  const expected=countSeatAnswers(seats,results);
  return counts && Object.keys(counts).length===seats.length && seats.every(({id})=>
    Object.keys(counts[id] ?? {}).length===Object.keys(expected[id]).length &&
    counts[id].rightAnswers===expected[id].rightAnswers && counts[id].missedAnswers===expected[id].missedAnswers);
}
