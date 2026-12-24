import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
import "../../../../../../src/cloudforest/features/table/managers/seats.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { startPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-painting.mjs";
import { tableSceneFor } from "../../../../../fixtures/cloudforest/scene-fixture.mjs";
import { game } from "../../../../../fixtures/cloudforest/sheet-table.mjs";
import {
	parseScript,
	readScriptNodes,
	readString,
} from "../../../../../../scripts/shared/syntax/read-program.mjs";
import { resolveSourceUrl } from "../../../../../../scripts/shared/testing/roots.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-scenery.mjs";
import { readFileSync } from "node:fs";
import { buildLadderBoardPresentation as renderLadderBoard } from "../../../../../../src/cloudforest/features/table/managers/game-board-presentation.mjs";
import { ruleBook } from "../../../../../../src/cloudforest/build/content/page-data.mjs";

describe("The playing table at the page boundary", () => {
	it("seats every Last card player at the playable bottom slot on their phone turn", () => {
		const ring = ["bottom", "left", "top", "right"];
		const els = ring.map((at, i) => ({ dataset: { seat: String(i + 1), at } }));
		const position = runForestModules({
			paths: ["features/table/managers/seats.mjs"],
			source: "\n(t,phone)=>applyHandPositions(t,phone)",
			sandbox: {
				tableSeats: els,
				ring,
				GAME_LAST_CARD: "last-card",
			},
		});
		for (const ids of [
			["1", "3"],
			["1", "2", "3"],
			["1", "2", "3", "4"],
		]) {
			for (const turnSeat of ids) {
				const table = {
					game: "last-card",
					rules: { game: { handSize: 2 } },
					turnSeat,
					seats: ids.map((id) => ({ id })),
				};
				position(table, true);
				assert.equal(
					els.find((el) => el.dataset.seat === turnSeat).dataset.at,
					"bottom",
				);
				assert.equal(new Set(els.map((el) => el.dataset.at)).size, 4);
				position(table, false);
				assert.deepEqual(
					els.map((el) => el.dataset.at),
					ring,
				);
			}
		}
	});
});

startPageInputs();

{
	startPageInputs();

	const features = new URL(
		"../../../../../../src/cloudforest/",
		import.meta.url,
	);

	const read = (file) =>
		readFileSync(resolveSourceUrl(new URL(file, features)), "utf8");

	describe("The slots on the playing table", () => {
		it("paints each Ladder rung against its target as a seat climbs and drops, the figures on the plate and none on the bar", () => {
			const nodes = [
				"features/table/managers/table-opening.mjs",
				"features/table/managers/table-session-actions.mjs",
				"features/table/managers/table-seat-painting.mjs",
				"features/table/managers/table-leaving.mjs",
			].flatMap((path) =>
				[...readScriptNodes(parseScript(read(path), path))].map(
					({ node }) => node,
				),
			);
			assert.ok(
				nodes.some(
					(node) =>
						node.type === "VariableDeclarator" &&
						node.id.name === "PLATE_RUNG_FIELD" &&
						readString(node.init) === "rungOf",
				),
			);
			assert.ok(
				nodes.some(
					(node) =>
						node.type === "CallExpression" &&
						node.callee.name === "paintScoreLine" &&
						node.arguments[0]?.name === "score" &&
						node.arguments[1]?.callee?.name === "buildPlayScore" &&
						node.arguments[1].arguments
							.map((argument) => argument.name)
							.join(",") === "tablePosition,rank" &&
						node.arguments[2]?.properties.some(
							(property) =>
								property.key.name === "target" &&
								property.value.callee?.name === "String" &&
								property.value.arguments[0]?.object?.name === "tablePosition" &&
								property.value.arguments[0]?.property?.name === "height",
						),
				),
			);
			for (const count of ruleBook.games.ladder.seats)
				for (const target of [5, 10, 15]) {
					const t = game({ id: "ladder", seats: count, length: target }).table;
					for (const { id } of t.seats) {
						const bar = {
							hidden: true,
							querySelector(selector) {
								return selector === "progress" ? this.progress : null;
							},
							progress: {},
						};
						const paint = runForestModules({
							paths: ["features/table/managers/table-painting.mjs"],
							source: "paintRungBar",
							sandbox: {},
							options: {
								skipInitializers: [
									"features/table/managers/table-painting.mjs",
								],
							},
						});
						for (const rung of [0, 2, 1, target]) {
							t.ladder.rungs[id] = rung;
							paint(bar, tableSceneFor(t).plates[id], target);
							assert.deepEqual(
								[bar.hidden, bar.progress.value, bar.progress.max],
								[false, rung, target],
							);
						}
					}
					assert.equal(renderLadderBoard({ tablePosition: t }).html, "");
				}
		});

		it("a right answer advances only the acting plate on a four-seat, fifteen-rung Ladder", () => {
			const ladder = game({ id: "ladder", seats: 4, length: 15 });
			const acting = ladder.table.turnSeat;
			const before = tableSceneFor(ladder.table);
			assert.deepEqual(
				Object.values(before.plates).map((plate) => plate.rung),
				[0, 0, 0, 0],
			);
			ladder.playCard();
			ladder.answer("right");
			const scene = tableSceneFor(ladder.table);
			for (const { id } of ladder.table.seats) {
				if (id === acting) assert.ok(scene.plates[id].rung > 0);
				else assert.equal(scene.plates[id].rung, 0);
			}
			assert.equal(ladder.table.height, 15);
			assert.equal(renderLadderBoard({ tablePosition: ladder.table }).html, "");
		});

		it("opens and closes a waiting hand through its plate button", () => {
			const hand = {
				clientWidth: 320,
				scrollWidth: 520,
				toggleAttribute(key, value) {
					this[key] = value;
				},
			};
			const toggle = runForestModules({
				paths: [
					"features/table/managers/seats.mjs",
					"features/table/managers/table-scenery.mjs",
				],
				source: "\napplyWaitingHandToggle",
				sandbox: { SEAT: ".seat", HAND: ".hand", findElement: () => hand },
			});
			const attributes = new Set();
			const seat = {
				toggleAttribute(key) {
					if (attributes.delete(key)) return false;
					attributes.add(key);
					return true;
				},
			};
			const button = {
				closest: (selector) => (selector === ".seat" ? seat : null),
				setAttribute(key, value) {
					this[key] = value;
				},
			};
			for (const open of [true, false]) {
				toggle(button);
				assert.equal(attributes.has("data-hand-open"), open);
				assert.equal(button["aria-expanded"], String(open));
				assert.equal(hand["data-hand-scroll"], true);
				assert.equal(hand.tabIndex, 0);
			}
		});
	});
}
