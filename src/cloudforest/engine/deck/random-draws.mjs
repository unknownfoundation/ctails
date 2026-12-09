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
