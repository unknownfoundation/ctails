import assert from "node:assert/strict";
import test from "node:test";
import {
	resolveEntryIcons,
	resolveServiceInitial,
} from "../../../../../src/cloudsunset/build/content/icons.mjs";

test("chooses the first usable ASCII initial after the service prefix", () => {
	assert.deepEqual(
		["AWS 123", "Amazon ‘Snowball’", "AWS —"].map(resolveServiceInitial),
		["1", "S", ""],
	);
});

test("leaves a record without artwork for the letter tile", () => {
	assert.deepEqual(
		[...resolveEntryIcons([{ id: "old-service", icon: null }])],
		[],
	);
});
