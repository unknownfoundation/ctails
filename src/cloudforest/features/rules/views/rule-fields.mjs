// Projects the validated values named by the Forest's text marks.
import { findSeatRange } from "../../../engine/offer.mjs";

const CONFIG_FIELDS = "cloudforest/config#";
export const buildRuleSource = (path) => ({ setting: CONFIG_FIELDS + path });
export const buildGameRuleSource = (game, path) =>
	buildRuleSource("games." + game + "." + path);

export function buildRuleFields({ games, shared }) {
	return {
		shared,
		games: Object.fromEntries(
			Object.entries(games).map(([id, game]) => [
				id,
				{
					...game,
					seatRange: findSeatRange(game.seats),
				},
			]),
		),
	};
}
