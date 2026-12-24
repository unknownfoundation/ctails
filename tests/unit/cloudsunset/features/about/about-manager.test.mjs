import assert from "node:assert/strict";
import test from "node:test";
import { buildAboutDialogControls } from "../../../../../src/cloudsunset/features/about/about-manager.mjs";

test("the address opens About from the family bar", () => {
	const openings = [];
	buildAboutDialogControls(true, () => ({
		openFromBar: () => openings.push("family bar"),
	}));
	assert.deepEqual(openings, ["family bar"]);
});

test("a plain visit leaves the bound About closed", () => {
	const actions = [];
	buildAboutDialogControls(false, () => {
		actions.push("bound");
		return { openFromBar: () => actions.push("opened") };
	});
	assert.deepEqual(actions, ["bound"]);
});

test("the bound About can be closed for an address", () => {
	const actions = [];
	const about = buildAboutDialogControls(false, () => ({
		openFromBar: () => actions.push("opened"),
		isOpen: () => true,
		close: () => actions.push("closed"),
	}));
	about.hide();
	assert.deepEqual(actions, ["closed"]);
});
