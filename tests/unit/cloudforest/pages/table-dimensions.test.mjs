// The printed deck arrow uses the same dimensions as live drawing.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	initializeTableDimensions,
	HEAP_DIMENSIONS_STYLE,
} from "../../../../src/cloudforest/pages/table-dimensions.mjs";
import {
	initializePageSettings,
	TABLE_LAYOUT,
} from "../../../../src/cloudforest/pages/page-settings.mjs";

it("projects the configured deck-arrow size and travel into the heap", () => {
	initializePageSettings();
	initializeTableDimensions();
	const { size, travel } = TABLE_LAYOUT.centre.deckArrow;
	assert.ok(HEAP_DIMENSIONS_STYLE.includes("--deck-arrow-size:" + size + "px"));
	assert.ok(
		HEAP_DIMENSIONS_STYLE.includes("--deck-arrow-travel:" + travel + "px"),
	);
});
