// announces a new acting seat just once at a settled turn.
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../../src/cloudforest/features/table/managers/acting-seat.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";

it("announces a new acting seat just once at a settled turn", () => {
	const calls = [];
	const seat = { dataset: { seat: "b" } };
	const paint = runForestModules({
		paths: ["features/table/managers/acting-seat.mjs"],
		source: "paintActingSeat",
		sandbox: {
			table: {},
			tableSeats: [seat],
			previousView: { turnSeat: "a" },
			paintSeatMarker: () => undefined,
			readNameOf: () => "Rowan",
			writeSpokenWord: (text) => calls.push(text),
			formatWord: (key, fields) => [key, fields.name],
		},
	});
	paint({ question: null }, seat, true);
	paint({ question: { id: "card" } }, seat, true);
	assert.deepEqual(calls, [["announce.turn", "Rowan"]]);
});
