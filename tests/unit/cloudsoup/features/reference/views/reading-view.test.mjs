import assert from "node:assert/strict";
import { it } from "node:test";
import { buildReadingView } from "../../../../../../src/cloudsoup/features/reference/views/reading-view.mjs";

it("unhides the reference's disclosure control and reading bar", () => {
	const row = { hidden: true };
	const cardNavigationBar = { hidden: true };
	buildReadingView({
		listReferenceElements: () => [row],
		cardNavigationBar,
	}).paintControlsVisible();
	assert.equal(row.hidden, false);
	assert.equal(cardNavigationBar.hidden, false);
});

it("paints the supplied sticky and bar heights as root properties", () => {
	const writes = new Map();
	const view = buildReadingView({
		root: { style: { setProperty: (...args) => writes.set(...args) } },
	});
	view.paintTabsHeight(42);
	view.paintBarHeights({ top: 58, family: 37 });
	assert.deepEqual(
		[...writes],
		[
			["--marks-height", "42px"],
			["--top-height", "58px"],
			["--fam-height", "37px"],
		],
	);
});
