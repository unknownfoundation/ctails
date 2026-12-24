import assert from "node:assert/strict";
import { it } from "node:test";
import {
	bindQuizVisit,
	findQuizRow,
	visitSelection,
} from "../../../../../../src/cloudballoon/features/quiz/managers/quiz-visit.mjs";
import { supplyQuizDocument } from "../../../../../support/cloudballoon/browser-values.mjs";

it("takes the requested row when present and registers one storage listener for the visit", (test) => {
	const listeners = [];
	const rows = [
		{ dataset: { area: "compute" } },
		{ dataset: { area: "storage" } },
	];
	supplyQuizDocument(test, {
		query: "area=storage",
		nodes: { "#dialog-set": { dataset: { area: "compute" } } },
		lists: { ".quiz-row": rows },
		window: { addEventListener: (type) => listeners.push(type) },
	});
	bindQuizVisit();
	assert.equal(visitSelection.row, rows[1]);
	assert.equal(findQuizRow("other"), undefined);
	assert.deepEqual(listeners, ["storage"]);
});
