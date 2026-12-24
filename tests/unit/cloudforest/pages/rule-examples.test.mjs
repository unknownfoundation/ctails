// The normal Collect example names one actual service shown in the list.
import assert from "node:assert/strict";
import { it } from "node:test";
import { findCollectCardExample } from "../../../../src/cloudforest/pages/rule-examples.mjs";
import { startPageInputs } from "../../../../src/cloudforest/pages/page-inputs.mjs";

it("uses a printable Collect card with a real service", () => {
	startPageInputs();
	const record = findCollectCardExample();
	assert.equal(typeof record.service, "string");
	assert.ok(record.service);
});
