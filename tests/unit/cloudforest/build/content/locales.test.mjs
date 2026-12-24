// A printed word retains the exact source addresses of its translated values.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	startPageLocales,
	renderWordSpan,
} from "../../../../../src/cloudforest/build/content/locales.mjs";

const DATA_LABEL_SCORE_PLACE_PATTERN = /data-label="score\.place"/;
const EXAMPLE_PLACE_PATTERN = /example\.place/;

it("carries a place source with the localized seat label", () => {
	startPageLocales();
	const html = renderWordSpan(
		"score.place",
		{ count: 2, suffix: "nd" },
		{ sources: { count: { setting: "example.place" } } },
	);
	assert.match(html, DATA_LABEL_SCORE_PLACE_PATTERN);
	assert.match(html, EXAMPLE_PLACE_PATTERN);
});
