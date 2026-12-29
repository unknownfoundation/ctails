// Each reachable sharing of places has an explicit expected scoreboard.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	ladderGame as ladder,
	lastCardGame,
} from "../../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { PILE_LAYER_COUNT } from "../../../../../src/cloudforest/config/table-motion.mjs";
import { collectGame as collect } from "../../../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { buildTableScene as buildSceneOf } from "../../../../../src/cloudforest/features/table/engine/table-scene.mjs";
import {
	cards,
	game,
	shared,
} from "../../../../fixtures/cloudforest/sheet-table.mjs";

const UNREACHABLE_PATTERN = /unreachable/i;

const scoreboards = [
	[],
	[["one-player", [1]]],
	[
		["one-winner", [1, 2]],
		["all-share-first", [1, 1]],
	],
	[
		["one-winner", [1, 2, 3]],
		["two-share-first", [1, 1, 3]],
		["all-share-first", [1, 1, 1]],
		["two-share-second", [1, 2, 2]],
	],
	[
		["one-winner", [1, 2, 3, 4]],
		["two-share-first", [1, 1, 3, 4]],
		["three-share-first", [1, 1, 1, 4]],
		["all-share-first", [1, 1, 1, 1]],
		["two-share-second", [1, 2, 2, 2]],
	],
];
describe("End matrix", () => {
	for (const rule of [lastCardGame, ladder, collect])
		for (const end of ["early", "decks-empty"]) {
			for (const count of rule === ladder ? [1, 2, 3, 4] : [2, 3, 4])
				for (const [outcome, places] of scoreboards[count]) {
					it([rule.id, end, count, outcome].join(" "), async () => {
						const { buildScriptedEnd: scriptedEnd } = await import(
							"../../../../../src/cloudforest/build/review-states/scripted-end.mjs"
						);
						const { table } = game({ id: rule.id, seats: count, length: 5 });
						const ended = scriptedEnd(table, rule, { cards, end, outcome });
						const order =
							rule === collect &&
							end === "decks-empty" &&
							outcome === "two-share-first" &&
							count === 4
								? [0, 2, 1, 3]
								: table.seats.map((_, i) => i);
						const expected = places.map((place, index) => [
							table.seats[order[index]].id,
							place,
						]);
						assert.equal(
							ended.endReason,
							end === "decks-empty" ? "decks-spent" : rule.endReasons[0],
						);
						assert.deepEqual(
							rule
								.rank(ended)
								.flatMap((group) => group.seats.map((id) => [id, group.place])),
							expected,
						);
						assert.deepEqual(
							ended.report.places.map((row) => [row.seat, row.place]),
							expected,
						);
						const scene = buildSceneOf(ended, [], {
							pileLayerCount: PILE_LAYER_COUNT,
							actions: [],
							variants: shared.owlVariants,
							rule,
						});
						assert.deepEqual(
							scene.stumps,
							expected.map(([seat, place]) => ({
								seat,
								place,
								animated: place === 1,
							})),
						);
						// the heading names the winners, so the line under it says only how the game ended, whoever shares a place
						assert.equal(scene.endOwl.key, `ended.${ended.endReason}`);
					});
				}
		}
});

it("refuses an unreachable sharing before scripting scores", async () => {
	const { buildScriptedEnd: scriptedEnd } = await import(
		"../../../../../src/cloudforest/build/review-states/scripted-end.mjs"
	);
	const { table } = game({ id: "collect", seats: 2, length: 5 });
	assert.throws(
		() =>
			scriptedEnd(table, collect, {
				cards,
				end: "decks-empty",
				outcome: "two-share-first",
			}),
		new RegExp(UNREACHABLE_PATTERN),
	);
});
