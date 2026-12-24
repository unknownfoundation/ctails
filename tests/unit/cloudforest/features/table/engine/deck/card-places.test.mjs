// numbers repeated physical faces in their retained order.

import * as ruleBookFixture from "../../../../../../support/cloudforest/rule-book-fixture.mjs";
import assert from "node:assert/strict";
import { it, describe } from "node:test";
import { buildNumberedLastCardCopies } from "../../../../../../../src/cloudforest/features/table/engine/deck/card-places.mjs";

it("numbers repeated physical faces in their retained order", () => {
	const places = [
		{ id: "a", rank: "2", suit: "cone" },
		{ id: "b", rank: "2", suit: "leaf" },
		{ id: "c", rank: "2", suit: "cone" },
		{ id: "d", rank: "Joker", artId: "crow" },
	];
	assert.deepEqual(
		[...buildNumberedLastCardCopies(places)],
		[
			["a", 1],
			["b", 1],
			["c", 2],
			["d", 1],
		],
	);
});

{
	const { cards, inputs, ruleBook, tableFor, draft, doAction } =
		ruleBookFixture;

	describe("site rule book", () => {
		it("LR-06 the band assigned to hard binds questions to the four suited aces", () => {
			const bands = {
				simple: ["ace", "middle"],
				middle: ["court"],
				hard: ["low"],
			};
			const book = ruleBook({
				ladder: (rule) => {
					rule.answerBandsByType = bands;
				},
			});
			const deck = cards.slice(0, 12).filter((record) => record.band !== "ace");
			const engine = tableFor(book, "ladder", deck);
			let table, choice;
			for (let seed = 0; seed < 100 && !choice; seed++) {
				({ table } = engine.start(draft(book, "ladder", 1), {
					...inputs,
					seed,
				}));
				choice = engine
					.listLegalActions(table)
					.find(
						(action) =>
							table.cardPlaces[action.id]?.kind === "ace" &&
							table.ledger.questions[table.cardQuestions[action.id]].band ===
								"low",
					);
			}
			const aces = Object.values(table.cardPlaces).filter(
				(p) => p.kind === "ace",
			);
			assert.equal(new Set(aces.map((p) => p.suit)).size, 4);
			assert.ok(choice);
			const opened = doAction(engine, table, "play", { id: choice.id }).table;
			assert.equal(opened.ledger.questions[opened.question.id].band, "low");
			assert.equal(engine.isCheckpointValid(opened), true);
		});
	});
}
