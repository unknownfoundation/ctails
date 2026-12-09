// A pointer selects the only recoverable checkpoint.
import { GAME } from '../engine/offer.mjs';

export const CURRENT_GAME_KEY = 'cloudforest.current-table-key';
const GAME_KEYS=Object.freeze({
  [GAME.lastCard]:'cloudforest.table-checkpoint.v18.last-card',
  [GAME.ladder]:'cloudforest.table-checkpoint.v18.ladder',
  [GAME.collect]:'cloudforest.table-checkpoint.v18.collect',
  [GAME.flash]:'cloudforest.table-checkpoint.v18.flash',
});
export const RETIRED_GAME_KEYS=Object.freeze([
  'cloudforest.game.current','cloudforest.game.v18.last-card','cloudforest.game.v18.ladder','cloudforest.game.v18.collect','cloudforest.game.v18.flash',
  'cloudforest.game.v17.last-card','cloudforest.game.v17.ladder','cloudforest.game.v17.collect','cloudforest.game.v15.flash',
  'cloudforest.game.v16.last-card','cloudforest.game.v16.ladder','cloudforest.game.v15.collect'
]);
export const snapshotKey = game => Object.hasOwn(GAME_KEYS,game) ? GAME_KEYS[game] : null;
export const snapshotVersion = game => {
  const key=snapshotKey(game);
  return key===null ? null : Number(/\.v(\d+)\./.exec(key)[1]);
};
export const snapshotKeys = new Set(Object.values(GAME_KEYS));

export function isSnapshot(table,key) {
  const expected=snapshotKey(table?.game);
  return expected!==null && key===expected && table.v===snapshotVersion(table.game) &&
    typeof table.tableId==='string' && table.tableId.length>0 &&
    Number.isSafeInteger(table.revision) && table.revision>=0 && typeof table.phase==='string' &&
    Array.isArray(table.seats) && Array.isArray(table.areas) && typeof table.answerMs==='number';
}

export function samePosition(first,second) {
  if (first===null || second===null) return first===second;
  return first.tableId===second.tableId && first.game===second.game && first.revision===second.revision;
}

