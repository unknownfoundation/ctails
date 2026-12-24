// hands flight size and coordinates to CSS as pixel values.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	paintDealPosition,
	paintDealWidth,
} from "../../../../../../src/cloudforest/features/table/views/card-flight.mjs";

it("hands flight size and coordinates to CSS as pixel values", () => {
	const values = new Map();
	const flight = {
		dataset: {},
		style: { setProperty: (name, value) => values.set(name, value) },
	};
	paintDealWidth(flight, 48, { closest: () => ({}) });
	paintDealPosition(flight, { height: 66.5, left: -9.25, top: 12 });
	assert.deepEqual(
		[...values],
		[
			["--flight-width", "48px"],
			["--flight-height", "66.5px"],
			["--flight-x", "-9.25px"],
			["--flight-y", "12px"],
		],
	);
	assert.deepEqual(flight.dataset, { toTurn: "" });
});
