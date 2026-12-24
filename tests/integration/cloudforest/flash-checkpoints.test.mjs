// A fixed Flash board restores at the same position or retires an incompatible checkpoint.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { flashGame as flash } from "../../../src/cloudforest/pages/scheduled-rules.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/pages/scheduled-rules.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { buildCheckpointStore } from "../../../src/cloudforest/adapters/checkpoint-store.mjs";
import {
	CURRENT_GAME_KEY,
	isSnapshot,
	findSnapshotKey,
} from "../../../src/cloudforest/engine/checkpoint-keys.mjs";
import { isSamePosition } from "../../../src/cloudforest/engine/checkpoint-version.mjs";
import { storeFixture } from "../../support/cloudforest/fixtures.mjs";
import {
	makeDeck,
	startBoardGame,
} from "../../support/cloudforest/board-game-position.mjs";
import {
	ANSWER_MS,
	BOARD_SIZE as SOLO_BOARD_SIZE,
	START_MS,
	makeCards,
	makeKeeper,
	makeTable,
	step,
} from "../../support/cloudforest/flash-table-fixture.mjs";

const ACTIVE_CHECKPOINT_VERSION = 18;
const ANSWER_INTERVAL_MS = 60000;
const RETIRED_CHECKPOINT_VERSION = 14;
const NUMERIC_TEXT_FIELD = 4;
const FRACTIONAL_REVISION = 0.5;
const STORED_REVISION = 3;
const NEXT_REVISION = 4;
const LADDER_HEIGHT = 5;
const COLLECT_SETUP_COUNT = 10;
const PHYSICAL_DECK_SIZE = 160;
const PHYSICAL_DECK_SERVICES = 8;
const NUMERIC_FINGERPRINT = 42;
const FLASH_BOARD_SIZE = 20;
const FORGED_TIME_REMAINING_MS = 10;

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
		.listLegalActions(expire.table)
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
		const question = await keeper.saveCheckpointTransition(table, () =>
			step(engine, table, "choose"),
		);
		const key = findSnapshotKey("flash");
		assert.equal(entries.get(CURRENT_GAME_KEY), key);
		assert.equal(question.table.answerLeftMs, ANSWER_MS);
		assert.ok(
			(
				await makeKeeper(entries).keeper.loadPlayCheckpoint(
					engine.isCheckpointValid,
				)
			).table,
			"The unedited save is resumable",
		);

		const saved = JSON.parse(entries.get(key));
		saved.signalsSent.push(0);
		entries.set(key, JSON.stringify(saved));

		const { table: restored } = await makeKeeper(
			entries,
		).keeper.loadPlayCheckpoint(engine.isCheckpointValid);
		const observed = describeExpiry(engine, restored);
		assert.deepEqual(
			observed,
			{ restored: false },
			"Reject an unrevealed question with an expiry already sent",
		);
	});

	it("admits only the current snapshot under its owning key with a valid identity and shape", () => {
		const snapshot = {
			v: ACTIVE_CHECKPOINT_VERSION,
			game: "flash",
			tableId: "a",
			revision: 0,
			phase: "choose",
			seats: [],
			areas: [],
			answerMs: ANSWER_INTERVAL_MS,
		};
		const key = "cloudforest.table-checkpoint.v18.flash";
		assert.equal(isSnapshot(snapshot, key), true);
		assert.equal(
			isSnapshot(snapshot, "cloudforest.table-checkpoint.v18.ladder"),
			false,
		);
		for (const [field, value] of [
			["v", RETIRED_CHECKPOINT_VERSION],
			["tableId", ""],
			["tableId", NUMERIC_TEXT_FIELD],
			["revision", -1],
			["revision", FRACTIONAL_REVISION],
			["phase", NUMERIC_TEXT_FIELD],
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
		const position = {
			game: "flash",
			tableId: "alpha",
			revision: STORED_REVISION,
		};
		assert.doesNotThrow(() => assert.equal(isSamePosition(null, null), true));
		assert.doesNotThrow(() =>
			assert.equal(isSamePosition(position, null), false),
		);
		assert.doesNotThrow(() =>
			assert.equal(isSamePosition(null, position), false),
		);
		assert.equal(isSamePosition(position, { ...position }), true);
		for (const [field, value] of Object.entries({
			game: "ladder",
			tableId: "beta",
			revision: NEXT_REVISION,
		})) {
			assert.equal(
				isSamePosition(position, { ...position, [field]: value }),
				false,
				field,
			);
		}
	});
	for (const [game, count] of [
		[ladder, LADDER_HEIGHT],
		[collect, COLLECT_SETUP_COUNT],
	]) {
		it(
			"F04 restores current " +
				game.id +
				" rules and rejects an unsigned fingerprint",
			async () => {
				const cards = makeDeck(PHYSICAL_DECK_SIZE).map((record, index) => ({
					...record,
					service: "service-" + (index % PHYSICAL_DECK_SERVICES),
				}));
				const position = startBoardGame(game, { count, cards });
				assert.ok(position.table);
				assert.ok((await position.loadPlayCheckpoint()).table);
				assert.deepEqual(
					await position.loadPlayCheckpoint({
						...position.table,
						ruleFingerprint: NUMERIC_FINGERPRINT,
					}),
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
		const keep = buildCheckpointStore({
			store,
			exclusive: (operation) => operation(),
			isCheckpointValid: engine.isCheckpointValid,
		});
		assert.equal(
			keep.saveCheckpointTransition(null, { table, events: [] }).table,
			table,
		);
		assert.equal(
			store.getItem("cloudforest.current-table-key"),
			"cloudforest.table-checkpoint.v18.flash",
		);
		assert.equal(
			JSON.parse(store.getItem("cloudforest.table-checkpoint.v18.flash")).v,
			ACTIVE_CHECKPOINT_VERSION,
		);
		assert.equal(keep.loadPlayCheckpoint().table?.v, ACTIVE_CHECKPOINT_VERSION);
	});

	for (const [field, value] of Object.entries({
		length: null,
		round: 1,
		deal: 1,
		turnInRound: 0,
		completed: 0,
	})) {
		it("F06 rejects the retired Flash checkpoint field " + field, async () => {
			const position = startBoardGame(flash, {
				seats: 2,
				cards: makeDeck(FLASH_BOARD_SIZE),
			});
			assert.ok((await position.loadPlayCheckpoint()).table);
			assert.deepEqual(
				await position.loadPlayCheckpoint({
					...position.table,
					[field]: value,
				}),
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
			await position.loadPlayCheckpoint({ ...question, answerLeftMs: 0 }),
			INCOMPATIBLE,
		);
		position.act("show");
		assert.deepEqual(
			await position.loadPlayCheckpoint({
				...position.table,
				answerLeftMs: FORGED_TIME_REMAINING_MS,
			}),
			INCOMPATIBLE,
		);
		position.act("mark", { outcome: "right" });
		const { table } = position;
		assert.deepEqual((await position.loadPlayCheckpoint()).table, {
			...table,
			covers: ["pause"],
			runningSince: null,
		});
		position.act("next");
		assert.equal(position.table.report.reason, "board-empty");
	});
});
