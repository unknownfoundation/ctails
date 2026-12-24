// The printed deck arrow uses the same dimensions as live drawing.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	startTableDimensions,
	heapDimensionsStyle,
} from "../../../../../src/cloudforest/build/templates/table-dimensions.mjs";
import {
	startPageSettings,
	tableLayout,
} from "../../../../../src/cloudforest/build/content/page-settings.mjs";

it("projects the configured deck-arrow size and travel into the heap", () => {
	startPageSettings();
	startTableDimensions();
	const { size, travel } = tableLayout.centre.deckArrow;
	assert.ok(heapDimensionsStyle.includes("--deck-arrow-size:" + size + "px"));
	assert.ok(
		heapDimensionsStyle.includes("--deck-arrow-travel:" + travel + "px"),
	);
});
