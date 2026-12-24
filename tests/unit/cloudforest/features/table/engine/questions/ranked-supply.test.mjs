// takes the unanswered question when two equally large supplies share a fact.
import assert from "node:assert/strict";
import { it } from "node:test";
import { buildRankedSupply } from "../../../../../../../src/cloudforest/features/table/engine/questions/ranked-supply.mjs";

it("takes the unanswered question when two equally large supplies share a fact", () => {
	const cards = [
		{ id: "a", rests_on: ["fact"] },
		{ id: "b", rests_on: ["fact"] },
	];
	assert.deepEqual(
		buildRankedSupply({
			questions: cards,
			random: () => 0,
			answered: new Set(["a"]),
		}),
		{ questions: [cards[1]] },
	);
});
