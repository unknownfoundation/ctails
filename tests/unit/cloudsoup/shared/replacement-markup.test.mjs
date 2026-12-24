import assert from "node:assert/strict";
import { test } from "node:test";
import { renderNamedReplacement } from "../../../../src/cloudsoup/shared/replacement-markup.mjs";

test("uses the supplied named replacement with the same decorative arrow and hidden label", () => {
	const markup = renderNamedReplacement(
		{ text: "Next service" },
		{
			renderDrawing: (name) => `<svg>${name}</svg>`,
			renderLabelledWord: (key, { attrs }) => `<span${attrs}>${key}</span>`,
			renderField: ({ text }) => text,
		},
	);
	assert.equal(
		markup,
		' <span class="replacement"><svg>arrow-to-replacement</svg><span><span class="visually-hidden">row.moveTo</span> Next service</span></span>',
	);
});
