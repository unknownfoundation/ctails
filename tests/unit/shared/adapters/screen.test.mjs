import assert from "node:assert/strict";
import { it } from "node:test";
import {
	bindViewportResize,
	readScreenCondition,
	readViewportHeight,
	readViewportWidth,
} from "../../../../src/shared/adapters/screen.mjs";

it("gives the current width in viewport pixels", () => {
	assert.equal(readViewportWidth({ innerWidth: 767 }), 767);
});

it("gives the current height in viewport pixels", () => {
	assert.equal(readViewportHeight({ innerHeight: 639 }), 639);
});

it("passes resize to the supplied listener without an initial invocation", () => {
	const viewport = new EventTarget();
	const calls = [];
	bindViewportResize((event) => calls.push(event.type), viewport);
	assert.deepEqual(calls, []);
	viewport.dispatchEvent(new Event("resize"));
	assert.deepEqual(calls, ["resize"]);
});

it("reads the declared screen predicate from the supplied viewport", () => {
	const queries = [];
	const viewport = {
		matchMedia(query) {
			queries.push(query);
			return { matches: true };
		},
	};
	assert.equal(
		readScreenCondition("--condition-reduced-motion", viewport).matches,
		true,
	);
	assert.deepEqual(queries, ["(prefers-reduced-motion: reduce)"]);
});
