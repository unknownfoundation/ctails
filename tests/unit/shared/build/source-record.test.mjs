import assert from "node:assert/strict";
import { it } from "node:test";
import { readSourceRecord } from "../../../../src/shared/build/source-record.mjs";

it("keeps the record-shape error for a valid module with a nonliteral export", () => {
	assert.throws(
		() => readSourceRecord("export default { answer: getAnswer() };"),
		{
			name: "SyntaxError",
			message: "Source record export must contain only record values",
		},
	);
});

it("falls back to JSON when the source includes the module markers as text", () => {
	assert.deepEqual(readSourceRecord('{"text":"export default"}'), {
		text: "export default",
	});
});
