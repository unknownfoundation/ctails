// The runtime layout and the generated head use one screen-class definition.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	readPageSettings,
	screenClasses,
	tableLayoutSettings as tableLayout,
} from "../../../../../src/cloudforest/build/content/page-settings.mjs";

it("shares the screen boundaries with the layout without changing the configured width", () => {
	readPageSettings();
	assert.equal(tableLayout.screenBounds, screenClasses);
	assert.equal(screenClasses.phone.below, 768);
});
