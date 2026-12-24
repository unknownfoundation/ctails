import assert from "node:assert/strict";
import { it } from "node:test";
import { renderPhoneHead } from "../../../../../src/cloudsoup/features/drawer-and-search-layer/phone-head-view.mjs";

it("draws the two collapsed controls and their intended target addresses", () => {
	const markup = renderPhoneHead({
		renderWord: (key) => key,
		renderLabelledWord: (key) => key,
		drawing: () => "",
	});
	assert.match(
		markup,
		/id="services"[^>]+aria-expanded="false" aria-controls="side"/,
	);
	assert.match(
		markup,
		/id="search-open"[^>]+aria-expanded="false" aria-controls="search"/,
	);
	assert.match(markup, /class="phone-head-masthead"/);
});
