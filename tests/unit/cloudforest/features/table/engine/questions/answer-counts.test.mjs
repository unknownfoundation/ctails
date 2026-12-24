// merges misses within the same seat without borrowing another seat's result.

import { startLiveTable } from "../../../../../../fixtures/cloudforest/live-table-fixture.mjs";
import { moveLiveClock } from "../../../../../../fixtures/cloudforest/live-table-fixture.mjs";
import assert from "node:assert/strict";
import { it, describe } from "node:test";
import { buildMergedMisses } from "../../../../../../../src/cloudforest/features/table/engine/questions/answer-counts.mjs";
import { startPageInputs } from "../../../../../../../src/cloudforest/build/page-inputs.mjs";
import {
	flashGame as flash,
	ladderGame as ladder,
} from "../../../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { collectGame as collect } from "../../../../../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import {
	lastCardCards,
	game as startSheetGame,
} from "../../../../../../fixtures/cloudforest/sheet-table.mjs";

it("merges misses within the same seat without borrowing another seat's result", () => {
	const earlier = [{ seat: "b", id: "card", count: 2 }];
	const results = [
		{ seat: "a", id: "card", outcome: "wrong" },
		{ seat: "b", id: "card", outcome: "right" },
		{ seat: "b", id: "card", outcome: "late" },
	];
	assert.deepEqual(buildMergedMisses(earlier, results), [
		{ seat: "b", id: "card", count: 3 },
		{ seat: "a", id: "card", count: 1 },
	]);
	assert.equal(earlier[0].count, 2);
});

{
	startPageInputs();

	const read = (table) =>
		table.seats.map(({ id }) => [id, table.answerCounts?.[id]]);

	const start = startLiveTable;

	const clockAction = moveLiveClock;

	describe("Shared live table", () => {
		it("each game records verdicts by answering seat before Continue and refuses false counts", () => {
			const last = startSheetGame({
				id: "last-card",
				seats: 2,
				length: 6,
				records: lastCardCards.map((row) => ({ ...row, rank: "J" })),
			});
			for (const position of [
				{
					engine: last.engine,
					get table() {
						return last.table;
					},
					play: () => last.playCard(),
					answer: () => last.answer("right"),
					next: () => last.choose("next"),
				},
				...[ladder, collect, flash].map((game) => {
					const gamePosition = start(game);
					return {
						engine: gamePosition.engine,
						get table() {
							return gamePosition.table;
						},
						play: () => gamePosition.act(game === flash ? "choose" : "play"),
						answer: () => {
							gamePosition.act("show");
							gamePosition.act("mark", { outcome: "right" });
						},
						next: () => gamePosition.act("next"),
					};
				}),
			]) {
				position.play();
				const seat = position.table.question.seats[0];
				position.answer();
				const { table, engine } = position;
				assert.deepEqual(
					read(table),
					table.seats.map(({ id }) => [
						id,
						{ rightAnswers: Number(id === seat), missedAnswers: 0 },
					]),
					table.game,
				);
				const falseCount = structuredClone(table);
				falseCount.answerCounts[seat].rightAnswers++;
				assert.equal(engine.isCheckpointValid(falseCount), false, table.game);
				assert.equal(
					clockAction({
						engine,
						table,
						type: "mark",
						now: table.runningSince,
						fields: {
							id: table.question.id,
							seat,
							outcome: "right",
						},
					}),
					table,
				);
			}
		});
	});
}
