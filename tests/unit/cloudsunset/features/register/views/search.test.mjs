import assert from "node:assert/strict";
import test from "node:test";
import { renderSearch } from "../../../../../../src/cloudsunset/features/register/views/search.mjs";
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

test("the finder starts with its supplied label and no result announcement", () => {
	const doc = builtDocument(
		renderSearch({
			renderDrawing: () => "<svg></svg>",
			renderLabelledWord: (_key, options) =>
				options?.tag === "label"
					? '<label for="find-input">Find a retirement</label>'
					: "Clear",
		}),
	);
	assert.equal(
		doc.querySelector('label[for="find-input"]').textContent,
		"Find a retirement",
	);
	assert.equal(doc.querySelector('[aria-live="polite"]').textContent, "");
	assert.equal(doc.getElementById("find-empty").hidden, true);
});
