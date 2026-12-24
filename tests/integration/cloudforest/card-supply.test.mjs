// The question supply of a table: end report totals, the favoured kings policy and the boards of a long game.
import assert from "node:assert/strict";
import { it } from "node:test";
import { lastCardGame } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { flashGame as flash } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { card } from "../../fixtures/cloudforest/table-fixtures.mjs";
import { startBoardGame } from "../../fixtures/cloudforest/board-game-position.mjs";

import {
	FOUR_SEATS,
	FIXED_SEED,
	BILLING_QUESTIONS,
	BAND_COUNT,
	BILLING_SERVICES,
	CHECKPOINT_BYTE_LIMIT,
	fiveQuestions,
	UNBOUNDED_DECKS,
	drawUntilPlayable,
} from "../../fixtures/cloudforest/card-supply-fixture.mjs";

const checkTablePlay = ({
	play,
	policy,
	packSize,
	cards,
	favourKings,
	counts,
	stepState,
}) => {
	const { table } = play;
	stepState.checkpoint = table;
	assert.ok(
		play.engine.isCheckpointValid(table),
		`${policy} revision ${table.revision}`,
	);
	const owned = Object.values(table.zones).flat();
	assert.equal(owned.length, packSize);
	assert.equal(new Set(owned).size, packSize);
	const bytes = Buffer.byteLength(JSON.stringify(table));
	stepState.peakBytes = Math.max(stepState.peakBytes, bytes);
	assert.ok(bytes < CHECKPOINT_BYTE_LIMIT, "checkpoint exceeds 64 KiB");
	assert.ok(table.ledger.attempts.length <= 2 * cards.length);
	assert.ok(table.results.length <= 2 * cards.length);
	if (play.actions("draw").length) play.act("draw");
	else if (table.phase === "choose") {
		const options = play.actions("play");
		const king = options.find(({ id }) => table.cardPlaces[id].kind === "king");
		play.act("play", { id: ((favourKings && king) || options[0]).id });
	} else if (table.phase === "question") play.act("show");
	else if (table.phase === "shown") {
		const right =
			favourKings && table.cardPlaces[table.question.placeId].kind === "king";
		counts[table.turnSeat][right ? "rightAnswers" : "missedAnswers"]++;
		play.act("mark", { outcome: right ? "right" : "wrong" });
	} else play.act("next");
};

const SHORT_LADDER_HEIGHT = 5;

const MISSES_BEFORE_END = 30;

const FINAL_TURNS_LIMIT = 10;

const RANKED_SEAT_MISSES = 15;

const OTHER_SEAT_MISSES = 20;

const TOTAL_MISSES = 35;

const KING_PREFERENCE_DRAW = 0.8;

const STANDARD_PACK_SIZE = 52;

const LAST_CARD_STEP_LIMIT = 10000;

const FLASH_QUESTION_COUNT = 23;

const FLASH_BOARD_SIZE = 20;

const REPEATED_FLASH_SLOTS = 17;

const FRESH_SECOND_BOARD_SLOTS = 3;

const TWO_FLASH_BOARDS = 40;

it("the end report totals earlier and recent misses by their answering seats", () => {
	const position = startBoardGame(ladder, {
		seats: 2,
		count: SHORT_LADDER_HEIGHT,
		cards: [fiveQuestions[0]],
		areas: ["one"],
		seed: FIXED_SEED,
		ruleChanges: {
			numberWeight: 1,
			courtWeight: 1,
			aceWeight: 1,
			...UNBOUNDED_DECKS,
		},
	});
	const { starter } = position.table;
	for (let turn = 0; turn < MISSES_BEFORE_END; turn++) {
		drawUntilPlayable(position);
		position.answer("wrong");
		position.act("next");
	}
	for (
		let turn = 0;
		position.table.endReason === null && turn < FINAL_TURNS_LIMIT;
		turn++
	) {
		drawUntilPlayable(position);
		position.answer(position.table.turnSeat === starter ? "right" : "wrong");
		position.act("next");
	}
	assert.equal(position.table.endReason, "top");
	assert.deepEqual(
		position.table.report.places.map(({ missedAnswers }) => missedAnswers),
		[RANKED_SEAT_MISSES, OTHER_SEAT_MISSES],
	);
	const misses = position.table.report.misses;
	assert.equal(misses.length, 2);
	assert.equal(
		misses.reduce((total, miss) => total + miss.count, 0),
		TOTAL_MISSES,
	);
});

for (const favourKings of [false, true]) {
	const policy = favourKings ? "right kings and other misses" : "only misses";
	it(
		"Last card keeps a bounded valid checkpoint through the decks’ end with " +
			policy,
		async (t) => {
			const cards = Array.from({ length: BILLING_QUESTIONS }, (_, index) =>
				card(`cost-${index}`, {
					band: favourKings
						? "court"
						: ["low", "middle", "court", "ace"][index % BAND_COUNT],
					service: `billing-${index % BILLING_SERVICES}`,
					hasServiceIcon: true,
				}),
			);
			const play = startBoardGame(lastCardGame, {
				seats: FOUR_SEATS,
				cards,
				areas: ["one"],
				seed: FIXED_SEED,
				...(favourKings && { random: () => () => KING_PREFERENCE_DRAW }),
				ruleChanges: UNBOUNDED_DECKS,
			});
			const packSize = STANDARD_PACK_SIZE + play.table.rules.game.jokerCount;
			const counts = Object.fromEntries(
				play.table.seats.map(({ id }) => [
					id,
					{ rightAnswers: 0, missedAnswers: 0 },
				]),
			);
			let peakBytes = 0,
				steps = 0,
				checkpoint;
			while (!play.table.endReason && steps++ < LAST_CARD_STEP_LIMIT) {
				checkTablePlay({
					play,
					policy,
					packSize,
					cards,
					favourKings,
					counts,
					stepState: {
						get checkpoint() {
							return checkpoint;
						},
						set checkpoint(value) {
							checkpoint = value;
						},
						get peakBytes() {
							return peakBytes;
						},
						set peakBytes(value) {
							peakBytes = value;
						},
					},
				});
			}
			assert.equal(play.table.endReason, "decks-spent");
			assert.ok(play.table.rebuilds > 0);
			assert.ok(
				play.table.ledger.discarded > 0,
				"the checkpoint spans multiple passes",
			);
			assert.deepEqual(play.table.answerCounts, counts);
			if (favourKings)
				assert.ok(Object.values(counts).some((row) => row.rightAnswers > 0));
			const { table: restored } = await play.loadPlayCheckpoint(checkpoint);
			assert.deepEqual(restored?.covers, ["pause"]);
			assert.deepEqual(restored.zones, checkpoint.zones);
			assert.deepEqual(restored.question, checkpoint.question);
			assert.deepEqual(restored.answerCounts, checkpoint.answerCounts);
			const invalid = structuredClone(checkpoint);
			invalid.earlierAnswers[invalid.turnSeat].missedAnswers++;
			assert.equal((await play.loadPlayCheckpoint(invalid)).table, null);
			const resumed = play.engine.applyTableAction(restored, {
				type: "resume",
				tableId: restored.tableId,
				revision: restored.revision,
				now: 1,
			}).table;
			assert.deepEqual(
				play.engine.listLegalActions(resumed),
				play.engine.listLegalActions(checkpoint),
			);
			t.diagnostic(
				steps +
					" live checkpoints, " +
					play.table.completedTurns +
					" turns, peak " +
					peakBytes +
					" bytes",
			);
		},
	);
}

it("board two enables all three fresh slots before any repeat", () => {
	const cards = Array.from({ length: FLASH_QUESTION_COUNT }, (_, index) =>
		card(String(index), { band: index === 0 ? "ace" : "low" }),
	);
	const position = startBoardGame(flash, {
		seats: FOUR_SEATS,
		cards,
		areas: ["one"],
	});
	for (let turn = 0; turn < FLASH_BOARD_SIZE; turn++) {
		position.answer("wrong");
		position.act("next");
	}
	const fresh = ["flash-1-0", "flash-1-1", "flash-1-2"];
	const repeat = "flash-1-3";
	const available = () => position.actions("choose").map(({ id }) => id);
	assert.deepEqual(available(), fresh);
	const before = structuredClone(position.table);
	const rejected = position.engine.applyTableAction(position.table, {
		type: "choose",
		id: repeat,
		seat: before.turnSeat,
		tableId: before.tableId,
		revision: before.revision,
		now: 1,
	});
	assert.deepEqual(rejected, { table: before, events: [] });
	assert.deepEqual(position.table, before);
	for (const index of [2, 0, 1]) {
		position.answer("wrong", { id: fresh[index] });
		position.act("next");
	}
	assert.deepEqual(
		available(),
		Array.from(
			{ length: REPEATED_FLASH_SLOTS },
			(_, index) => `flash-1-${index + FRESH_SECOND_BOARD_SLOTS}`,
		),
	);
	position.act("choose", { id: repeat });
	assert.equal(position.table.question.slotId, repeat);
});

it("four seats clear two boards of twenty, saving and restoring on the second", async () => {
	const cards = Array.from({ length: FLASH_QUESTION_COUNT }, (_, index) =>
		card(String(index), { band: index === 0 ? "ace" : "low" }),
	);
	const play = startBoardGame(flash, {
		seats: FOUR_SEATS,
		cards,
		areas: ["one"],
	});
	const seen = new Set();
	for (let turn = 0; turn < TWO_FLASH_BOARDS; turn++) {
		assert.equal(play.table.endReason, null, `turn ${turn}`);
		assert.equal(play.table.zones.laid.length, FLASH_BOARD_SIZE);
		play.answer(turn % 2 ? "right" : "wrong");
		const id = play.table.question.id;
		if (turn < FLASH_QUESTION_COUNT)
			assert.ok(
				!seen.has(id),
				"question returned before the fresh pool cleared",
			);
		seen.add(id);
		if (turn === FLASH_QUESTION_COUNT) {
			const restored = await play.loadPlayCheckpoint();
			assert.deepEqual(restored.table?.question, play.table.question);
			assert.deepEqual(restored.table?.zones, play.table.zones);
		}
		play.act("next");
	}
	assert.equal(seen.size, FLASH_QUESTION_COUNT);
	assert.equal(play.table.endReason, "board-empty");
	assert.equal(play.table.completedTurns, TWO_FLASH_BOARDS);
});
