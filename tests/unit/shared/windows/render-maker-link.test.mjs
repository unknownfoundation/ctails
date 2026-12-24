import assert from "node:assert/strict";
import { it } from "node:test";
import { renderMakerLink } from "../../../../src/shared/windows/render-maker-link.mjs";

it("places the maker’s link and supplied label in one paragraph", () => {
	const label = (name) => ({ "common.maker": "The Foundation" })[name];
	const link = (address, text) =>
		`<a href="${address}" target="_blank">${text}</a>`;

	assert.equal(
		renderMakerLink("https://example.test/foundation", label, link),
		'<p><a href="https://example.test/foundation" target="_blank">The Foundation</a></p>',
	);
});
