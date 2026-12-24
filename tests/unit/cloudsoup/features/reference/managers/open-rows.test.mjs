import assert from "node:assert/strict";
import { it } from "node:test";
import { createRowDisclosure } from "../../../../../../src/cloudsoup/features/reference/managers/open-rows.mjs";

function setup({
	isOpen = false,
	marksTop = 0,
	targetTop = 100,
	animates = false,
} = {}) {
	const classes = new Set(isOpen ? ["is-open"] : []);
	const groupClasses = new Set();
	const attributes = new Map([["aria-expanded", String(isOpen)]]);
	const shift = [];
	const scrolls = [];
	const groupMeasurements = [];
	let end;
	const row = {
		classList: {
			toggle(name, isOn) {
				if (isOn) classes.add(name);
				else classes.delete(name);
			},
		},
		querySelector: () => ({
			setAttribute: (name, value) => attributes.set(name, value),
		}),
	};
	const peer = {
		style: { setProperty: (...args) => shift.push(args), removeProperty() {} },
		classList: { add() {}, remove() {} },
		addEventListener() {},
	};
	const group = {
		classList: {
			add: (name) => groupClasses.add(name),
			remove: (name) => groupClasses.delete(name),
		},
		addEventListener: (_event, callback) => {
			end = callback;
		},
		removeEventListener: () => {
			end = undefined;
		},
	};
	const marks = {};
	const layout = {
		isRowOpen: () => classes.has("is-open"),
		bounds: (element) => {
			if (element === marks) return { top: marksTop, bottom: 60 };
			if (element === peer) return { top: classes.has("is-open") ? 50 : 35 };
			if (element === group)
				groupMeasurements.push(groupClasses.has("is-found"));
			return { top: targetTop, bottom: targetTop + 40 };
		},
		followingRows: () => (animates ? [peer] : []),
		readMarks: () => marks,
		readViewportHeight: () => 600,
		overviewGroup: () => group,
		scrollTo: (...args) => scrolls.push(args),
	};
	return {
		...createRowDisclosure(layout),
		row,
		group,
		classes,
		attributes,
		shift,
		scrolls,
		groupClasses,
		groupMeasurements,
		end: () => end?.(),
	};
}

it("announces expanded state when the row opens", () => {
	const { row, setRowOpen, classes, attributes } = setup();
	setRowOpen(row, true, false);
	assert.equal(classes.has("is-open"), true);
	assert.equal(attributes.get("aria-expanded"), "true");
});

it("announces collapsed state when the row closes", () => {
	const { row, setRowOpen, classes, attributes } = setup({ isOpen: true });
	setRowOpen(row, false, false);
	assert.equal(classes.has("is-open"), false);
	assert.equal(attributes.get("aria-expanded"), "false");
});

it("leaves an already open row untouched", () => {
	const { row, setRowOpen } = setup({ isOpen: true });
	row.querySelector = () => assert.fail("wrote an unchanged disclosure state");
	setRowOpen(row, true, false);
});

it("starts the following row 15 pixels above its new position when disclosure expands", () => {
	const { row, setRowOpen, shift } = setup({ animates: true });
	setRowOpen(row, true, true);
	assert.deepEqual(shift, [["--row-shift", "-15px"]]);
});

it("highlights a visible group for one animation without scrolling", () => {
	const { row, revealPageTarget, groupClasses, end, scrolls } = setup();
	revealPageTarget(row);
	assert.deepEqual(scrolls, []);
	assert.equal(groupClasses.has("is-found"), true);
	end();
	assert.equal(groupClasses.has("is-found"), false);
	groupClasses.add("is-found");
	end();
	assert.equal(groupClasses.has("is-found"), true);
});

it("uses the requested motion for a target covered by sticky tabs", () => {
	const { row, revealPageTarget, groupClasses, scrolls } = setup({
		targetTop: 50,
	});
	revealPageTarget(row, { behavior: "smooth" });
	assert.deepEqual(scrolls, [[row, { block: "start", behavior: "smooth" }]]);
	assert.equal(groupClasses.has("is-found"), false);
});

it("clears the previous highlight before remeasuring to restart it", () => {
	const { row, revealPageTarget, groupMeasurements, groupClasses } = setup();
	groupClasses.add("is-found");
	revealPageTarget(row);
	assert.deepEqual(groupMeasurements, [true, false]);
	assert.equal(groupClasses.has("is-found"), true);
});

it("keeps a visible target in place while the tabs have yet to stick", () => {
	const { row, revealPageTarget, scrolls } = setup({
		targetTop: 0,
		marksTop: 1,
	});
	revealPageTarget(row, { behavior: "smooth" });
	assert.deepEqual(scrolls, []);
});
