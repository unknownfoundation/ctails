import assert from "node:assert/strict";
import { it } from "node:test";
import { renderPagePhoneHead } from "../../../../../src/cloudsoup/build/templates/presentation.mjs";

const ARIA_LABEL_AREAS_DATA_PATTERN =
	/aria-label="Areas"[^>]*data-label-aria="areas.heading"/;
const ARIA_LABEL_SEARCH_DATA_PATTERN =
	/aria-label="Search"[^>]*data-label-aria="search.label"/;

it("gives the phone header the registered search and area labels", () => {
	const markup = renderPagePhoneHead();
	assert.match(markup, ARIA_LABEL_AREAS_DATA_PATTERN);
	assert.match(markup, ARIA_LABEL_SEARCH_DATA_PATTERN);
});
