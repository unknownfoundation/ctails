import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import {
	bindTableSeats,
	gameData,
	startGameTables,
} from "../../../../../../src/cloudforest/adapters/game-tables.mjs";
import { ruleBook } from "../../../../../../src/cloudforest/build/content/page-data.mjs";
import { startBoardViews } from "../../../../../../src/cloudforest/deferred-table.mjs";
import { buildSeatsForTable } from "../../../../../../src/cloudforest/engine/table-seats.mjs";
import { resolveTableArrangement } from "../../../../../../src/cloudforest/features/layout/layout.mjs";
import { bindBoardViews } from "../../../../../../src/cloudforest/features/table/managers/deferred-board-views.mjs";
import { buildLadderBoardPresentation as renderLadderBoard } from "../../../../../../src/cloudforest/features/table/managers/game-board-presentation.mjs";
import {
	applyTableHandArrangement,
	bindTableScenery,
} from "../../../../../../src/cloudforest/features/table/managers/table-scenery.mjs";
import { applyTableSeats } from "../../../../../../src/cloudforest/features/table/managers/table-seat-painting.mjs";
import { applyTableWords } from "../../../../../../src/cloudforest/shared/script-word-book.mjs";
import {
	chunks,
	setup,
} from "../../../../../fixtures/cloudforest/compose-pages-fixture.mjs";
import { tableSceneFor } from "../../../../../fixtures/cloudforest/scene-fixture.mjs";
import { game } from "../../../../../fixtures/cloudforest/sheet-table.mjs";

describe("Ladder rung bars", () => {
	let paint, surface;
	beforeEach((test) => {
		const { page } = setup("screen=setup&step=game&game=last-card", test);
		applyTableWords(chunks.table.words);
		startBoardViews();
		bindTableScenery({ resolveArrangement: resolveTableArrangement });
		surface = page.getElementById("table");
		surface.innerHTML = chunks.table.board;
		bindTableSeats(surface.querySelectorAll(".seat"));
		bindBoardViews({
			readSetupNameSuggestions: () => ["Ada", "Bee", "Cee", "Dee"],
		});
		paint = (position) => {
			applyTableHandArrangement(position);
			applyTableSeats(position, tableSceneFor(position), {
				paintCard: ({ id, existing }) => {
					const row = existing ?? page.createElement("li");
					row.dataset.card = id;
					return row;
				},
			});
		};
	});

	it("the painted plate names the player, rung and answer totals, with the turn on one seat", () => {
		const engine = game({ id: "ladder", seats: 2, length: 10 }).engine;
		const table = engine.start(
			{
				game: "ladder",
				seats: buildSeatsForTable(2, ["fox", "hare"]),
				way: "aloud",
				height: 10,
				answerSeconds: 120,
			},
			{ seed: 17, tableId: "sheet", now: 0 },
		).table;
		const actor = table.turnSeat;
		table.ladder.rungs[actor] = 3;
		table.answerCounts[actor] = { rightAnswers: 4, missedAnswers: 2 };
		paint(table);
		const seat = surface.querySelector(`[data-seat="${actor}"]`);
		assert.equal(seat.classList.contains("is-turn"), true);
		assert.equal(
			seat.querySelector(".who b").textContent,
			actor === table.seats[0].id ? "Ada" : "Bee",
		);
		assert.equal(surface.querySelectorAll(".seat.is-turn").length, 1);
		assert.equal(
			seat.querySelector(".answer-counts").textContent,
			"4 right 2 missed",
		);
		assert.ok(seat.textContent.includes("Rung 3 of 10"));
		const otherId = table.seats.find((player) => player.id !== actor).id;
		const other = surface.querySelector(`[data-seat="${otherId}"]`);
		assert.equal(
			other.querySelector(".answer-counts").textContent,
			"0 right 0 missed",
		);
	});
	it("the first rung of a ladder starting at one leaves the progress bar empty", () => {
		const engine = game({ id: "ladder", seats: 2, length: 5 }).engine;
		const table = engine.start(
			{
				game: "ladder",
				seats: buildSeatsForTable(2, ["fox", "hare"]),
				way: "aloud",
				height: 5,
				answerSeconds: 120,
			},
			{ seed: 17, tableId: "sheet", now: 0 },
		).table;
		table.rules.game.base = 1;
		for (const seat of table.seats) table.ladder.rungs[seat.id] = 1;
		const actor = table.turnSeat;
		for (const [rung, expected] of [
			[1, 0],
			[4, 3],
		]) {
			table.ladder.rungs[actor] = rung;
			paint(table);
			const meter = surface.querySelector(
				`[data-seat="${actor}"] .rung-bar progress`,
			);
			assert.equal(Number(meter.value), expected);
			assert.equal(meter.max, 5);
		}
	});

	it("a game with a stacked arrangement puts its acting hand first even on a wide screen", () => {
		const page = surface.ownerDocument;
		const layout = {
			...gameData.layout,
			games: {
				...gameData.layout.games,
				ladder: { ...gameData.layout.games.ladder, arrangement: "stacked" },
			},
		};
		page.getElementById("game-data").textContent = JSON.stringify({
			...gameData,
			layout,
		});
		let screenReads = 0;
		startGameTables(() => {
			screenReads++;
			return "wide";
		});
		bindTableSeats(surface.querySelectorAll(".seat"));
		const { engine } = game({ id: "ladder", seats: 3, length: 10 });
		const { table } = engine.start(
			{
				game: "ladder",
				seats: buildSeatsForTable(3, ["fox", "hare", "owl"]),
				way: "aloud",
				height: 10,
				answerSeconds: 120,
			},
			{ seed: 17, tableId: "sheet", now: 0 },
		);
		table.turnSeat = table.seats[1].id;
		paint(table);

		assert.equal(
			surface.querySelector(`[data-seat="${table.turnSeat}"]`).dataset.at,
			"bottom",
		);
		assert.equal(screenReads, 1);
	});
	it("paints each Ladder rung against its target as a seat climbs and drops, the figures on the plate and none on the bar", () => {
		for (const count of ruleBook.games.ladder.seats)
			for (const target of [5, 10, 15]) {
				const engine = game({
					id: "ladder",
					seats: count,
					length: target,
				}).engine;
				const t = engine.start(
					{
						game: "ladder",
						seats: buildSeatsForTable(count, ["fox", "hare", "owl", "bear"]),
						way: "aloud",
						height: target,
						answerSeconds: 120,
					},
					{ seed: 17, tableId: "sheet", now: 0 },
				).table;
				for (const { id } of t.seats) {
					const bar = surface.querySelector(`[data-seat="${id}"] .rung-bar`);
					for (const rung of [0, 2, 1, target]) {
						t.ladder.rungs[id] = rung;
						paint(t);
						const progress = bar.querySelector("progress");
						assert.deepEqual(
							[bar.hidden, Number(progress.value), progress.max],
							[false, rung, target],
						);
					}
				}
				assert.equal(renderLadderBoard({ tablePosition: t }).html, "");
			}
	});
});
