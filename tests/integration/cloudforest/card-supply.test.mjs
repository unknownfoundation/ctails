// Exercise Forest supply in all four engines with a deliberately short deck.
import assert from "node:assert/strict";
import { applyQuestionBinding } from "../../../src/cloudforest/features/table/engine/questions/question-ledger.mjs";
import { makeQuestions } from "../../support/cloudforest/last-card-table-fixture.mjs";
import { describe, it } from "node:test";
import { lastCardGame } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { flashGame as flash } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { requireAdmissibleQuestions } from "../../../src/cloudforest/features/table/engine/questions/question-ledger.mjs";
import { card } from "../../support/cloudforest/fixtures.mjs";
import {
	offerFor,
	startBoardGame,
} from "../../support/cloudforest/board-game-position.mjs";

const FOUR_SEATS = 4;
const COLLECT_SETUP_COUNT = 10;
const FOUR_ENTRY_LIST = 4;
const STANDARD_LADDER_HEIGHT = 10;
const FIXED_SEED = 17;
const HIGH_LADDER_HEIGHT = 15;
const PASS_TURNS = 20;
const RESTORE_TURN = 7;
const PASS_COUNT = 4;
const QUESTIONS_PER_PASS = 5;
const BILLING_QUESTIONS = 29;
const BAND_COUNT = 4;
const BILLING_SERVICES = 4;
const LONG_MATCH_TURNS = 1000;
const MISSES_PER_SEAT = 250;
const RETAINED_VERDICTS_LIMIT = 58;
const CHECKPOINT_BYTE_LIMIT = 65536;
const DRAW_PASS_SEED = 85;
const DRAW_SEARCH_LIMIT = 2000;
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

const fiveQuestions = ["low", "middle", "court", "low", "middle"].map(
	(band, index) =>
		card(String(index), {
			band,
			service: "service-" + index,
			hasServiceIcon: true,
		}),
);

// Checking supply through long play includes the explicit deck move.
// These runs prove that the supply never runs dry over many passes; the deck limit, which ends a game on purpose,
// is lifted so it does not end them first.
const UNBOUNDED_DECKS = {
	deckRebuildLimit: 1_000_000,
	deckChoices: [1_000_000],
};

function drawUntilPlayable(position) {
	let refilled = false;
	while (position.actions("draw").length) {
		position.act("draw");
		refilled ||= position.events.some((event) => event.type === "rebuilt");
	}
	return refilled;
}

describe("Forest card supply", () => {
	it("CS.01 Collect starts with a four-entry list for each seat and offers the mover only the cards of its own hand", () => {
		const play = startBoardGame(collect, {
			seats: FOUR_SEATS,
			cards: fiveQuestions,
			areas: ["one"],
			count: COLLECT_SETUP_COUNT,
		});
		assert.ok(play.table);
		assert.deepEqual(
			Object.values(play.table.collect.aims).map((list) => list.length),
			[FOUR_ENTRY_LIST, FOUR_ENTRY_LIST, FOUR_ENTRY_LIST, FOUR_ENTRY_LIST],
		);
		assert.deepEqual(
			play
				.actions("play")
				.map(({ id }) => id)
				.sort(),
			[...play.table.zones["hand:" + play.table.turnSeat]].sort(),
		);
		assert.deepEqual(play.actions("take"), []);
	});

	it("CS.02 and CS.06 five questions with no ace can start every supported seat count", () => {
		for (const [game, firstSeat] of [
			[lastCardGame, 2],
			[ladder, 1],
			[collect, 2],
			[flash, 1],
		]) {
			for (let seats = firstSeat; seats <= FOUR_SEATS; seats++) {
				const count = game === ladder ? STANDARD_LADDER_HEIGHT : undefined;
				const offer = offerFor(game, fiveQuestions, seats, ["one"]);
				assert.deepEqual(offer.reasons, [], game.id + " " + seats + " seats");
				const play = startBoardGame(game, {
					seats,
					count,
					cards: fiveQuestions,
					areas: ["one"],
				});
				assert.ok(play.table, game.id + " " + seats + " seats");
				assert.ok(play.actions(game === flash ? "choose" : "play").length);
			}
		}
	});

	for (const [game, action, settings] of [
		[lastCardGame, "play", {}],
		[ladder, "play", { count: STANDARD_LADDER_HEIGHT }],
	]) {
		it(game.id + " can answer a held low card with a middle question", () => {
			const position = startBoardGame(game, {
				...settings,
				cards: [
					card("middle", { band: "middle" }),
					card("ace", { band: "ace" }),
				],
				areas: ["one"],
				seed: FIXED_SEED,
			});
			const id = position.actions(action)[0].id;
			position.table.cardPlaces[id] = {
				...position.table.cardPlaces[id],
				type: "simple",
				printedBand: "low",
			};
			const table = position.table;
			table.ledger = requireAdmissibleQuestions([
				card("middle", { band: "middle" }),
				card("ace", { band: "ace" }),
			]);
			table.cardQuestions = {};
			applyQuestionBinding(table, id, () => 0);
			position.act(action, { id });
			assert.equal(position.table.question.id, "middle");
		});
	}

	for (const [game, action, settings] of [
		[lastCardGame, "play", { seats: FOUR_SEATS, ruleChanges: UNBOUNDED_DECKS }],
		[
			ladder,
			"play",
			{
				seats: FOUR_SEATS,
				count: HIGH_LADDER_HEIGHT,
				ruleChanges: UNBOUNDED_DECKS,
			},
		],
		[collect, "play", { seats: FOUR_SEATS }],
	]) {
		it(
			"CS.04 " +
				game.id +
				" keeps playing through four full passes and restores a live question",
			async () => {
				const play = startBoardGame(game, {
					...settings,
					cards: fiveQuestions,
					areas: ["one"],
					seed: FIXED_SEED,
				});
				const ids = [];
				const owners = () => Object.values(play.table.zones).flat();

				for (let turn = 0; turn < PASS_TURNS; turn++) {
					assert.equal(play.table.endReason, null);
					drawUntilPlayable(play);
					const selected = play.actions(action)[0];
					if (game !== collect)
						assert.ok(play.table.cardQuestions[selected.id]);
					play.act(action);
					ids.push(play.table.question.id);
					if (turn === RESTORE_TURN) {
						const { table, events } = await play.loadPlayCheckpoint();
						assert.deepEqual(events, []);
						assert.deepEqual(table?.covers, ["pause"]);
						assert.deepEqual(table?.question, play.table.question);
						assert.deepEqual(table?.zones.deck, play.table.zones.deck);
						assert.deepEqual(table?.zones, play.table.zones);
					}
					play.act("show");
					play.act("mark", { outcome: "wrong" });
					play.act("next");
					while (play.table.phase === "owing" && play.table.askedThisTurn)
						play.act("draw");
					assert.equal(
						new Set(owners()).size,
						Object.keys(play.table.cardPlaces).length,
					);
				}
				if (game === collect)
					for (let pass = 0; pass < PASS_COUNT; pass++) {
						assert.deepEqual(
							ids
								.slice(
									pass * QUESTIONS_PER_PASS,
									pass * QUESTIONS_PER_PASS + QUESTIONS_PER_PASS,
								)
								.toSorted(),
							fiveQuestions.map((record) => record.id),
						);
					}
				else
					assert.ok(
						ids.every((id) => fiveQuestions.some((card) => card.id === id)),
					);

				assert.equal(play.table.completedTurns, PASS_TURNS);
				if (game === lastCardGame) {
					while (!play.table.rebuilds && !play.table.endReason) {
						drawUntilPlayable(play);
						if (play.table.endReason) break;
						play.act(action);
						play.act("show");
						play.act("mark", { outcome: "wrong" });
						play.act("next");
					}
					assert.ok(play.table.rebuilds > 0, "a due draw gathers the pile");
				}
			},
		);
	}

	for (const [game, action, settings] of [
		[
			ladder,
			"play",
			{ count: STANDARD_LADDER_HEIGHT, ruleChanges: UNBOUNDED_DECKS },
		],
		[collect, "play", { ruleChanges: UNBOUNDED_DECKS }],
	]) {
		it(
			"keeps a bounded " + game.id + " save after 1,000 misses with seed 17",
			async (t) => {
				const cards = Array.from({ length: BILLING_QUESTIONS }, (_, index) =>
					card("cost-" + index, {
						band: ["low", "middle", "court", "ace"][index % BAND_COUNT],
						service: "billing-" + (index % BILLING_SERVICES),
						hasServiceIcon: true,
					}),
				);
				const position = startBoardGame(game, {
					...settings,
					seats: FOUR_SEATS,
					cards,
					areas: ["one"],
					seed: FIXED_SEED,
				});
				for (let turn = 0; turn < LONG_MATCH_TURNS; turn++) {
					drawUntilPlayable(position);
					assert.ok(
						!position.table.endReason,
						"single save ended at turn " +
							position.table.completedTurns +
							" with " +
							position.table.endReason,
					);
					position.act(action);
					position.act("show");
					position.act("mark", { outcome: "wrong" });
					position.act("next");
				}
				const { table } = position;
				assert.equal(table.endReason, null);
				assert.equal(table.completedTurns, LONG_MATCH_TURNS);
				assert.deepEqual(
					Object.values(table.answerCounts).map((row) => row.missedAnswers),
					[MISSES_PER_SEAT, MISSES_PER_SEAT, MISSES_PER_SEAT, MISSES_PER_SEAT],
				);
				assert.ok(
					table.ledger.attempts.length <= RETAINED_VERDICTS_LIMIT,
					"retained attempts: " + table.ledger.attempts.length,
				);
				assert.ok(
					table.results.length <= RETAINED_VERDICTS_LIMIT,
					"retained results: " + table.results.length,
				);
				const bytes = Buffer.byteLength(JSON.stringify(table));
				assert.ok(bytes < CHECKPOINT_BYTE_LIMIT, "checkpoint exceeds 64 KiB");
				t.diagnostic(
					bytes +
						" bytes, " +
						table.ledger.attempts.length +
						" attempts, " +
						table.results.length +
						" results, " +
						Object.keys(table.cardPlaces).length +
						" physical cards",
				);
				drawUntilPlayable(position);
				position.act(action);
				const { table: restored } = await position.loadPlayCheckpoint();
				assert.deepEqual(restored?.covers, ["pause"]);
				assert.deepEqual(restored.question, position.table.question);
				assert.deepEqual(restored.answerCounts, table.answerCounts);
				const invalid = structuredClone(position.table);
				invalid.earlierAnswers[invalid.turnSeat].missedAnswers++;
				assert.equal((await position.loadPlayCheckpoint(invalid)).table, null);
				const resumed = position.engine.applyTableAction(restored, {
					type: "resume",
					tableId: restored.tableId,
					revision: restored.revision,
					now: 1,
				}).table;
				assert.deepEqual(
					position.engine.listLegalActions(resumed),
					position.engine.listLegalActions(position.table),
				);
			},
		);
	}

	it("a Ladder game saved right after a draw restores the same seat and its bound card", async () => {
		// One question a band leaves drawn cards with none to ask, so this deal's draw passes the turn.
		const position = startBoardGame(ladder, {
			seats: 2,
			count: HIGH_LADDER_HEIGHT,
			cards: makeQuestions({ areas: ["one", "two"], perBand: 1 }),
			areas: ["one", "two"],
			seed: DRAW_PASS_SEED,
		});
		for (
			let step = 0;
			step < DRAW_SEARCH_LIMIT && !position.table.endReason;
			step++
		) {
			if (position.actions("draw").length) {
				position.act("draw");
				if (position.actions("play").length) {
					const { table } = await position.loadPlayCheckpoint();
					assert.ok(table, "the saved draw must restore");
					assert.deepEqual(table.cardQuestions, position.table.cardQuestions);
					assert.equal(table.turnSeat, position.table.turnSeat);
					return;
				}
				continue;
			}
			position.answer("wrong");
			position.act("next");
		}
		assert.fail("no draw produced a playable card");
	});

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
					card("cost-" + index, {
						band: favourKings
							? "court"
							: ["low", "middle", "court", "ace"][index % BAND_COUNT],
						service: "billing-" + (index % BILLING_SERVICES),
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
					const { table } = play;
					checkpoint = table;
					assert.ok(
						play.engine.isCheckpointValid(table),
						policy + " revision " + table.revision,
					);
					const owned = Object.values(table.zones).flat();
					assert.equal(owned.length, packSize);
					assert.equal(new Set(owned).size, packSize);
					const bytes = Buffer.byteLength(JSON.stringify(table));
					peakBytes = Math.max(peakBytes, bytes);
					assert.ok(bytes < CHECKPOINT_BYTE_LIMIT, "checkpoint exceeds 64 KiB");
					assert.ok(table.ledger.attempts.length <= 2 * cards.length);
					assert.ok(table.results.length <= 2 * cards.length);
					if (play.actions("draw").length) play.act("draw");
					else if (table.phase === "choose") {
						const options = play.actions("play");
						const king = options.find(
							({ id }) => table.cardPlaces[id].kind === "king",
						);
						play.act("play", { id: ((favourKings && king) || options[0]).id });
					} else if (table.phase === "question") play.act("show");
					else if (table.phase === "shown") {
						const right =
							favourKings &&
							table.cardPlaces[table.question.placeId].kind === "king";
						counts[table.turnSeat][right ? "rightAnswers" : "missedAnswers"]++;
						play.act("mark", { outcome: right ? "right" : "wrong" });
					} else play.act("next");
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

	it("CS.05 board two enables all three fresh slots before any repeat", () => {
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
				(_, index) => "flash-1-" + (index + FRESH_SECOND_BOARD_SLOTS),
			),
		);
		position.act("choose", { id: repeat });
		assert.equal(position.table.question.slotId, repeat);
	});

	it("CS.05 four seats clear two boards of twenty, saving and restoring on the second", async () => {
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
			assert.equal(play.table.endReason, null, "turn " + turn);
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
});
