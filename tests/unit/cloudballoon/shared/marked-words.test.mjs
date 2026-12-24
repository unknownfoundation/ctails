import assert from "node:assert/strict";
import { it } from "node:test";
import {
	fillMarkup,
	labelAttributes,
} from "../../../../src/cloudballoon/shared/marked-words.mjs";

it("fills each supplied slot once and preserves escaped label provenance", () => {
	assert.equal(
		fillMarkup("{notice} / {counter}", { notice: "{counter}", counter: "5" }),
		"{counter} / 5",
	);
	assert.throws(
		() => fillMarkup("{unknown}", {}),
		/Missing markup slot unknown/,
	);
	assert.equal(
		labelAttributes("quiz", null, (value) => value),
		' data-label="quiz"',
	);
});
