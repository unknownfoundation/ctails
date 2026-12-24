import assert from "node:assert/strict";
import test from "node:test";
import { renderOutwardLink } from "../../../../../src/cloudsunset/build/templates/entry-sources.mjs";

test("the leaving mark follows the caller’s inline label and its escaped address opens a new tab", () => {
	const markup = renderOutwardLink("https://example.test/?a=1&b=2", "Name");
	assert.match(
		markup,
		/^<a href="https:\/\/example\.test\/\?a=1&amp;b=2" target="_blank" rel="noopener">Name <span data-label="common.newTab"/,
	);
});
