// Frame selection and guide geometry can be checked without a browser.
import assert from "node:assert/strict";
import { it } from "node:test";

it("S1.18 selects only the requested table states and sizes and draws the configured stump", async () => {
	const { captureJobs, drawGuides } = await import(
		"../../../scripts/look/capture-table-layout.mjs"
	);
	const jobs = captureJobs({
		state: ["?game=flash&state=pick", "?state=choose&seats=2"],
		size: ["810x610", "810x720"],
	});
	assert.deepEqual(
		jobs.map(({ query, width, height }) => [query, width, height]),
		[
			["?game=flash&state=pick", 810, 610],
			["?game=flash&state=pick", 810, 720],
			["?state=choose&seats=2", 810, 610],
			["?state=choose&seats=2", 810, 720],
		],
	);
	assert.equal(new Set(jobs.map((job) => job.name)).size, 4);
	const shapes = [];
	const element = () => ({
		style: {},
		setAttribute(name, value) {
			this[name] = value;
		},
		append() {},
	});
	const table = {
		...element(),
		getBoundingClientRect: () => ({ width: 200, height: 100, x: 0, y: 0 }),
	};
	drawGuides(
		{
			bark: { centreX: 0.4, centreY: 0.5, radiusX: 0.3, radiusY: 0.2 },
			stumpInset: 3,
		},
		{
			getElementById: () => table,
			createElementNS: (_, tag) => {
				const shape = element();
				if (tag === "ellipse") shapes.push(shape);
				return shape;
			},
			querySelectorAll: () => [],
			querySelector: () => null,
		},
	);
	assert.deepEqual(
		shapes.map(({ cx, cy, rx, ry }) => [cx, cy, rx, ry]),
		[[80, 50, 57, 17]],
	);
});

it("outlines the occupied bar under a Ladder plate", async () => {
	const { drawGuides } = await import(
		"../../../scripts/look/capture-table-layout.mjs"
	);
	const box = (left, top, width, height) => ({
		getBoundingClientRect: () => ({ left, top, width, height }),
	});
	const table = { ...box(8, 12, 200, 100), append() {} };
	const bar = box(30, 60, 96, 12);
	const seat = {
		querySelector: (selector) =>
			selector === ".plate-bar:not([hidden])" ? bar : null,
		querySelectorAll: () => [],
	};
	const rectangles = [];
	drawGuides(
		{
			bark: { centreX: 0.5, centreY: 0.5, radiusX: 0.45, radiusY: 0.46 },
			stumpInset: 5,
		},
		{
			getElementById: () => table,
			querySelectorAll: () => [seat],
			querySelector: () => null,
			createElementNS: (_, tag) => {
				const shape = {
					style: {},
					setAttribute(name, value) {
						this[name] = value;
					},
					append() {},
				};
				if (tag === "rect") rectangles.push(shape);
				return shape;
			},
		},
	);
	assert.deepEqual(
		rectangles.map(({ x, y, width, height }) => [x, y, width, height]),
		[[22, 48, 96, 12]],
	);
});
