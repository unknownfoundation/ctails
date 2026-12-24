import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildResponsiveLayout,
	paintResponsivePlacement,
} from "../../../../../src/cloudsoup/features/layout/layout.mjs";

it("supplies the current narrow decision and viewport height and observes their distinct changes", () => {
	const narrowScreenCondition = new EventTarget();
	narrowScreenCondition.matches = true;
	const browser = new EventTarget();
	browser.innerHeight = 620;
	const layout = buildResponsiveLayout(narrowScreenCondition, browser);
	const changes = [];
	layout.onResponsiveChange(() => changes.push(layout.isNarrow()));
	layout.onViewportResize(() => changes.push(layout.readViewportHeight()));

	assert.deepEqual(changes, []);
	assert.equal(layout.isNarrow(), true);
	assert.equal(layout.readViewportHeight(), 620);
	narrowScreenCondition.matches = false;
	narrowScreenCondition.dispatchEvent(new Event("change"));
	browser.innerHeight = 700;
	browser.dispatchEvent(new Event("resize"));
	assert.equal(layout.isNarrow(), false);
	assert.equal(layout.readViewportHeight(), 700);
	assert.deepEqual(changes, [false, 700]);
});

it("places the masthead and field before placing results at either layout", () => {
	const placed = [];
	const placement = {
		paintPhoneMastheadAndSearch: () => placed.push("phone masthead and search"),
		paintDesktopMastheadAndSearch: () =>
			placed.push("desktop masthead and search"),
		paintResultsInSearch: () => placed.push("search results"),
		paintResultsInMain: () => placed.push("main results"),
	};
	paintResponsivePlacement(true, placement);
	paintResponsivePlacement(false, placement);
	assert.deepEqual(placed, [
		"phone masthead and search",
		"search results",
		"desktop masthead and search",
		"main results",
	]);
});
