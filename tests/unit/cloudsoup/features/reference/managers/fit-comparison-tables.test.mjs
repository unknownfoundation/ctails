import assert from "node:assert/strict";
import { it } from "node:test";
import { createComparisonFitting } from "../../../../../../src/cloudsoup/features/reference/managers/fit-comparison-tables.mjs";

function setup({ width = 40, scrollWidth = 50, isStacked = false } = {}) {
	const frame = { scroll: 7, overflowing: true };
	const table = {};
	const painted = new Map();
	const head = {};
	let onResize;
	let updated = 0;
	const layout = {
		frames: () => [frame],
		onResize: (callback) => {
			onResize = callback;
		},
		tableIn: () => table,
		readScroll: (target) => target.scroll,
		restoreScroll: (target, position) => {
			target.scroll = position;
		},
		availableWidth: () => width,
		isStacked: () => isStacked,
		hasOverflow: () => scrollWidth > width,
		readColumns: () => [
			{ head, cells: [] },
			{ head, cells: [] },
		],
		probeText: () => ({
			readWidth: () => 16,
			minimize() {},
			readLineHeight: () => 17,
			remove() {},
		}),
		readPadding: () => 9,
	};
	const view = {
		resetWidths(target) {
			painted.set(target, null);
		},
		paintWidths(target, columns, total) {
			frame.scroll = 0;
			painted.set(target, { columns, total });
		},
		paintOverflow(target, overflowing) {
			target.overflowing = overflowing;
		},
	};
	return {
		...createComparisonFitting(layout, view, () => {
			updated++;
		}),
		frame,
		table,
		painted,
		resize: () => onResize(),
		readPanelUpdates: () => updated,
	};
}

it("removes fitted widths and the keyboard stop from a stacked table", () => {
	const { fitTable, frame, table, painted } = setup({ isStacked: true });
	fitTable(frame);
	assert.equal(painted.get(table), null);
	assert.equal(frame.overflowing, false);
});

it("fits equal columns to their minimums when the frame is smaller", () => {
	const { fitTable, frame, table, painted } = setup();
	fitTable(frame);
	assert.deepEqual(painted.get(table), { columns: [25, 25], total: 50 });
	assert.equal(frame.overflowing, true);
});

it("uses spare room without adding a keyboard stop", () => {
	const { fitTable, frame, table, painted } = setup({
		width: 80,
		scrollWidth: 80,
	});
	fitTable(frame);
	assert.deepEqual(painted.get(table), { columns: [40, 40], total: 80 });
	assert.equal(frame.overflowing, false);
});

it("restores the reader's horizontal scroll after the layout resets it", () => {
	const { fitTable, frame } = setup();
	fitTable(frame);
	assert.equal(frame.scroll, 7);
});

it("clears stale overflow when refitting all stacked frames", () => {
	const { fitTables, frame } = setup({ width: 0 });
	fitTables();
	assert.equal(frame.overflowing, false);
});

it("refits comparison widths when the window resizes", () => {
	const { bindComparisonTables, frame, resize } = setup({ width: 0 });
	bindComparisonTables();
	resize();
	assert.equal(frame.overflowing, false);
});

it("updates the reading panel when the window resizes", () => {
	const { bindComparisonTables, resize, readPanelUpdates } = setup();
	bindComparisonTables();
	resize();
	assert.equal(readPanelUpdates(), 1);
});
