import assert from "node:assert/strict";
import { it } from "node:test";
import { buildOpeningAreaControls } from "../../../../../../src/cloudsoup/features/reference/managers/reveal-current-area.mjs";

function setup(areaBounds, { isNarrow = false, observes = true } = {}) {
	const list = { scroll: 90 };
	const area = {};
	const link = {};
	const areas = {};
	const resize = [];
	let gesture;
	let refits = 0;
	const fonts = Promise.withResolvers();
	const layout = {
		readAreaList: () => list,
		readCurrentArea: () => area,
		readAreaLink: (selected) => {
			assert.equal(selected, area);
			return link;
		},
		readBounds: (target) =>
			target === list ? { top: 12, bottom: 100 } : areaBounds,
		isNarrow: () => isNarrow,
		resetAreaScroll: (target) => {
			target.scroll = 0;
		},
		adjustAreaScroll: (target, delta) => {
			target.scroll += delta;
		},
		readFonts: () => fonts.promise,
		onOpeningGesture: (callback) => {
			gesture = callback;
		},
		readAreas: () => areas,
		canResizeObserve: () => observes,
		bindSizeObservation: (callback, target) =>
			resize.push({ callback, target }),
	};
	return {
		list,
		areas,
		resize,
		fonts,
		opening: buildOpeningAreaControls(layout, () => {
			refits++;
		}),
		gesture: () => gesture(),
		readRefits: () => refits,
	};
}

it("starts from the top before revealing a lower area", () => {
	const { list, opening } = setup({ top: 140, bottom: 170 });
	opening.showCurrentArea(true);
	assert.equal(list.scroll, 128);
});

it("adjusts the existing scroll when a reader follows an area above the viewport", () => {
	const { list, opening } = setup({ top: -4, bottom: 28 });
	opening.showCurrentArea(false);
	assert.equal(list.scroll, 74);
});

it("keeps the existing scroll when the area already fits", () => {
	const { list, opening } = setup({ top: 20, bottom: 50 });
	opening.showCurrentArea(false);
	assert.equal(list.scroll, 90);
});

it("leaves the phone's list scroll alone", () => {
	const { list, opening } = setup(
		{ top: 140, bottom: 170 },
		{ isNarrow: true },
	);
	opening.showCurrentArea(true);
	assert.equal(list.scroll, 90);
});

it("brings the area into view as its list resizes during opening", () => {
	const { opening, list, areas, resize } = setup({ top: 140, bottom: 170 });
	opening.bindOpeningLayout();
	assert.equal(resize[0].target, areas);
	resize[0].callback();
	assert.equal(list.scroll, 128);
});

it("stops automatic resizing of the list after reader input", () => {
	const { opening, list, resize, gesture } = setup({ top: 140, bottom: 170 });
	opening.bindOpeningLayout();
	gesture();
	resize[0].callback();
	assert.equal(list.scroll, 90);
});

it("ends the opening as soon as the reader uses the keyboard", () => {
	const { opening, gesture } = setup({ top: 140, bottom: 170 });
	opening.bindOpeningLayout();
	assert.equal(opening.isOpeningPage(), true);
	gesture();
	assert.equal(opening.isOpeningPage(), false);
});

it("ends the opening when a same-page link takes over", () => {
	const { opening } = setup({});
	assert.equal(opening.isOpeningPage(), true);
	opening.stopOpeningLayout();
	assert.equal(opening.isOpeningPage(), false);
});

it("refits comparison widths when fonts arrive", async () => {
	const { opening, fonts, readRefits } = setup({});
	opening.bindOpeningLayout();
	fonts.resolve();
	await fonts.promise;
	assert.equal(readRefits(), 1);
});

it("still tracks reader input without a resize observer", () => {
	const { opening, resize, gesture } = setup({}, { observes: false });
	opening.bindOpeningLayout();
	assert.equal(resize.length, 0);
	gesture();
	assert.equal(opening.isOpeningPage(), false);
});
