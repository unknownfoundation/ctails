// A review needs both sides of the ending address before the table asks for a resource.
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../../src/cloudforest/features/table/managers/table-opening.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";

it("declines an ending address that supplies only the end reason", async () => {
	const reads = [];
	const open = runForestModules({
		paths: ["features/table/managers/table-opening.mjs"],
		source: "startPlayReview",
		sandbox: {
			address: new URLSearchParams("end=decks"),
			parameterNames: { end: "end", outcome: "outcome" },
			loadPart: (name) => reads.push(name),
		},
	});
	assert.equal(await open("last-card"), false);
	assert.deepEqual(reads, []);
});
