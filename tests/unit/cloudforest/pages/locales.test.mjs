// A printed word retains the exact source addresses of its translated values.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	initializePageLocales,
	wordSpan,
} from "../../../../src/cloudforest/pages/locales.mjs";

it("carries a place source with the localized seat label", () => {
	initializePageLocales();
	const html = wordSpan(
		"score.place",
		{ count: 2, suffix: "nd" },
		{ count: { setting: "example.place" } },
	);
	assert.match(html, /data-label="score\.place"/);
	assert.match(html, /example\.place/);
});
