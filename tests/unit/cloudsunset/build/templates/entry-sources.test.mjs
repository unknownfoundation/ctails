import assert from "node:assert/strict";
import test from "node:test";
import { renderOutwardLink } from "../../../../../src/cloudsunset/build/templates/entry-sources.mjs";

const HREF_HTTPS_EXAMPLE_TEST_PATTERN =
	/^<a href="https:\/\/example\.test\/\?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">Name <span data-label="common.newTab"/;

test("the leaving mark follows the caller’s inline label and its escaped address opens a new tab", () => {
	const markup = renderOutwardLink("https://example.test/?a=1&b=2", "Name");
	assert.match(markup, HREF_HTTPS_EXAMPLE_TEST_PATTERN);
});
