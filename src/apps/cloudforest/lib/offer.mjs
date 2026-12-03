// Setup offers every configured seat count and height with a selected area.
export const GAME_LAST_CARD = 'last-card';
export const GAME = Object.freeze({lastCard:GAME_LAST_CARD,collect:'collect',ladder:'ladder',flash:'flash'});
export const SPOKEN_WAY = 'aloud';

export const isOfferReady = (rule,offer) => Boolean(offer && !offer.reasons.length);

export function defaultOfferCount(rule,offer) {
  return rule.heights ? offer.counts[Math.floor(offer.counts.length/2)] : undefined;
}

export function seatRange(seats) {
  const counts = seats.filter(Number.isInteger);
  return {minimum:Math.min(...counts),maximum:Math.max(...counts)};
}

export function catalogueOffer(rule) {
  if (!Object.values(GAME).includes(rule.id)) throw new Error('Unknown offer game '+rule.id);
  return {capable:rule.enabled,enabled:rule.enabled,reasons:[]};
}

export function selectedOffer({rule,cards,seats,areas,histories={}}) {
  const populated=[...new Set(cards.map(card=>card.area))];
  const selection=areas ?? populated;
  const pool=cards.filter(card=>selection.includes(card.area));
  const reasons=[];
  if (!rule.enabled) reasons.push({code:'owner-disabled'});
  if (!rule.seats.includes(seats)) reasons.push({code:'unsupported-seats'});
  if (!selection.length) reasons.push({code:'empty-selection'});
  const restart=pool.length>0 && pool.every(card=>(histories[card.area] ?? []).includes(card.id));
  const counts=rule.heights ?? [];
  return {areas:selection,seats,pool,reasons,restart,counts,...(rule.heights && {menu:counts})};
}
