import assert from "node:assert/strict";
import test from "node:test";
import { bindAboutDialog } from "../../../../../src/cloudsunset/features/about/about-manager.mjs";

test("the address opens About from the family bar", () => {
	const openings = [];
	bindAboutDialog(true, () => () => openings.push("family bar"));
	assert.deepEqual(openings, ["family bar"]);
});

test("a plain visit leaves the bound About closed", () => {
	const actions = [];
	bindAboutDialog(false, () => {
		actions.push("bound");
		return () => actions.push("opened");
	});
	assert.deepEqual(actions, ["bound"]);
});
