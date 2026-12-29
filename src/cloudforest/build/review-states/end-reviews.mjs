// These are competition places. A shared first names its size only when another seat finishes behind it.
import { GAME, PAGE_SCREEN } from "../../consts/game-vocabulary.mjs";
import { HOME_PAGE } from "../../consts/resource-addresses.mjs";
import { readForestParameterNames } from "../content/page-addresses.mjs";
import { ruleBook } from "../content/page-data.mjs";
import { config } from "../content/page-settings.mjs";

export const END_REVIEW = Object.freeze({
	early: "early",
	decks: "decks-empty",
	board: "board-empty",
});

export const END_OUTCOME = Object.freeze({
	one: "one-winner",
	oneSeat: "one-player",
	sharedFirstTwo: "two-share-first",
	sharedFirstThree: "three-share-first",
	sharedSecond: "two-share-second",
	allTied: "all-share-first",
});

export const THREE_SEATS = 3;

export let endReviews;

export const listEndOutcomes = (seats) => {
	if (seats === 1) return [END_OUTCOME.oneSeat];
	return [
		END_OUTCOME.one,
		...(seats >= THREE_SEATS
			? [END_OUTCOME.sharedFirstTwo, END_OUTCOME.sharedSecond]
			: []),
		...(seats > THREE_SEATS ? [END_OUTCOME.sharedFirstThree] : []),
		END_OUTCOME.allTied,
	];
};

export const buildEndReviewRecords = () => {
	const names = readForestParameterNames();
	endReviews = config.games.flatMap((game) =>
		ruleBook.games[game].seats.map(Number).flatMap((seats) =>
			(game === GAME.flash
				? [END_REVIEW.board]
				: [END_REVIEW.early, END_REVIEW.decks]
			).flatMap((end) =>
				listEndOutcomes(seats).map((outcome) => ({
					game,
					seats,
					end,
					outcome,
					state:
						"?" +
						names.screen +
						"=" +
						PAGE_SCREEN.end +
						"&" +
						names.game +
						"=" +
						game +
						"&" +
						names.seats +
						"=" +
						seats +
						"&" +
						names.finish +
						"=" +
						end +
						"&" +
						names.places +
						"=" +
						outcome,
				})),
			),
		),
	);
};

export const buildEndingReviewRows = () => {
	return endReviews
		.filter(
			(row) =>
				row.outcome === END_OUTCOME.one || row.outcome === END_OUTCOME.oneSeat,
		)
		.map(({ game, seats, end }) => ({
			game,
			seats,
			end,
			outcomes: endReviews
				.filter(
					(row) => row.game === game && row.seats === seats && row.end === end,
				)
				.map(({ state, outcome }) => ({ address: HOME_PAGE + state, outcome })),
		}));
};
