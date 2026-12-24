// clears the previous seat and marks only the acting seat as current.
import assert from "node:assert/strict";
import { it } from "node:test";
import { paintSeatMarker } from "../../../../../../src/cloudforest/features/table/views/acting-seat.mjs";

it("clears the previous seat and marks only the acting seat as current", () => {
	const states = new Map([
		["a", { "aria-current": "true" }],
		["b", {}],
	]);
	const seats = [...states].map(([id, attrs]) => ({
		id,
		removeAttribute: (name) => {
			delete attrs[name];
		},
		setAttribute: (name, value) => {
			attrs[name] = value;
		},
	}));
	const marks = [];
	paintSeatMarker(
		{ toggleAttribute: (...args) => marks.push(args) },
		seats,
		seats[1],
		true,
	);
	assert.deepEqual([...states.values()], [{}, { "aria-current": "true" }]);
	assert.deepEqual(marks, [["data-current-seat", true]]);
});
