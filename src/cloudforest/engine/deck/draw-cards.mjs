// Reconstruct the family stream lazily when a transition actually needs randomness.
export function randomAt(table,seeded) {
  let random;
  return () => {
    if (!random) {
      random = seeded(table.seed);
      for (let i=0;i<table.draws;i++) random();
    }
    table.draws++;
    return random();
  };
}

export function shuffleCards(ids,random) {
  for (let i=ids.length-1;i>0;i--) {
    const j = Math.floor(random()*(i+1));
    [ids[i],ids[j]] = [ids[j],ids[i]];
  }
  return ids;
}

// A history entry counts only for a card of the area whose history holds it.
export function answeredIds(cards,areas,histories) {
  const owner = new Map(cards.map(c=>[c.id,c.area]));
  return new Set(areas.flatMap(area=>(histories[area] ?? []).filter(id=>owner.get(id)===area)));
}

export function requireWrongChoices(card,count) {
  if (!Number.isSafeInteger(count) || count < 1) throw new Error('Invalid wrong-choice count for ' + card.id + ': ' + count);
  if (!Array.isArray(card.wrong)) throw new Error('Invalid wrong choices for ' + card.id);
  if (card.wrong.length < count) throw new Error('Card ' + card.id + ' has ' + card.wrong.length + ' wrong choices; requires ' + count);
}

export function sampleChoices(card,random,count) {
  requireWrongChoices(card,count);
  if (card.right.length!==1 && card.choiceVersion!==2) throw new Error('Unsupported choice version for '+card.id);
  const ids=[...card.right,...card.wrong];
  if (!card.right.length || ids.some(id=>typeof id!=='string' || !id) || new Set(ids).size!==ids.length) {
    throw new Error('Invalid choice IDs for '+card.id);
  }
  const remaining = [...card.wrong];
  const wrong = [];
  for (let i=0;i<count;i++) wrong.push(...remaining.splice(Math.floor(random()*remaining.length),1));
  return shuffleCards([...wrong,...card.right],random);
}

export function exactPicks(picks,right) {
  return picks.length===right.length && right.every(id=>picks.includes(id));
}

export function doPicksMatchVerdict(way,row,card,rightVerdict) {
  if (way!=='pick' || row.outcome==='late') return row.picks.length===0;
  const {right}=card(row.id);
  return row.picks.length===right.length && exactPicks(row.picks,right)===(row.outcome===rightVerdict);
}

export function drawStartingSeat(seats,random) {
  return seats[Math.floor(random()*seats.length)].id;
}

export function handReceipts(seats,size,draw) {
  const receipts = [];
  for (let index=0; index<size; index++) {
    for (const seat of seats) {
      const id = draw(seat,index);
      if (id!=null) receipts.push({seat,id});
    }
  }
  return receipts;
}
