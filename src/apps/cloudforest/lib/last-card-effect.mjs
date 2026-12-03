// Preview and settle the same rule effect without changing the hand or stock.
export const LAST_CARD_QUEEN='queen';
export const LAST_CARD_JOKER='joker';
export const LAST_CARD_NUMBER='number';
export const LAST_CARD_RIGHT='right';

export function pendingCardEffect({kind,outcome,remaining,rule}) {
  if (outcome && outcome!==LAST_CARD_RIGHT) return {kind:'penalty',count:kind==='king'?rule.kingDrawCount:rule.wrongDrawCount};
  if (kind===LAST_CARD_NUMBER || !remaining && (kind===LAST_CARD_QUEEN || kind===LAST_CARD_JOKER)) return null;
  const count={jack:rule.jackSkipCount,queen:rule.queenExtraCount,king:rule.kingDrawCount}[kind];
  return count===undefined ? {kind} : {kind,count};
}

export function questionCardEffect(table,outcome) {
  const question=table.question;
  const {kind}=table.cardPlaces[question.placeId];
  const remaining=table.zones['hand:'+question.seats[0]].length;
  return pendingCardEffect({kind,outcome,remaining,rule:table.rules.game});
}
