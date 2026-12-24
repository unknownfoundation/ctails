import assert from "node:assert/strict";
import { it } from "node:test";
import { isRecord } from "../../../../src/shared/build/is-record.mjs";

it("accepts object records while refusing arrays, null and scalar fields", () => {
	assert.deepEqual(
		[{}, { title: "Guide" }, [], null, 3, "record", true, undefined].map(
			isRecord,
		),
		[true, true, false, false, false, false, false, false],
	);
});
