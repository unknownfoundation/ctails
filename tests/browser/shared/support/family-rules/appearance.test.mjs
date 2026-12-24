// Each appearance rule (G10 to G17) must distinguish a measured fault from its lawful neighbour.
import assert from "node:assert/strict";
import { it } from "node:test";
import { findVisibilityFindings } from "./rules.mjs";

const VIEW = { width: 360, height: 740, scrollWidth: 360 };
const CONTEXT = {
	product: "cloudforest",
	productUrl: "file:///cloudforest/",
	fieldNames: new Set(),
	listValues: new Map(),
};
const INK = "rgb(20, 30, 40)";
const PAPER = "rgb(240, 230, 220)";
const SHADOW = `${INK} 3px 4px 0px 0px`;
const BOX = { left: 20, top: 60, right: 320, bottom: 260 };
const PADDING = { left: 21, top: 61, right: 319, bottom: 259 };
const QUIET = {
	selector: "#back",
	quiet: true,
	background: PAPER,
	box: { left: 30, right: 100, top: 200, bottom: 240 },
};
const MAIN = {
	selector: "#go",
	quiet: false,
	background: INK,
	box: { left: 240, right: 310, top: 200, bottom: 240 },
};
const SHEET = {
	selector: "#sheet",
	box: BOX,
	paddingBox: PADDING,
	shadow: SHADOW,
	shadowColor: INK,
	actions: [QUIET, MAIN],
	optionBackgrounds: [PAPER],
	actionRows: 1,
	actionRowIsLast: true,
	quietAtStart: true,
	mainAtEnd: true,
	footerGap: 16,
	spaceBeforeActions: 16,
};
const CONTROL = {
	selector: "#play",
	borders: ["solid", "none", "none", "none"],
	width: 80,
	height: 40,
	radius: 19,
};
const LINK = {
	selector: "#source",
	name: "Facts",
	listed: false,
	href: "https://example.test/docs#one",
	scope: ["#card", "#section"],
	height: 39,
	background: PAPER,
	headingLines: [{ top: 10, bottom: 30 }],
	markLines: [{ top: 12, bottom: 28 }],
};

const expect = ({ rule, appearance, selectors, context = CONTEXT }) => {
	const { width, height } = VIEW;
	const observations = {
		viewport: VIEW,
		presses: [],
		focus: [],
		windows: [],
		elements: [],
		textClips: [],
		lists: [],
		rows: [],
		appearance: {
			controls: [],
			sheets: [],
			sources: [],
			choiceBackgrounds: [],
			buttonHeight: 40,
			iconButtonSize: 40,
			...appearance,
		},
	};
	assert.deepEqual(
		findVisibilityFindings(observations, context).map((finding) => [
			finding.rule,
			finding.selector,
		]),
		selectors.map((selector) => [rule, selector]),
		`${rule} at ${width} × ${height}`,
	);
};

it("requires no dashed control borders on any side, including a separately measured focus state", () => {
	for (const side of CONTROL.borders.keys()) {
		const borders = CONTROL.borders.map((style, index) =>
			side === index ? "dashed" : style,
		);
		expect({
			rule: "G10",
			appearance: { controls: [{ ...CONTROL, borders }] },
			selectors: ["#play"],
		});
	}
	expect({
		rule: "G10",
		appearance: {
			controls: [CONTROL, { ...CONTROL, borders: ["dashed"], phase: "focus" }],
		},
		selectors: ["#play"],
	});
	expect({
		rule: "G10",
		appearance: { controls: [{ ...CONTROL, outline: "dashed" }] },
		selectors: [],
	});
});

it("limits Forest pressable corner radii and allows only icon-sized squares at the boundary", () => {
	for (const control of [
		{ ...CONTROL, radius: 20 },
		{ ...CONTROL, radius: 35, width: 25 },
		{ ...CONTROL, radius: 21, width: 42, height: 42 },
	])
		expect({
			rule: "G11",
			appearance: { controls: [control] },
			selectors: ["#play"],
		});
	expect({
		rule: "G11",
		appearance: { controls: [CONTROL, { ...CONTROL, width: 40, radius: 20 }] },
		selectors: [],
	});
	expect({
		rule: "G11",
		appearance: { controls: [{ ...CONTROL, radius: 20 }] },
		selectors: [],
		context: {
			...CONTEXT,
			product: "cloudsoup",
		},
	});
});

it("requires distinct source destinations within one section and never reaches up to the head of the card", () => {
	const first = { ...LINK, selector: "#first", name: "Details" };
	expect({
		rule: "G12",
		appearance: { sources: [first, LINK] },
		selectors: ["#source"],
	});
	// the card's head is a section of its own: its link and a section's end link to one page are two sections' links
	expect({
		rule: "G12",
		appearance: { sources: [{ ...first, scope: ["#card"] }, LINK] },
		selectors: [],
	});
	expect({
		rule: "G12",
		appearance: { sources: [LINK, { ...first, scope: ["#card"] }] },
		selectors: [],
	});
	expect({
		rule: "G12",
		appearance: { sources: [first, { ...LINK, scope: ["#card", "#sibling"] }] },
		selectors: [],
	});
	expect({
		rule: "G12",
		appearance: {
			sources: [first, { ...LINK, href: "https://example.test/docs#two" }],
		},
		selectors: [],
	});
	// a section's link and the foot list's row of the same page are one page offered twice by design
	const row = {
		...LINK,
		selector: "#row",
		listed: true,
		height: 60,
		scope: ["#card", "#foot"],
	};
	expect({ rule: "G12", appearance: { sources: [LINK, row] }, selectors: [] });
	expect({
		rule: "G12",
		appearance: { sources: [row, { ...row, selector: "#again" }] },
		selectors: ["#again"],
	});
	expect({
		rule: "G12",
		appearance: {
			sources: [
				row,
				{ ...row, selector: "#other", href: "https://example.test/docs#two" },
			],
		},
		selectors: [],
	});
	// one name for two destinations inside one section
	expect({
		rule: "G12",
		appearance: {
			sources: [
				LINK,
				{
					...LINK,
					selector: "#same-name",
					href: "https://example.test/docs#two",
				},
			],
		},
		selectors: ["#same-name"],
	});
	expect({
		rule: "G12",
		appearance: {
			sources: [
				LINK,
				{
					...LINK,
					selector: "#same-name",
					href: "https://example.test/docs#two",
					scope: ["#card", "#other"],
				},
			],
		},
		selectors: [],
	});
});

it("requires a non-fullscreen sheet to have a solid flat offset shadow in its palette colour", () => {
	for (const shadow of [
		"none",
		`${INK} 0px 0px 0px 2px`,
		`${INK} 3px 4px 1px 0px`,
		`${PAPER} 3px 4px 0px 0px`,
		`inset ${SHADOW}`,
		"rgba(20, 30, 40, 0.5) 3px 4px 0px 0px",
		`${SHADOW}, ${SHADOW}`,
	]) {
		expect({
			rule: "G13",
			appearance: { sheets: [{ ...SHEET, shadow }] },
			selectors: ["#sheet"],
		});
	}
	expect({ rule: "G13", appearance: { sheets: [SHEET] }, selectors: [] });
	const box = { top: 0, left: 0, right: VIEW.width, bottom: VIEW.height };
	expect({
		rule: "G13",
		appearance: { sheets: [{ ...SHEET, box, shadow: "none" }] },
		selectors: [],
	});
});

it("places distinct main actions and quiet actions at the ends of the last row inside the padding box", () => {
	for (const sheet of [
		{ ...SHEET, optionBackgrounds: [PAPER, INK] },
		{ ...SHEET, actionRows: 2 },
		{ ...SHEET, actionRowIsLast: false },
		{ ...SHEET, quietAtStart: false },
		{ ...SHEET, mainAtEnd: false },
		{
			...SHEET,
			actions: [{ ...QUIET, box: { ...QUIET.box, left: 19 } }, MAIN],
		},
		{
			...SHEET,
			actions: [QUIET, { ...MAIN, box: { ...MAIN.box, bottom: 261 } }],
		},
	])
		expect({
			rule: "G14",
			appearance: { sheets: [sheet] },
			selectors: ["#sheet"],
		});
	expect({ rule: "G14", appearance: { sheets: [SHEET] }, selectors: [] });
	expect({
		rule: "G14",
		appearance: {
			sheets: [{ ...SHEET, optionBackgrounds: [], actionRows: 2 }],
		},
		selectors: [],
	});
});

it("refuses a Close or committing action in a reading sheet header", () => {
	const close = { ...QUIET, selector: "#close", isClose: true };
	const commit = { ...MAIN, selector: "#commit", isClose: false };
	const reading = {
		...SHEET,
		kind: "reading",
		actions: [],
		optionBackgrounds: [],
	};
	expect({
		rule: "G14",
		appearance: { sheets: [{ ...reading, headerActions: [close] }] },
		selectors: ["#sheet"],
	});
	expect({
		rule: "G14",
		appearance: { sheets: [{ ...reading, headerActions: [close, commit] }] },
		selectors: ["#sheet"],
	});
	expect({
		rule: "G14",
		appearance: {
			sheets: [{ ...reading, kind: "confirmation", headerActions: [close] }],
		},
		selectors: ["#sheet"],
	});
});

it("limits empty space above an action row to the family footer gap", () => {
	expect({
		rule: "G15",
		appearance: { sheets: [{ ...SHEET, spaceBeforeActions: 17 }] },
		selectors: ["#sheet"],
	});
	expect({
		rule: "G15",
		appearance: { sheets: [SHEET, { ...SHEET, spaceBeforeActions: 0 }] },
		selectors: [],
	});
});

it("keeps source links shorter than a button and distinct from all rendered choice backgrounds", () => {
	expect({
		rule: "G16",
		appearance: { sources: [{ ...LINK, height: 40 }] },
		selectors: ["#source"],
	});
	expect({
		rule: "G16",
		appearance: { sources: [LINK], choiceBackgrounds: [INK, PAPER] },
		selectors: ["#source"],
	});
	expect({
		rule: "G16",
		appearance: { sources: [LINK], choiceBackgrounds: [INK] },
		selectors: [],
	});
	expect({
		rule: "G16",
		appearance: { sources: [{ ...LINK, height: 60 }] },
		selectors: ["#source"],
	});
	expect({
		rule: "G16",
		appearance: { sources: [{ ...LINK, lines: 2, height: 60 }] },
		selectors: [],
	});
});

it("lets a source row use the 24 px link target and wrap", () => {
	const row = { ...LINK, listed: true };
	expect({
		rule: "G16",
		appearance: { sources: [{ ...row, height: 60 }] },
		selectors: [],
	});
	expect({
		rule: "G16",
		appearance: { sources: [{ ...row, height: 24 }] },
		selectors: [],
	});
	expect({
		rule: "G16",
		appearance: { sources: [{ ...row, height: 23 }] },
		selectors: ["#source"],
	});
	expect({
		rule: "G16",
		appearance: {
			sources: [{ ...row, height: 60 }],
			choiceBackgrounds: [PAPER],
		},
		selectors: ["#source"],
	});
});

it("keeps every heading source mark on the final word’s line", () => {
	expect({
		rule: "G17",
		appearance: {
			sources: [
				{
					...LINK,
					headingLines: [
						{ top: 10, bottom: 30 },
						{ top: 34, bottom: 54 },
					],
				},
			],
		},
		selectors: ["#source"],
	});
	expect({
		rule: "G17",
		appearance: {
			sources: [{ ...LINK, markLines: [{ top: 32, bottom: 52 }] }],
		},
		selectors: ["#source"],
	});
	expect({ rule: "G17", appearance: { sources: [LINK] }, selectors: [] });
});
