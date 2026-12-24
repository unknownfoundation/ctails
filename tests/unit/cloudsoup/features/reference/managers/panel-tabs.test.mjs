import assert from "node:assert/strict";
import { it } from "node:test";
import { buildPanelTabs } from "../../../../../../src/cloudsoup/features/reference/managers/panel-tabs.mjs";

const setup = ({
	target = null,
	isAtEnd = false,
	menuTop = 0,
	targetBox = { top: 26, bottom: 36 },
} = {}) => {
	const marks = { top: menuTop, bottom: 40 };
	const intro = { id: "intro", top: 0, bottom: isAtEnd ? 0 : 160 };
	const cost = {
		id: "cost",
		top: isAtEnd ? 900 : 160,
		bottom: isAtEnd ? 1000 : 700,
	};
	const link = {};
	const frames = [];
	const paints = [];
	const scrolls = [];
	let scroll;
	let tab;
	let focus;
	let afterTab;
	const panelTabs = buildPanelTabs(
		{
			readMarks: () => marks,
			readBounds: (element) => (element === link ? targetBox : element),
			readViewportHeight: () => 800,
			readFollowMinimum: () => 0,
			readPanels: () => [intro, cost],
			readPanelTarget: () =>
				target
					? { panel: intro, bounds: target }
					: { panel: null, bounds: null },
			readScrollY: () => (isAtEnd ? 400 : 0),
			readPageHeight: () => 1200,
			readReadingGap: () => 2,
			readPanelId: (panel) => panel.id,
			onScroll: (callback) => {
				scroll = callback;
			},
			nextFrame: (callback) => frames.push(callback),
			onTab: (callback) => {
				tab = callback;
			},
			afterTab: (callback) => {
				afterTab = callback;
			},
			onReadingFocus: (callback) => {
				focus = callback;
			},
			isInside: () => false,
			scrollTo: (...args) => scrolls.push(args),
		},
		{ paintCurrentPanel: (element, href) => paints.push([element, href]) },
	);
	return {
		...panelTabs,
		marks,
		link,
		frames,
		paints,
		scrolls,
		scroll: () => scroll(),
		tab: () => tab(),
		focus: () => focus(link),
		afterTab: () => afterTab(),
	};
};

it("selects the panel crossing the reading line", () => {
	const { applyCurrentPanel, paints, marks } = setup();
	applyCurrentPanel();
	assert.deepEqual(paints, [[marks, "#cost"]]);
});

it("selects a visible short fragment's containing panel", () => {
	const { applyCurrentPanel, paints, marks } = setup({
		target: { top: 48, bottom: 64 },
	});
	applyCurrentPanel();
	assert.deepEqual(paints, [[marks, "#intro"]]);
});

it("selects the last panel when no panel crosses the line at the page end", () => {
	const { applyCurrentPanel, paints, marks } = setup({ isAtEnd: true });
	applyCurrentPanel();
	assert.deepEqual(paints, [[marks, "#cost"]]);
});

it("coalesces repeated scrolls into one update per frame", () => {
	const { bindPanelTabs, frames, scroll } = setup();
	bindPanelTabs();
	scroll();
	scroll();
	assert.equal(frames.length, 1);
	frames.shift()();
	scroll();
	assert.equal(frames.length, 1);
});

it("reveals newly tabbed focus while the sticky tabs cover it", () => {
	const { bindPanelTabs, tab, focus, scrolls, link } = setup();
	bindPanelTabs();
	tab();
	focus();
	assert.deepEqual(scrolls, [[link, { block: "start" }]]);
});

it("keeps restored focus in place outside the Tab event", () => {
	const { bindPanelTabs, tab, focus, scrolls, afterTab } = setup();
	bindPanelTabs();
	tab();
	afterTab();
	focus();
	assert.deepEqual(scrolls, []);
});

for (const [condition, options] of [
	["have not stuck", { menuTop: 1 }],
	["sit below the focused control", { targetBox: { top: -20, bottom: 0 } }],
]) {
	it(`leaves keyboard focus alone when the tabs ${condition}`, () => {
		const { bindPanelTabs, tab, focus, scrolls } = setup(options);
		bindPanelTabs();
		tab();
		focus();
		assert.deepEqual(scrolls, []);
	});
}

it("reveals focus when the control has one pixel of height above the fold", () => {
	const { bindPanelTabs, tab, focus, scrolls, link } = setup({
		targetBox: { top: -20, bottom: 1 },
	});
	bindPanelTabs();
	tab();
	focus();
	assert.deepEqual(scrolls, [[link, { block: "start" }]]);
});
