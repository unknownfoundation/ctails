// The place supplies the localized ordinal and its translatable source.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderMarkedPlace } from "../../../../../../src/cloudforest/features/table/views/score.mjs";

const COUNT_PATTERN = /"count":2/;

const SCORE_PATTERN = /2score./;

it("marks the place value and its ordinal source", () => {
	const result = renderMarkedPlace(
		2,
		(key, fields) => (fields ? fields.count + fields.suffix : key),
		1,
	);
	assert.match(result, COUNT_PATTERN);
	assert.match(result, SCORE_PATTERN);
});
