// draws the speaking portrait with its supplied accessible name.
import assert from "node:assert/strict";
import { it } from "node:test";
import { drawOwlLine } from "../../../../../../src/cloudforest/features/table/views/owl-prompt.mjs";

it("draws the speaking portrait with its supplied accessible name", () => {
	const parts = drawOwlLine({
		buildTableElement: (tag, name, textContent) => ({ tag, name, textContent }),
		template: "{answerer} answers.",
		fields: { answerer: "Rowan" },
		animals: { answerer: () => "fox" },
	});
	assert.equal(parts[0].src, "../shared/animals/fox.svg");
	assert.equal(parts[0].alt, "Rowan");
	assert.equal(parts[1].textContent, " answers.");
});
