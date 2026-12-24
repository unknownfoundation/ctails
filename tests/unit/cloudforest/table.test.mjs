// Keep shared action, clock and checkpoint contracts on the live game engines.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { flashGame as flash } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { card } from "./fixtures.mjs";
import { makeDeck, startBoardGame } from "./board-game-position.mjs";

const ladderTable = (options) =>
	startBoardGame(ladder, { count: 10, cards: makeDeck(28), ...options });

describe("Shared table transitions", () => {
	it("a stale revision or wrong seat changes neither the table nor the clock", () => {
		const position = ladderTable();
		const table = position.table;
		const [choose] = position.actions("play");
		const action = {
			...choose,
			tableId: table.tableId,
			revision: table.revision,
			now: 5000,
		};
		for (const changed of [
			{ revision: table.revision + 1 },
			{ tableId: "another-table" },
			{ seat: "unknown" },
			{ id: "unknown" },
		]) {
			assert.deepEqual(position.engine.step(table, { ...action, ...changed }), {
				table,
				events: [],
			});
		}
		assert.equal(table.activeMs, 0);
		assert.deepEqual(table.ledger.attempts, []);
	});

	it("an invalid Start emits no opening receipts", () => {
		const position = ladderTable();
		const { table, engine } = position;
		const draft = {
			game: "ladder",
			seats: table.seats,
			areas: ["one"],
			height: 10,
			way: "aloud",
			answerSeconds: 120,
		};
		const opening = { tableId: "rejected", seed: 17, now: 0 };
		for (const changed of [
			{ height: 12 },
			{ areas: [] },
			{ areas: ["unknown"] },
			{ answerSeconds: 60.5 },
			{ way: "none" },
		]) {
			assert.deepEqual(engine.start({ ...draft, ...changed }, opening), {
				table: null,
				events: [],
			});
		}
	});

	it("pausing an open answer settles time once and keeps the same question", async () => {
		const position = ladderTable();
		position.act("play", {}, 1000);
		const question = position.table.question;
		position.act("pause", {}, 1500);
		const time = position.table.answerLeftMs;
		assert.equal(time, 118500);
		assert.deepEqual(position.actions("show"), []);
		const restored = await position.restore();
		assert.deepEqual(restored.table.question, question);
		assert.equal(restored.table.answerLeftMs, time);
		position.act("resume", {}, 50000);
		assert.equal(position.table.answerLeftMs, time);
		assert.equal(position.table.activeMs, 2500);
	});

	it("a revealed miss carries references from the question that was asked", () => {
		const cards = [card("single")];
		const position = startBoardGame(flash, { seats: 1, cards });
		while (!position.table.report) {
			position.answer("wrong");
			position.act("next");
		}
		const { report } = position.table;
		assert.equal(report.reason, "board-empty");
		assert.equal(report.completedTurns, 20);
		assert.equal(report.misses.length, 20);
		for (const { id, reference } of report.misses) {
			assert.equal(id, cards[0].id);
			assert.deepEqual(reference, {
				area: "one",
				service: "svc",
				pointers: ["single/line"],
			});
		}
	});

	it("the same seed gives the same physical opening and next question in either input order", () => {
		const cards = makeDeck(28);
		const first = ladderTable({ seed: 17, cards, way: "pick" });
		const second = ladderTable({
			seed: 17,
			cards: cards.toReversed(),
			way: "pick",
		});
		assert.deepEqual(first.table, second.table);
		first.act("play");
		second.act("play");
		assert.deepEqual(first.table.question, second.table.question);
	});
});
