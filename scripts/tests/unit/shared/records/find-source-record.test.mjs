import assert from "node:assert/strict";
import { it } from "node:test";
import { findSourceRecordModule } from "../../../../shared/records/find-source-record.mjs";

it("recognizes data records and leaves executable default exports to their own readers", () => {
	assert.ok(findSourceRecordModule('export default { name: "Card" };\n'));
	assert.equal(
		findSourceRecordModule(
			'export default function show() { return "Card"; }\n',
		),
		undefined,
	);
	assert.equal(findSourceRecordModule("export default {"), undefined);
});
