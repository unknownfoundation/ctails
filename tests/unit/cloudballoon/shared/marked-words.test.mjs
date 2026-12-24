import assert from "node:assert/strict";
import { it } from "node:test";
import {
	renderFilledMarkup,
	renderLabelAttributes,
} from "../../../../src/cloudballoon/shared/marked-words.mjs";

it("fills each supplied slot once and preserves escaped label provenance", () => {
	assert.equal(
		renderFilledMarkup("{notice} / {counter}", {
			notice: "{counter}",
			counter: "5",
		}),
		"{counter} / 5",
	);
	assert.throws(
		() => renderFilledMarkup("{unknown}", {}),
		/Missing markup slot unknown/,
	);
	assert.equal(
		renderLabelAttributes("quiz", null, (value) => value),
		' data-label="quiz"',
	);
});
