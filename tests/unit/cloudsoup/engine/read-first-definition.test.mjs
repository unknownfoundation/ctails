import assert from "node:assert/strict";
import { it } from "node:test";
import { readFirstDefinition } from "../../../../src/cloudsoup/engine/read-first-definition.mjs";

it("keeps the first recorded definition", () => {
	const definitions = [{ claim: "first" }, { claim: "second" }];
	assert.equal(readFirstDefinition({ definitions }), definitions[0]);
	assert.equal(readFirstDefinition({ definitions: [] }), null);
});
