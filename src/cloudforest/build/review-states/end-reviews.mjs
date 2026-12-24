// These are competition places. A shared first names its size only when another seat finishes behind it.
import { GAME } from "../../consts/game-vocabulary.mjs";
import { ruleBook } from "../content/page-data.mjs";

const THREE_SEATS = 3;
export const FOUR_SEATS = 4;
export function listEndOutcomes(seats) {
	if (seats === 1) return ["one-seat"];
	return [
		"one",
		...(seats >= THREE_SEATS ? ["shared-first-2", "shared-second"] : []),
		...(seats === FOUR_SEATS ? ["shared-first-3"] : []),
		"all-tied",
	];
}

export let endReviews;
export function startEndReviews() {
	endReviews = [GAME.lastCard, GAME.ladder, GAME.collect, GAME.flash].flatMap(
		(game) =>
			ruleBook.games[game].seats.map(Number).flatMap((seats) =>
				(game === GAME.flash ? ["board-empty"] : ["early", "decks"]).flatMap(
					(end) =>
						listEndOutcomes(seats).map((outcome) => ({
							game,
							seats,
							end,
							outcome,
							state:
								"?screen=end&game=" +
								game +
								"&seats=" +
								seats +
								"&end=" +
								end +
								"&outcome=" +
								outcome,
						})),
				),
			),
	);
}
