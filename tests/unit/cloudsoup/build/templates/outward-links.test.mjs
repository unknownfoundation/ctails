import assert from "node:assert/strict";
import { it } from "node:test";
import { renderOutwardLink } from "../../../../../src/cloudsoup/build/templates/outward-links.mjs";

it("escapes the outward address and retains the native separate-tab hint", () => {
	const markup = renderOutwardLink("https://example.test/?x=1&y=2", "Source");
	assert.match(
		markup,
		/href="https:\/\/example.test\/\?x=1&amp;y=2" target="_blank" rel="noopener">Source /,
	);
	assert.match(markup, /data-label="common.newTab"/);
});
