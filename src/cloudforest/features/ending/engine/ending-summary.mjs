// Group the engine’s placed rows without ranking seats again.

import { GAME } from "../../../consts/game-vocabulary.mjs";
import { isSharedPlace } from "../../../engine/table-seats.mjs";

// The first place occupies the third column; other places alternate to its left and right.
const awardSlotsIndex = [3, 2, 4, 1];

const ENDING_UNITS = Object.freeze({
	[GAME.lastCard]: "rightAnswers",
	[GAME.collect]: "collect",
	[GAME.ladder]: "rung",
	[GAME.flash]: "points",
});

const headings = [
	"end.solo",
	"end.winner",
	"end.twoWinners",
	"end.threeWinners",
	"end.fourWinners",
];

export const buildEndingSummary = (tablePosition, names) => {
	const { report } = tablePosition;
	const unit = ENDING_UNITS[tablePosition.game];
	if (!unit) throw new Error(`No ending unit for ${tablePosition.game}`);
	const animals = new Map(
		tablePosition.seats.map((seat) => [seat.id, seat.animals[0]]),
	);
	const counts = tablePosition.answerCounts;
	const { firstPlace } = tablePosition.rules.shared;
	const groups = [];
	for (const row of report.places) {
		const name = names[row.seat],
			animal = animals.get(row.seat);
		if (!(name && animal)) throw new Error(`No ending seat ${row.seat}`);
		if (groups.at(-1)?.place !== row.place) {
			groups.push({
				place: row.place,
				first: row.place === firstPlace,
				firstPlace,
				badge: tablePosition.seats.length > 1,
				seats: [],
			});
		}
		// Where the score is the right answers, a second count of them would repeat it.
		groups.at(-1).seats.push({
			id: row.seat,
			name,
			animal,
			score: row.keys[0],
			right: counts[row.seat].rightAnswers,
			showsRight: unit !== "rightAnswers",
			missed: counts[row.seat].missedAnswers,
			turnMs: row.turnMs,
		});
	}
	const winners =
		tablePosition.seats.length > 1
			? groups.find((group) => group.first).seats.map((seat) => seat.name)
			: [];
	const headingNames = winners.map((name) => name.replaceAll(" ", "\u00a0"));
	const [first, second] = headingNames;
	const buildWinnerFields = () => {
		if (winners.length === 1) {
			return { name: first };
		}
		if (winners.length === 2) {
			return { first, second };
		}
		return {};
	};
	const heading = {
		key: headings[winners.length],
		fields: buildWinnerFields(),
	};
	for (const group of groups) {
		group.shared = isSharedPlace(report.places, group.place);
		group.split =
			winners.length === 1 && group.place === firstPlace + 1 && group.shared;
		// a lone first place, a solo game's included, stands in the middle slot with the others around it
		group.slots =
			groups[0].seats.length === 1
				? awardSlotsIndex.slice(
						group.place - firstPlace,
						group.place - firstPlace + group.seats.length,
					)
				: [];
		if (group.split) {
			group.firstSharedSlot = Math.min(...group.slots);
			group.lastSharedEdge = Math.max(...group.slots) + 1;
		}
	}
	const misses = report.misses.map((row) => ({
		id: row.id,
		seat: row.seat,
		count: row.count ?? 1,
		name: names[row.seat],
		animal: animals.get(row.seat),
	}));
	// The award slots put the winner in the third column with the others around it. An odd count of seats fills columns
	// around the third of five; an even count fills from the third leftwards, so its grid is four wide and the podium still
	// stands centred on the page.
	const awardColumns =
		tablePosition.seats.length % 2 === 0
			? awardSlotsIndex.length
			: awardSlotsIndex.length + 1;
	return {
		unit,
		groups,
		winners,
		heading,
		misses,
		awardColumns,
		activeMs: report.activeMs,
		completedTurns: report.completedTurns,
	};
};
