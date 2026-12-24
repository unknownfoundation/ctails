import assert from "node:assert/strict";
import { it } from "node:test";
import { renderOutwardLink } from "../../../../../src/cloudsoup/build/templates/outward-links.mjs";
import { readPageLocales } from "../../../../../src/cloudsoup/build/content/locales.mjs";

readPageLocales();

const DATA_LABEL_COMMON_NEW_TAB_PATTERN = /data-label="common.newTab"/;

const HREF_HTTPS_EXAMPLE_TEST_PATTERN =
	/href="https:\/\/example.test\/\?x=1&amp;y=2" target="_blank" rel="noopener noreferrer">Source /;

it("escapes the outward address and retains the native separate-tab hint", () => {
	const markup = renderOutwardLink("https://example.test/?x=1&y=2", "Source");
	assert.match(markup, HREF_HTTPS_EXAMPLE_TEST_PATTERN);
	assert.match(markup, DATA_LABEL_COMMON_NEW_TAB_PATTERN);
});
