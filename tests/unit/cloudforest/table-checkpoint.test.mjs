// A fixed Flash board restores at the same position or retires an incompatible checkpoint.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { flashGame as flash } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { collectGame as collect } from "../../../src/cloudforest/engine/games/game-collect.mjs";
import { savedGame } from "../../../src/cloudforest/adapters/checkpoint-store.mjs";
import {
	CURRENT_GAME_KEY,
	isSnapshot,
	snapshotKey,
} from "../../../src/cloudforest/adapters/checkpoint-keys.mjs";
import { samePosition } from "../../../src/cloudforest/engine/checkpoint-version.mjs";
import { storeFixture } from "./fixtures.mjs";
import { makeDeck, startBoardGame } from "./board-game-position.mjs";
import {
	ANSWER_MS,
	BOARD_SIZE as SOLO_BOARD_SIZE,
	START_MS,
	makeCards,
	makeKeeper,
	makeTable,
	step,
} from "./flash-table-fixture.mjs";

const SEATS = 3;
const BOARD_SIZE = 30;
const INCOMPATIBLE = { table: null, events: [] };

function markAfterDeadline(engine, table, now) {
	const shown = step(engine, table, "show", { now }).table;
	const { table: judged } = step(engine, shown, "mark", {
		now,
		fields: { outcome: "right" },
	});
	return judged.results.at(-1).outcome;
}

function describeExpiry(engine, restored) {
	if (!restored) return { restored: false };

	const resumed = step(engine, restored, "resume", { now: START_MS }).table;
	const deadline = START_MS + ANSWER_MS;
	const expire = step(engine, resumed, "clock", { now: deadline });
	const show = engine
		.legalActions(expire.table)
		.some((action) => action.type === "show");
	const outcome = show
		? markAfterDeadline(engine, expire.table, deadline)
		: expire.table.results.at(-1)?.outcome;
	return {
		restored: true,
		millisecondsLeft: expire.table.answerLeftMs,
		phase: expire.table.phase,
		outcome,
	};
}

describe("Flash checkpoint", () => {
	it("reload rejects a live question whose expiry is already recorded", async () => {
		const cards = makeCards(Array(SOLO_BOARD_SIZE).fill("low"));
		const { engine, draft, inputs } = makeTable({ cards, seed: 0 });
		const entries = new Map();
		const { keeper } = makeKeeper(entries);
		const { table } = await keeper.start(engine, draft, inputs);
		const question = await keeper.commit(table, () =>
			step(engine, table, "choose"),
		);
		const key = snapshotKey("flash");
		assert.equal(entries.get(CURRENT_GAME_KEY), key);
		assert.equal(question.table.answerLeftMs, ANSWER_MS);
		assert.ok(
			(await makeKeeper(entries).keeper.restore(engine.validate)).table,
			"The unedited save is resumable",
		);

		const saved = JSON.parse(entries.get(key));
		saved.signalsSent.push(0);
		entries.set(key, JSON.stringify(saved));

		const { table: restored } = await makeKeeper(entries).keeper.restore(
			engine.validate,
		);
		const observed = describeExpiry(engine, restored);
		assert.deepEqual(
			observed,
			{ restored: false },
			"Reject an unrevealed question with an expiry already sent",
		);
	});

	it("admits only the current snapshot under its owning key with a valid identity and shape", () => {
		const snapshot = {
			v: 18,
			game: "flash",
			tableId: "a",
			revision: 0,
			phase: "choose",
			seats: [],
			areas: [],
			answerMs: 60000,
		};
		const key = "cloudforest.table-checkpoint.v18.flash";
		assert.equal(isSnapshot(snapshot, key), true);
		assert.equal(
			isSnapshot(snapshot, "cloudforest.table-checkpoint.v18.ladder"),
			false,
		);
		for (const [field, value] of [
			["v", 14],
			["tableId", ""],
			["tableId", 4],
			["revision", -1],
			["revision", 0.5],
			["phase", 4],
			["seats", {}],
			["areas", {}],
			["answerMs", "60000"],
		])
			assert.equal(
				isSnapshot({ ...snapshot, [field]: value }, key),
				false,
				field,
			);
	});

	it("considers checkpoints equal only when their game, table ID and revision match", () => {
		const position = { game: "flash", tableId: "alpha", revision: 3 };
		assert.doesNotThrow(() => assert.equal(samePosition(null, null), true));
		assert.doesNotThrow(() =>
			assert.equal(samePosition(position, null), false),
		);
		assert.doesNotThrow(() =>
			assert.equal(samePosition(null, position), false),
		);
		assert.equal(samePosition(position, { ...position }), true);
		for (const [field, value] of Object.entries({
			game: "ladder",
			tableId: "beta",
			revision: 4,
		})) {
			assert.equal(
				samePosition(position, { ...position, [field]: value }),
				false,
				field,
			);
		}
	});
	for (const [game, count] of [
		[ladder, 5],
		[collect, 10],
	]) {
		it(
			"F04 restores current " +
				game.id +
				" rules and rejects an unsigned fingerprint",
			async () => {
				const cards = makeDeck(160).map((record, index) => ({
					...record,
					service: "service-" + (index % 8),
				}));
				const position = startBoardGame(game, { count, cards });
				assert.ok(position.table);
				assert.ok((await position.restore()).table);
				assert.deepEqual(
					await position.restore({ ...position.table, ruleFingerprint: 42 }),
					INCOMPATIBLE,
				);
			},
		);
	}
	it("writes format 15 under the format 15 game key", () => {
		const { table, engine } = startBoardGame(flash, {
			seats: SEATS,
			cards: makeDeck(BOARD_SIZE),
		});
		const store = storeFixture();
		const keep = savedGame({
			store,
			exclusive: (operation) => operation(),
			validate: engine.validate,
		});
		assert.equal(keep.commit(null, { table, events: [] }).table, table);
		assert.equal(
			store.getItem("cloudforest.current-table-key"),
			"cloudforest.table-checkpoint.v18.flash",
		);
		assert.equal(
			JSON.parse(store.getItem("cloudforest.table-checkpoint.v18.flash")).v,
			18,
		);
		assert.equal(keep.restore().table?.v, 18);
	});

	for (const [field, value] of Object.entries({
		length: null,
		round: 1,
		deal: 1,
		turnInRound: 0,
		completed: 0,
	})) {
		it("F06 rejects the retired Flash checkpoint field " + field, async () => {
			const position = startBoardGame(flash, { seats: 2, cards: makeDeck(20) });
			assert.ok((await position.restore()).table);
			assert.deepEqual(
				await position.restore({ ...position.table, [field]: value }),
				INCOMPATIBLE,
			);
		});
	}

	it("preserves the judged last card until Continue and refuses changes to its saved time", async () => {
		const position = startBoardGame(flash, {
			count: BOARD_SIZE,
			seats: SEATS,
			cards: makeDeck(BOARD_SIZE),
		});
		for (let turn = 1; turn < BOARD_SIZE; turn++) {
			position.answer("right");
			position.act("next");
		}
		position.act("choose");
		const question = position.table;
		assert.deepEqual(
			await position.restore({ ...question, answerLeftMs: 0 }),
			INCOMPATIBLE,
		);
		position.act("show");
		assert.deepEqual(
			await position.restore({ ...position.table, answerLeftMs: 10 }),
			INCOMPATIBLE,
		);
		position.act("mark", { outcome: "right" });
		const { table } = position;
		assert.deepEqual((await position.restore()).table, {
			...table,
			covers: ["pause"],
			runningSince: null,
		});
		position.act("next");
		assert.equal(position.table.report.reason, "board-empty");
	});
});
