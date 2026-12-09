// Projects the validated values named by the Forest's text marks.
import { seatRange } from '../../engine/offer.mjs';

const CONFIG_FIELDS = 'cloudforest/config#';
export const ruleSource = path => ({setting:CONFIG_FIELDS + path});
export const gameRuleSource = (game,path) => ruleSource('games.' + game + '.' + path);

export function ruleFields({games,shared}) {
  return {
    shared,
    games:Object.fromEntries(Object.entries(games).map(([id,game]) => [id, {
      ...game, seatRange:seatRange(game.seats)
    }]))
  };
}
