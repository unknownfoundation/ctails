import assert from "node:assert/strict";
import { it } from "node:test";
import {
	isDesktopEntranceVisible,
	readDesktopEntranceCloud,
	readPhoneEntranceCloud,
} from "../../../../../../src/cloudballoon/features/flight/adapters/entrance-adapter.mjs";
import { supplyGlobals } from "../../../../../fixtures/cloudballoon/browser-values.mjs";

it("reads the rendered desktop entrance's visibility and the two ending clouds", (test) => {
	const desktop = {};
	const phoneCloud = {};
	const desktopCloud = {};
	const elements = {
		".parting-desktop": desktop,
		".parting-cloud-right": phoneCloud,
		".desktop-parting-cloud-tall": desktopCloud,
	};
	const style = { display: "none" };
	supplyGlobals(test, {
		document: { querySelector: (selector) => elements[selector] },
		getComputedStyle(element) {
			assert.equal(element, desktop);
			return style;
		},
	});

	assert.equal(isDesktopEntranceVisible(), false);
	style.display = "block";
	assert.equal(isDesktopEntranceVisible(), true);
	assert.equal(readPhoneEntranceCloud(), phoneCloud);
	assert.equal(readDesktopEntranceCloud(), desktopCloud);
});
