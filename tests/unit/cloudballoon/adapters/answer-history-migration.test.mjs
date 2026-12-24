import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildMigratedAnsweredIds,
	selectRetainedAnsweredIds,
} from "../../../../src/cloudballoon/adapters/answer-history-migration.mjs";

it("retains the first occurrence of each answer and appends only answers that survived the move", () => {
	const available = new Set(["moved", "held"]);
	const retained = selectRetainedAnsweredIds(
		["gone", "held", "held"],
		available,
	);
	assert.deepEqual(retained, ["held"]);
	assert.deepEqual(
		buildMigratedAnsweredIds({
			available,
			retained,
			moved: ["gone", "moved", "held"],
			hasPrevious: false,
		}),
		["held", "moved"],
	);
	assert.equal(
		buildMigratedAnsweredIds({
			available,
			retained: [],
			moved: ["gone"],
			hasPrevious: false,
		}),
		null,
	);
	assert.deepEqual(
		buildMigratedAnsweredIds({
			available,
			retained: [],
			moved: [],
			hasPrevious: true,
		}),
		[],
	);
});
