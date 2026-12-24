import assert from "node:assert/strict";
import { it } from "node:test";
import { buildSittingReport } from "../../../../../../src/cloudballoon/features/quiz/engine/sitting-report.mjs";

it("counts each question once per service and keeps misses in question order", () => {
	const questions = [
		{ id: "late", services: ["database", "database"] },
		{ id: "right", services: ["database", "storage"] },
		{ id: "unanswered", services: ["storage"] },
	];
	const result = buildSittingReport({
		questions,
		height: 1,
		results: {
			right: { outcome: "right", pickedIds: ["chosen"] },
			late: { outcome: "late", pickedIds: [] },
		},
	});
	assert.deepEqual(result, {
		right: 1,
		n: 3,
		missed: [{ id: "late", outcome: "late", pickedIds: [] }],
		timed: ["late"],
		byService: { database: { right: 1, n: 2 }, storage: { right: 1, n: 2 } },
		height: 1,
		summit: false,
	});
});
