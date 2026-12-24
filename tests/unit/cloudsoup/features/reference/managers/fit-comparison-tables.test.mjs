import assert from "node:assert/strict";
import { it } from "node:test";
import { buildComparisonFitting } from "../../../../../../src/cloudsoup/features/reference/managers/fit-comparison-tables.mjs";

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
		buildTextProbe: () => ({
			readWidth: () => 16,
			minimize: () => undefined,
			readLineHeight: () => 17,
			remove: () => undefined,
		}),
		readPadding: () => 9,
	};
	const view = {
		paintDefaultWidths(target) {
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
		...buildComparisonFitting(layout, view, () => {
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
	const { applyTableFit, frame, table, painted } = setup({ isStacked: true });
	applyTableFit(frame);
	assert.equal(painted.get(table), null);
	assert.equal(frame.overflowing, false);
});

it("fits equal columns to their minimums when the frame is smaller", () => {
	const { applyTableFit, frame, table, painted } = setup();
	applyTableFit(frame);
	assert.deepEqual(painted.get(table), { columns: [25, 25], total: 50 });
	assert.equal(frame.overflowing, true);
});

it("uses spare room without adding a keyboard stop", () => {
	const { applyTableFit, frame, table, painted } = setup({
		width: 80,
		scrollWidth: 80,
	});
	applyTableFit(frame);
	assert.deepEqual(painted.get(table), { columns: [40, 40], total: 80 });
	assert.equal(frame.overflowing, false);
});

it("restores the reader's horizontal scroll after the layout resets it", () => {
	const { applyTableFit, frame } = setup();
	applyTableFit(frame);
	assert.equal(frame.scroll, 7);
});

it("clears stale overflow when refitting all stacked frames", () => {
	const { applyTableFits, frame } = setup({ width: 0 });
	applyTableFits();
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
