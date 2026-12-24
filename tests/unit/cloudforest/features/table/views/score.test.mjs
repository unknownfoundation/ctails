// The place supplies the localized ordinal and its translatable source.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderMarkedPlace } from "../../../../../../src/cloudforest/features/table/views/score.mjs";

it("marks the place value and its ordinal source", () => {
	const result = renderMarkedPlace(2, (key, fields) =>
		fields ? fields.count + fields.suffix : key,
	);
	assert.match(result, /"count":2/);
	assert.match(result, /2score./);
});
