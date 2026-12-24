import assert from "node:assert/strict";
import { it } from "node:test";
import { readForest } from "../../../../src/cloudforest/build/content/content.mjs";
import { buildEffectiveRules } from "../../../../src/cloudforest/build/content/rules.mjs";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { lastCardGame } from "../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { CHECKPOINT_INTERVAL_MS } from "../../../../src/cloudforest/config/checkpoint.mjs";
import { buildSeatsForTable } from "../../../../src/cloudforest/engine/table-seats.mjs";
import { buildTableEngine } from "../../../../src/cloudforest/features/table/engine/table.mjs";
import { buildSeededRandom } from "../../../../src/shared/adapters/build-seeded-random.mjs";
import {
	cone,
	leaf,
	playRightAndAdvance,
} from "../../../fixtures/cloudforest/game-last-card-fixture.mjs";
import { lastCardTable } from "../../../fixtures/cloudforest/sheet-table.mjs";

readPageInputs();

const forest = readForest();

const book = buildEffectiveRules(forest.rules);

const covers = ["clock", "pause", "hide", "sleep", "abandon"];

it("a right last ace leaves the two unplayed seats in order at four seats", () => {
	const match = lastCardTable({ seats: 4 });
	const seats = match.arrange({
		hands: [[cone, leaf], [["ace", "cone"]], [cone, leaf], [cone, leaf]],
		stock: [cone, leaf],
	});
	match.table.starter = seats[0];
	match.table.lastCard.playedSeats = [seats[0]];
	playRightAndAdvance(match);
	assert.equal(match.table.turnSeat, "seat-1");
	playRightAndAdvance(match);
	assert.deepEqual(match.table.finishingRound, {
		reached: ["seat-1"],
		toPlay: ["seat-2", "seat-3"],
	});
	assert.equal(match.table.turnSeat, "seat-2");
	playRightAndAdvance(match);
	assert.equal(match.table.turnSeat, "seat-3");
	assert.deepEqual(match.table.finishingRound.toPlay, ["seat-3"]);
	playRightAndAdvance(match);
	assert.equal(match.table.endReason, "empty-hand");
	assert.deepEqual(match.table.finishingRound.toPlay, []);
});

for (const [seed, count, starter, finisher, owed] of [
	[67, 4, "4", "2", ["1"]],
	[28, 3, "2", "3", []],
]) {
	it(`seed ${seed}: each seat still owed a turn plays once after reversal`, () => {
		const engine = buildTableEngine({
			checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
			game: lastCardGame,
			rule: book.games["last-card"],
			shared: book.shared,
			seeded: buildSeededRandom,
			cards: forest.cards,
			areaOrder: forest.parts.map((part) => part.id),
			fingerprint: forest.fingerprint,
		});
		let { table } = engine.start(
			{
				game: "last-card",
				seats: buildSeatsForTable(count, book.shared.portraits.slice(0, count)),
				areas: ["compute"],
				way: "aloud",
				answerSeconds: 120,
				decks: 3,
				captionShown: true,
			},
			{ seed, tableId: `o${seed}`, now: 0 },
		);
		assert.equal(table.starter, starter);
		let randomState = seed + 7;
		const random = () => {
			randomState = (randomState * 1103515245 + 12345) % 2147483648;
			return randomState / 2147483648;
		};
		let now = 0;
		const finishedTurns = [];
		let sawFinishingRound = false;
		for (let step = 0; step < 4000 && !table.endReason; step++) {
			assert.ok(engine.isCheckpointValid(table), table.phase);
			const actions = engine
				.listLegalActions(table)
				.filter(({ type }) => !covers.includes(type));
			const plays = actions.filter(({ type }) => type === "play");
			let action;
			if (plays.length) {
				action = plays[Math.floor(random() * plays.length)];
			} else if (actions.some(({ type }) => type === "mark")) {
				const outcome =
					table.finishingRound ||
					table.question.seats[0] === starter ||
					random() < 0.4
						? "right"
						: "wrong";
				action = actions.find(
					(row) => row.type === "mark" && row.outcome === outcome,
				);
			} else {
				action = actions[Math.floor(random() * actions.length)];
			}
			const previous = table;
			now += 1000;
			({ table } = engine.applyTableAction(table, {
				...action,
				tableId: table.tableId,
				revision: table.revision,
				now,
			}));
			assert.notEqual(table, previous);
			if (!previous.finishingRound && table.finishingRound) {
				sawFinishingRound = true;
				assert.equal(previous.lastCard.direction, -1);
				assert.equal(previous.turnSeat, finisher);
				assert.deepEqual(table.finishingRound.toPlay, owed);
				if (!table.endReason) {
					const saved = JSON.parse(JSON.stringify(table));
					assert.equal(engine.isCheckpointValid(saved), true);
					table = saved;
				}
			}
			if (
				previous.finishingRound &&
				previous.completedTurns < table.completedTurns
			)
				finishedTurns.push(previous.turnSeat);
		}
		assert.equal(sawFinishingRound, true);
		assert.equal(table.endReason, "empty-hand");
		assert.deepEqual(finishedTurns, owed);
	});
}
