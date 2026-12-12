// Collect finishers place above the rest, and among them their final hands decide, whoever finished first.
import assert from "node:assert/strict";
import { it } from "node:test";
import { game } from "./sheet-table.mjs";
import { collectGame as collect } from "../../../src/cloudforest/engine/games/game-collect.mjs";
import { buildRankedReportRows as rankedReportRows } from "../../../src/cloudforest/engine/table-rank.mjs";

it("two Collect finishers place above the rest, ordered by their final hands", () => {
	const { table } = game("collect", 3, undefined, undefined, undefined, {
		services: 5,
	});
	const seats = table.seats.map((s) => s.id);
	const standings = [4, 5, 1];
	for (const [index, seat] of seats.entries()) {
		const held = table.zones["hand:" + seat];
		for (const [slot, id] of held.entries())
			table.cardPlaces[id] = {
				...table.cardPlaces[id],
				kind: "number",
				service:
					slot < standings[index] ? table.collect.aims[seat][slot] : "neutral",
			};
	}
	table.finishingRound = { reached: seats.slice(0, 2), toPlay: [] };
	assert.deepEqual(collect.rank(table), [
		{ place: 1, seats: [seats[1]], points: 5 },
		{ place: 2, seats: [seats[0]], points: 4 },
		{ place: 3, seats: [seats[2]], points: 1 },
	]);
	const rows = rankedReportRows(table, collect);
	assert.deepEqual(
		rows.map((row) => [row.seat, row.place, row.keys[0]]),
		[
			[seats[1], 1, 5],
			[seats[0], 2, 4],
			[seats[2], 3, 1],
		],
	);
});
