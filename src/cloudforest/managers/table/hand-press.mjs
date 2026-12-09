// A touch can set a card forward only when the card is legal.
export function handPress({legal,touch,revealed}) {
  if (!legal) return 'ignore';
  return touch && !revealed ? 'reveal' : 'play';
}
