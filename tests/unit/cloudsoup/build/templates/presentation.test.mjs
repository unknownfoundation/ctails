import assert from "node:assert/strict";
import { it } from "node:test";
import { renderPagePhoneHead } from "../../../../../src/cloudsoup/build/templates/presentation.mjs";

it("gives the phone header the registered search and area labels", () => {
	const markup = renderPagePhoneHead();
	assert.match(
		markup,
		/aria-label="Areas"[^>]*data-label-aria="areas.heading"/,
	);
	assert.match(
		markup,
		/aria-label="Search"[^>]*data-label-aria="search.label"/,
	);
});
