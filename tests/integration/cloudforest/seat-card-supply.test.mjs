// Collect, Last card and Ladder deal each seat its own cards and restore a saved supply.
import assert from "node:assert/strict";
import { applyQuestionBinding } from "../../../src/cloudforest/features/table/engine/questions/question-ledger.mjs";
import { makeQuestions } from "../../fixtures/cloudforest/last-card-table-fixture.mjs";
import { it } from "node:test";
import { lastCardGame } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { flashGame as flash } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { requireAdmissibleQuestions } from "../../../src/cloudforest/features/table/engine/questions/question-ledger.mjs";
import { card } from "../../fixtures/cloudforest/table-fixtures.mjs";
import {
	offerFor,
	startBoardGame,
} from "../../fixtures/cloudforest/board-game-position.mjs";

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
import { compareAsText } from "../../support/compare-as-text.mjs";

const COLLECT_SETUP_COUNT = 10;

const FOUR_ENTRY_LIST = 4;

const STANDARD_LADDER_HEIGHT = 10;

const HIGH_LADDER_HEIGHT = 15;

const PASS_TURNS = 20;

const RESTORE_TURN = 7;

const PASS_COUNT = 4;

const QUESTIONS_PER_PASS = 5;

const LONG_MATCH_TURNS = 1000;

const MISSES_PER_SEAT = 250;

const RETAINED_VERDICTS_LIMIT = 58;

const DRAW_PASS_SEED = 85;

const DRAW_SEARCH_LIMIT = 2000;

it("Collect starts with a four-entry list for each seat and offers the mover only the cards of its own hand", () => {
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
		[...play.table.zones[`hand:${play.table.turnSeat}`]].sort(compareAsText),
	);
	assert.deepEqual(play.actions("take"), []);
});

it("five questions with no ace can start every supported seat count", () => {
	for (const [game, firstSeat] of [
		[lastCardGame, 2],
		[ladder, 1],
		[collect, 2],
		[flash, 1],
	]) {
		for (let seats = firstSeat; seats <= FOUR_SEATS; seats++) {
			const count = game === ladder ? STANDARD_LADDER_HEIGHT : undefined;
			const offer = offerFor({
				game,
				cards: fiveQuestions,
				seats,
				areas: ["one"],
			});
			assert.deepEqual(offer.reasons, [], `${game.id} ${seats} seats`);
			const play = startBoardGame(game, {
				seats,
				count,
				cards: fiveQuestions,
				areas: ["one"],
			});
			assert.ok(play.table, `${game.id} ${seats} seats`);
			assert.ok(play.actions(game === flash ? "choose" : "play").length);
		}
	}
});

for (const [game, action, settings] of [
	[lastCardGame, "play", {}],
	[ladder, "play", { count: STANDARD_LADDER_HEIGHT }],
]) {
	it(`${game.id} can answer a held low card with a middle question`, () => {
		const position = startBoardGame(game, {
			...settings,
			cards: [card("middle", { band: "middle" }), card("ace", { band: "ace" })],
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
				if (game !== collect) assert.ok(play.table.cardQuestions[selected.id]);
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
							.toSorted(compareAsText),
						fiveQuestions.map((record) => record.id),
					);
				}
			else
				assert.ok(
					ids.every((id) =>
						fiveQuestions.some((targetCard) => targetCard.id === id),
					),
				);

			assert.equal(play.table.completedTurns, PASS_TURNS);
			if (game === lastCardGame) {
				while (!(play.table.rebuilds || play.table.endReason)) {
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
	it(`keeps a bounded ${game.id} save after 1,000 misses with seed 17`, async (t) => {
		const cards = Array.from({ length: BILLING_QUESTIONS }, (_, index) =>
			card(`cost-${index}`, {
				band: ["low", "middle", "court", "ace"][index % BAND_COUNT],
				service: `billing-${index % BILLING_SERVICES}`,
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
			`retained attempts: ${table.ledger.attempts.length}`,
		);
		assert.ok(
			table.results.length <= RETAINED_VERDICTS_LIMIT,
			`retained results: ${table.results.length}`,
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
	});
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
