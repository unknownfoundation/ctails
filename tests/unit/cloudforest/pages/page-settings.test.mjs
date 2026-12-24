// The runtime layout and the generated head use one screen-class definition.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	initializePageSettings,
	SCREEN_CLASSES,
	TABLE_LAYOUT,
} from "../../../../src/cloudforest/pages/page-settings.mjs";

it("shares the screen boundaries with the layout without changing the configured width", () => {
	initializePageSettings();
	assert.equal(TABLE_LAYOUT.screenBounds, SCREEN_CLASSES);
	assert.equal(SCREEN_CLASSES.phone.below, 768);
});
