// Each reachable sharing of places has an explicit expected scoreboard.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cards, game } from "../../../../fixtures/cloudforest/sheet-table.mjs";
import { ladderGame as ladder } from "../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { buildScene as buildSceneOf } from "../../../../../src/cloudforest/features/table/managers/scene-presentation.mjs";
import { shared } from "../../../../fixtures/cloudforest/sheet-table.mjs";
import { collectGame as collect } from "../../../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { lastCardGame } from "../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";

const UNREACHABLE_PATTERN = /unreachable/i;

const scoreboards = [
	[],
	[["one-seat", [1]]],
	[
		["one", [1, 2]],
		["all-tied", [1, 1]],
	],
	[
		["one", [1, 2, 3]],
		["shared-first-2", [1, 1, 3]],
		["all-tied", [1, 1, 1]],
		["shared-second", [1, 2, 2]],
	],
	[
		["one", [1, 2, 3, 4]],
		["shared-first-2", [1, 1, 3, 4]],
		["shared-first-3", [1, 1, 1, 4]],
		["all-tied", [1, 1, 1, 1]],
		["shared-second", [1, 2, 2, 2]],
	],
];
describe("End matrix", () => {
	for (const rule of [lastCardGame, ladder, collect])
		for (const end of ["early", "decks"]) {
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
							end === "decks" &&
							outcome === "shared-first-2" &&
							count === 4
								? [0, 2, 1, 3]
								: table.seats.map((_, i) => i);
						const expected = places.map((place, index) => [
							table.seats[order[index]].id,
							place,
						]);
						assert.equal(
							ended.endReason,
							end === "decks" ? "decks-spent" : rule.endReasons[0],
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
				end: "decks",
				outcome: "shared-first-2",
			}),
		new RegExp(UNREACHABLE_PATTERN),
	);
});
