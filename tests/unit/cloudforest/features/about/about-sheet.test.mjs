// keeps About closed while the active table blocks reading.
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../src/cloudforest/features/about/about-sheet.mjs";
import { runForestModules } from "../../../../support/cloudforest/module-probe.mjs";

it("keeps About closed while the active table blocks reading", () => {
	const opens = [];
	const dialog = { open: false };
	let blocked = true;
	const open = runForestModules({
		paths: ["features/about/about-sheet.mjs"],
		source: "showAboutSheet",
		sandbox: {
			pageDocument: {},
			findElement: () => undefined,
			play: () => undefined,
			bindForestAbout: () => ({ dialog, open: () => opens.push("open") }),
			isTableLayerOpen: () => blocked,
			onVisibilityChange: () => undefined,
		},
	});
	open();
	blocked = false;
	open();
	assert.deepEqual(opens, ["open"]);
});
