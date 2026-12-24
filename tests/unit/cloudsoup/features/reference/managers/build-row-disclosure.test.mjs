import assert from "node:assert/strict";
import { it } from "node:test";
import { buildReadingControls } from "../../../../../../src/cloudsoup/features/reference/adapters/reading-layout.mjs";
import { buildRowDisclosure } from "../../../../../../src/cloudsoup/features/reference/managers/build-row-disclosure.mjs";

const setup = ({
	isOpen = false,
	marksTop = 0,
	targetTop = 100,
	animates = false,
} = {}) => {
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
		style: {
			setProperty: (...args) => shift.push(args),
			removeProperty: () => undefined,
		},
		classList: { add: () => undefined, remove: () => undefined },
		addEventListener: () => undefined,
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
		...buildReadingControls({ layout: {} }, {}),
		isMotionReduced: () => false,
		isRowOpen: () => classes.has("is-open"),
		readBounds: (element) => {
			if (element === marks) return { top: marksTop, bottom: 60 };
			if (element === peer) return { top: classes.has("is-open") ? 50 : 35 };
			if (element === group)
				groupMeasurements.push(groupClasses.has("is-found"));
			return { top: targetTop, bottom: targetTop + 40 };
		},
		listFollowingRows: () => (animates ? [peer] : []),
		readMarks: () => marks,
		readViewportHeight: () => 600,
		overviewGroup: () => group,
		scrollTo: (...args) => scrolls.push(args),
	};
	return {
		...buildRowDisclosure(layout),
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
};

it("announces expanded state when the row opens", () => {
	const { row, applyRowOpen, classes, attributes } = setup();
	applyRowOpen(row, true, false);
	assert.equal(classes.has("is-open"), true);
	assert.equal(attributes.get("aria-expanded"), "true");
});

it("announces collapsed state when the row closes", () => {
	const { row, applyRowOpen, classes, attributes } = setup({ isOpen: true });
	applyRowOpen(row, false, false);
	assert.equal(classes.has("is-open"), false);
	assert.equal(attributes.get("aria-expanded"), "false");
});

it("leaves an already open row untouched", () => {
	const { row, applyRowOpen } = setup({ isOpen: true });
	row.querySelector = () => assert.fail("wrote an unchanged disclosure state");
	applyRowOpen(row, true, false);
});

it("starts the following row 15 pixels above its new position when disclosure expands", () => {
	const { row, applyRowOpen, shift } = setup({ animates: true });
	applyRowOpen(row, true, true);
	assert.deepEqual(shift, [["--row-shift", "-15px"]]);
});

it("highlights a visible group for one animation without scrolling", () => {
	const { row, showPageTarget, groupClasses, end, scrolls } = setup();
	showPageTarget(row);
	assert.deepEqual(scrolls, []);
	assert.equal(groupClasses.has("is-found"), true);
	end();
	assert.equal(groupClasses.has("is-found"), false);
	groupClasses.add("is-found");
	end();
	assert.equal(groupClasses.has("is-found"), true);
});

it("uses the requested motion for a target covered by sticky tabs", () => {
	const { row, showPageTarget, groupClasses, scrolls } = setup({
		targetTop: 50,
	});
	showPageTarget(row, { behavior: "smooth" });
	assert.deepEqual(scrolls, [[row, { block: "start", behavior: "smooth" }]]);
	assert.equal(groupClasses.has("is-found"), false);
});

it("clears the previous highlight before remeasuring to restart it", () => {
	const { row, showPageTarget, groupMeasurements, groupClasses } = setup();
	groupClasses.add("is-found");
	showPageTarget(row);
	assert.deepEqual(groupMeasurements, [true, false]);
	assert.equal(groupClasses.has("is-found"), true);
});

it("keeps a visible target in place while the tabs have yet to stick", () => {
	const { row, showPageTarget, scrolls } = setup({
		targetTop: 0,
		marksTop: 1,
	});
	showPageTarget(row, { behavior: "smooth" });
	assert.deepEqual(scrolls, []);
});
