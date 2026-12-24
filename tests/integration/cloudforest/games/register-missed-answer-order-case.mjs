import assert from "node:assert/strict";
import { it } from "node:test";
import {
	act,
	finishChoice,
	makeQuestions,
	startTable,
} from "../../../fixtures/cloudforest/last-card-table-fixture.mjs";

export const registerMissedAnswerOrderCase = () => {
	it("missed answers are shown in play order", () => {
		const seed = 25;
		const { engine, table: opening } = startTable({
			seed,
			cards: makeQuestions({ perBand: 3 }),
		});
		let table = opening;
		const missedInPlay = [];
		for (let turn = 0; turn < 60 && !table.endReason; turn++) {
			// A missing fit requires a deck press.
			while (engine.listLegalActions(table).some(({ type }) => type === "draw"))
				table = act({ engine, table, type: "draw" }).table;
			const plays = engine
				.listLegalActions(table)
				.filter(({ type }) => type === "play");
			table = act({
				engine,
				table,
				type: "play",
				fields: {
					id: plays[(seed + turn) % plays.length].id,
				},
			}).table;
			table = act({ engine, table, type: "show" }).table;
			const outcome = turn < 2 ? "wrong" : "right";
			const judged = act({ engine, table, type: "mark", fields: { outcome } });
			if (outcome === "wrong") {
				const { id, seat } = judged.events.find(
					(event) => event.type === "verdict",
				).seatOutcomes[0];
				missedInPlay.push({ id, seat });
			}
			table = finishChoice(
				engine,
				act({ engine, table: judged.table, type: "next" }).table,
			);
		}
		assert.equal(table.endReason, "empty-hand");
		assert.equal(missedInPlay.length, 2);
		assert.deepEqual(
			table.report.misses.map(({ id, seat }) => ({ id, seat })),
			missedInPlay,
		);
	});
};
