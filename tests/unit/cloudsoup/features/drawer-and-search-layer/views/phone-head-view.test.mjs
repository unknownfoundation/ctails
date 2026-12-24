import assert from "node:assert/strict";
import { it } from "node:test";
import { renderPhoneHead } from "../../../../../../src/cloudsoup/features/drawer-and-search-layer/views/phone-head-view.mjs";

const ID_SEARCH_OPEN_ARIA_PATTERN =
	/id="search-open"[^>]+aria-expanded="false" aria-controls="search"/;

const CLASS_PHONE_HEAD_MASTHEAD_PATTERN = /class="phone-head-masthead"/;

const ID_SERVICES_ARIA_EXPANDED_PATTERN =
	/id="services"[^>]+aria-expanded="false" aria-controls="side"/;

it("draws the two collapsed controls and their intended target addresses", () => {
	const markup = renderPhoneHead({
		renderWord: (key) => key,
		renderLabelledWord: (key) => key,
		renderDrawing: () => "",
	});
	assert.match(markup, ID_SERVICES_ARIA_EXPANDED_PATTERN);
	assert.match(markup, ID_SEARCH_OPEN_ARIA_PATTERN);
	assert.match(markup, CLASS_PHONE_HEAD_MASTHEAD_PATTERN);
});
