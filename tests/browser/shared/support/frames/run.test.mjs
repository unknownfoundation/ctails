import assert from "node:assert/strict";
import { it } from "node:test";
import { sampledStates } from "./states.mjs";

const EMPTY_FRAME_SAMPLE_PATTERN = /empty frame sample/;
const STRAY_PATTERN = /stray\.html/;
const SELECTED_PATTERN = /selected\.html/;

const selected = "selected.html",
	outside = "outside.html";

const registry = {
	pages: { [selected]: {}, [outside]: {} },
	states: [
		{ page: selected, state: "" },
		{ page: outside, state: "" },
		{ page: selected, state: "#more", wait: 1200, design: "old.html#more" },
	],
};

const sample = [{ page: selected, reasons: ["Full card"] }];

it("keeps all states, waits and design addresses of each sampled page", () => {
	assert.deepEqual(sampledStates(registry, sample), [
		registry.states[0],
		registry.states[2],
	]);
});
it("rejects empty samples and pages with no registered state", () => {
	assert.throws(
		() => sampledStates(registry, []),
		new RegExp(EMPTY_FRAME_SAMPLE_PATTERN),
	);
	assert.throws(
		() => sampledStates(registry, [{ page: "stray.html" }]),
		new RegExp(STRAY_PATTERN),
	);
	assert.throws(
		() => sampledStates({ ...registry, states: [registry.states[1]] }, sample),
		new RegExp(SELECTED_PATTERN),
	);
});
