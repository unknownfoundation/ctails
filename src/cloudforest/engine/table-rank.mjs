// Seats that reached the goal place above the rest, whoever reached it first. Inside each part, a higher score places higher and
// more right answers break an equal score; seats equal on both share a place, and the next place skips them.
export function rankSeats(table,score) {
  const reached=table.finishingRound?.reached??[];
  const right=seat=>table.answerCounts[seat].rightAnswers;
  const order=(a,b)=>score(b)-score(a) || right(b)-right(a);
  const groups=[];
  let placed=0;
  for(const part of [reached,table.seats.map(({id})=>id).filter(id=>!reached.includes(id))]){
    let previous=null;
    for(const seat of [...part].sort(order)){
      if(previous!==null && score(seat)===score(previous) && right(seat)===right(previous)) groups.at(-1).seats.push(seat);
      else groups.push({place:table.rules.shared.firstPlace+placed,seats:[seat],points:score(seat)});
      placed++;
      previous=seat;
    }
  }
  return groups;
}

export function rankedReportRows(table,rule){
  const places=rule.rank(table);
  // A finishing seat keeps first even when its final score differs from another winner's.
  const finalScores=table.finishingRound?rule.rank({...table,finishingRound:null}):places;
  const scores=new Map(finalScores.flatMap(({seats,points})=>seats.map(seat=>[seat,points])));
  return places.flatMap(({place,seats})=>seats.map(seat=>({
    seat,place,keys:[scores.get(seat)],...table.answerCounts[seat],turnMs:table.seatTimes[seat]
  })));
}
