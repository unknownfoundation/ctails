// captures and scrolls the active hand.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	writeHandDragCapture,
	scrollHandTo,
	isHandScrollable,
	readHandOffset,
	isHandDragCaptured,
	readHandDragFontSize,
	bindHandRailEvents,
} from "../../../../../../src/cloudforest/features/table/adapters/hand-rail.mjs";
import { HAND_SCROLL_ATTRIBUTE } from "../../../../../../src/cloudforest/features/table/consts/table-markup.mjs";
import { installBrowserGlobals } from "../../../../../support/shared/install-browser-globals.mjs";

it("captures and scrolls the active hand", () => {
	const calls = [];
	const hand = {
		setPointerCapture: (id) => calls.push(id),
		setAttribute: (...attribute) => calls.push(attribute),
	};
	writeHandDragCapture(hand, 33);
	scrollHandTo(hand, 56);
	assert.deepEqual(calls, [33, ["data-hand-drag", ""]]);
	assert.equal(hand.scrollLeft, 56);
});

it("reads whether a hand scrolls, how far, whether a pointer is captured and the font size that scales a drag", (test) => {
	const hand = {
		scrollLeft: 120,
		hasAttribute: (name) => name === HAND_SCROLL_ATTRIBUTE,
		hasPointerCapture: (pointer) => pointer === 7,
	};
	assert.equal(isHandScrollable(hand), true);
	assert.equal(isHandScrollable({ hasAttribute: () => false }), false);
	assert.equal(readHandOffset(hand), 120);
	assert.equal(isHandDragCaptured(hand, 7), true);
	assert.equal(isHandDragCaptured(hand, 8), false);
	const root = {};
	installBrowserGlobals(test, {
		getComputedStyle: (element) =>
			element === root ? { fontSize: "18.5px" } : {},
	});
	assert.equal(readHandDragFontSize(root), 18.5);
});

it("starts and moves a drag with the given handlers and ends it on release, cancel and a lost capture", () => {
	const handlers = new Map();
	const removed = [];
	const hand = {
		addEventListener: (type, handler) => handlers.set(type, handler),
		removeAttribute: (name) => removed.push(name),
		hasAttribute: () => false,
	};
	const press = () => undefined;
	const move = () => undefined;
	let releases = 0;
	bindHandRailEvents(hand, { press, move, release: () => releases++ });
	assert.equal(handlers.get("pointerdown"), press);
	assert.equal(handlers.get("pointermove"), move);
	for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
		handlers.get(type)();
	assert.equal(releases, 3);
	assert.deepEqual(removed, [
		"data-hand-drag",
		"data-hand-drag",
		"data-hand-drag",
	]);
});

it("refuses the browser's own drag of a scrolling hand and leaves a still hand alone", () => {
	const dragStartOf = (scrolls) => {
		const handlers = new Map();
		bindHandRailEvents(
			{
				addEventListener: (type, handler) => handlers.set(type, handler),
				removeAttribute: () => undefined,
				hasAttribute: () => scrolls,
			},
			{
				press: () => undefined,
				move: () => undefined,
				release: () => undefined,
			},
		);
		let prevented = false;
		handlers.get("dragstart")({
			preventDefault: () => {
				const assignedValue = true;
				prevented = assignedValue;
				return assignedValue;
			},
		});
		return prevented;
	};
	assert.equal(dragStartOf(true), true);
	assert.equal(dragStartOf(false), false);
});
