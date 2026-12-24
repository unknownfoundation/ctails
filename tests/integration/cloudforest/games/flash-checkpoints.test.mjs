// A fixed Flash board restores at the same position or retires an incompatible checkpoint.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	flashGame as flash,
	ladderGame as ladder,
} from "../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { isSamePosition } from "../../../../src/cloudforest/engine/checkpoint-version.mjs";
import { collectGame as collect } from "../../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import {
	makeDeck,
	startBoardGame,
} from "../../../fixtures/cloudforest/board-game-position.mjs";
import {
	buildCheckpointStore,
	storeFixture,
} from "../../../fixtures/cloudforest/table-fixtures.mjs";

const ACTIVE_CHECKPOINT_VERSION = 20;

const STORED_REVISION = 3;

const NEXT_REVISION = 4;

const LADDER_HEIGHT = 5;

const COLLECT_SETUP_COUNT = 10;

const PHYSICAL_DECK_SIZE = 160;

const PHYSICAL_DECK_SERVICES = 8;

const NUMERIC_FINGERPRINT = 42;

const SEATS = 3;

const BOARD_SIZE = 30;

const INCOMPATIBLE = { table: null, events: [] };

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
		"restores current " +
			game.id +
			" rules and rejects an unsigned fingerprint",
		async () => {
			const cards = makeDeck(PHYSICAL_DECK_SIZE).map((record, index) => ({
				...record,
				service: `service-${index % PHYSICAL_DECK_SERVICES}`,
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

it("writes the current format under the stable Flash game key", () => {
	const { table, engine } = startBoardGame(flash, {
		seats: SEATS,
		cards: makeDeck(BOARD_SIZE),
	});
	const store = storeFixture();
	const keep = buildCheckpointStore({
		store,
		exclusive: (operation) => operation(),
		validate: engine.isCheckpointValid,
	});
	assert.equal(
		keep.saveCheckpointTransition(null, { table, events: [] }).table,
		table,
	);
	assert.equal(
		store.getItem("cloudforest.current-table-key"),
		"cloudforest.table-checkpoint.flash",
	);
	assert.equal(
		JSON.parse(store.getItem("cloudforest.table-checkpoint.flash")).v,
		ACTIVE_CHECKPOINT_VERSION,
	);
	assert.equal(keep.loadPlayCheckpoint().table?.v, ACTIVE_CHECKPOINT_VERSION);
});

it("preserves the judged last card until Continue", async () => {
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
	position.act("show");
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
