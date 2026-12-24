// Projects the validated values named by the Forest's text marks.
import { findSeatRange } from "../../../engine/offer.mjs";

export const buildRuleFields = ({ games, shared }) => {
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
};
