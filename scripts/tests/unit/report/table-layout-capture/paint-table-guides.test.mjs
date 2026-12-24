import assert from "node:assert/strict";
import { it } from "node:test";
import {
	paintGuides,
	readJobs,
} from "../../../../report/table-layout-capture/paint-table-guides.mjs";
import { prepareGuideDocument } from "./fixtures/table-guide-values.mjs";

const SUPPLY_STATE_AND_SIZE_PATTERN = /Supply --state and --size/;
const REPEATED_CAPTURE_PATTERN = /Repeated capture/;
const INVALID_WIDTH_PATTERN = /invalid width/;

it("outlines the occupied bar under a Ladder plate", () => {
	const bar = {
		getBoundingClientRect: () => ({ left: 30, top: 60, width: 96, height: 12 }),
	};
	const seat = {
		querySelector: (selector) =>
			selector === ".plate-bar:not([hidden])" ? bar : null,
		querySelectorAll: () => [],
	};
	const { document, shapes } = prepareGuideDocument(
		{ left: 8, top: 12, width: 200, height: 100 },
		[seat],
	);
	paintGuides(
		{
			bark: { centreX: 0.5, centreY: 0.5, radiusX: 0.45, radiusY: 0.46 },
			stumpInset: 5,
		},
		document,
	);

	assert.deepEqual(
		shapes
			.filter(({ tag }) => tag === "rect")
			.map(({ attributes: { x, y, width, height } }) => [x, y, width, height]),
		[[22, 48, 96, 12]],
	);
});

it("refuses missing, invalid and repeated viewport selections", () => {
	const query = "?state=choose";
	const states = [{ state: query }];
	assert.throws(
		() => readJobs({ state: [query] }, states),
		SUPPLY_STATE_AND_SIZE_PATTERN,
	);
	assert.throws(
		() => readJobs({ state: [query], size: ["0x610"] }, states),
		INVALID_WIDTH_PATTERN,
	);
	assert.throws(
		() => readJobs({ state: [query], size: ["810x610", "810x610"] }, states),
		REPEATED_CAPTURE_PATTERN,
	);
});
