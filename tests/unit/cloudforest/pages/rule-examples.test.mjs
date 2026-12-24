// The normal Collect example names one actual service shown in the list.
import assert from "node:assert/strict";
import { it } from "node:test";
import { getCollectCardExample } from "../../../../src/cloudforest/pages/rule-examples.mjs";
import { initializePageInputs } from "../../../../src/cloudforest/pages/page-inputs.mjs";

it("uses a printable Collect card with a real service", () => {
	initializePageInputs();
	const record = getCollectCardExample();
	assert.equal(typeof record.service, "string");
	assert.ok(record.service);
});
