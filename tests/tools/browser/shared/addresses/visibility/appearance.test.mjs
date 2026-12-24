// Each appearance rule (G10 to G17) must distinguish a measured fault from its lawful neighbour.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findVisibilityFindings } from "../../../../../browser/shared/addresses/visibility/rules.mjs";

const VIEW = { width: 360, height: 740, scrollWidth: 360 };
const CONTEXT = {
	product: "cloudforest",
	productUrl: "file:///cloudforest/",
	fieldNames: new Set(),
	listValues: new Map(),
};
const INK = "rgb(20, 30, 40)";
const PAPER = "rgb(240, 230, 220)";
const SHADOW = INK + " 3px 4px 0px 0px";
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

function expect(rule, appearance, selectors, context = CONTEXT) {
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
}

describe("registered appearance rules", () => {
	it("G10 requires no dashed control borders on any side, including a separately measured focus state", () => {
		for (const side of CONTROL.borders.keys()) {
			const borders = CONTROL.borders.map((style, index) =>
				side === index ? "dashed" : style,
			);
			expect("G10", { controls: [{ ...CONTROL, borders }] }, ["#play"]);
		}
		expect(
			"G10",
			{
				controls: [
					CONTROL,
					{ ...CONTROL, borders: ["dashed"], phase: "focus" },
				],
			},
			["#play"],
		);
		expect("G10", { controls: [{ ...CONTROL, outline: "dashed" }] }, []);
	});

	it("G11 limits Forest pressable corner radii and allows only icon-sized squares at the boundary", () => {
		for (const control of [
			{ ...CONTROL, radius: 20 },
			{ ...CONTROL, radius: 35, width: 25 },
			{ ...CONTROL, radius: 21, width: 42, height: 42 },
		])
			expect("G11", { controls: [control] }, ["#play"]);
		expect(
			"G11",
			{ controls: [CONTROL, { ...CONTROL, width: 40, radius: 20 }] },
			[],
		);
		expect("G11", { controls: [{ ...CONTROL, radius: 20 }] }, [], {
			...CONTEXT,
			product: "cloudsoup",
		});
	});

	it("G12 requires distinct source destinations within one section and never reaches up to the head of the card", () => {
		const first = { ...LINK, selector: "#first", name: "Details" };
		expect("G12", { sources: [first, LINK] }, ["#source"]);
		// the card's head is a section of its own: its link and a section's end link to one page are two sections' links
		expect("G12", { sources: [{ ...first, scope: ["#card"] }, LINK] }, []);
		expect("G12", { sources: [LINK, { ...first, scope: ["#card"] }] }, []);
		expect(
			"G12",
			{ sources: [first, { ...LINK, scope: ["#card", "#sibling"] }] },
			[],
		);
		expect(
			"G12",
			{ sources: [first, { ...LINK, href: "https://example.test/docs#two" }] },
			[],
		);
		// a section's link and the foot list's row of the same page are one page offered twice by design
		const row = {
			...LINK,
			selector: "#row",
			listed: true,
			height: 60,
			scope: ["#card", "#foot"],
		};
		expect("G12", { sources: [LINK, row] }, []);
		expect("G12", { sources: [row, { ...row, selector: "#again" }] }, [
			"#again",
		]);
		expect(
			"G12",
			{
				sources: [
					row,
					{ ...row, selector: "#other", href: "https://example.test/docs#two" },
				],
			},
			[],
		);
		// one name for two destinations inside one section
		expect(
			"G12",
			{
				sources: [
					LINK,
					{
						...LINK,
						selector: "#same-name",
						href: "https://example.test/docs#two",
					},
				],
			},
			["#same-name"],
		);
		expect(
			"G12",
			{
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
			[],
		);
	});

	it("G13 requires a non-fullscreen sheet to have a solid flat offset shadow in its palette colour", () => {
		for (const shadow of [
			"none",
			INK + " 0px 0px 0px 2px",
			INK + " 3px 4px 1px 0px",
			PAPER + " 3px 4px 0px 0px",
			"inset " + SHADOW,
			"rgba(20, 30, 40, 0.5) 3px 4px 0px 0px",
			SHADOW + ", " + SHADOW,
		]) {
			expect("G13", { sheets: [{ ...SHEET, shadow }] }, ["#sheet"]);
		}
		expect("G13", { sheets: [SHEET] }, []);
		const box = { top: 0, left: 0, right: VIEW.width, bottom: VIEW.height };
		expect("G13", { sheets: [{ ...SHEET, box, shadow: "none" }] }, []);
	});

	it("G14 places distinct main actions and quiet actions at the ends of the last row inside the padding box", () => {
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
			expect("G14", { sheets: [sheet] }, ["#sheet"]);
		expect("G14", { sheets: [SHEET] }, []);
		expect(
			"G14",
			{ sheets: [{ ...SHEET, optionBackgrounds: [], actionRows: 2 }] },
			[],
		);
	});

	it("FR.25 refuses a Close or committing action in a reading sheet header", () => {
		const close = { ...QUIET, selector: "#close", isClose: true };
		const commit = { ...MAIN, selector: "#commit", isClose: false };
		const reading = {
			...SHEET,
			kind: "reading",
			actions: [],
			optionBackgrounds: [],
		};
		expect("G14", { sheets: [{ ...reading, headerActions: [close] }] }, [
			"#sheet",
		]);
		expect(
			"G14",
			{ sheets: [{ ...reading, headerActions: [close, commit] }] },
			["#sheet"],
		);
		expect(
			"G14",
			{
				sheets: [{ ...reading, kind: "confirmation", headerActions: [close] }],
			},
			["#sheet"],
		);
	});

	it("G15 limits empty space above an action row to the family footer gap", () => {
		expect("G15", { sheets: [{ ...SHEET, spaceBeforeActions: 17 }] }, [
			"#sheet",
		]);
		expect("G15", { sheets: [SHEET, { ...SHEET, spaceBeforeActions: 0 }] }, []);
	});

	it("G16 keeps source links shorter than a button and distinct from all rendered choice backgrounds", () => {
		expect("G16", { sources: [{ ...LINK, height: 40 }] }, ["#source"]);
		expect("G16", { sources: [LINK], choiceBackgrounds: [INK, PAPER] }, [
			"#source",
		]);
		expect("G16", { sources: [LINK], choiceBackgrounds: [INK] }, []);
		expect("G16", { sources: [{ ...LINK, height: 60 }] }, ["#source"]);
		expect("G16", { sources: [{ ...LINK, lines: 2, height: 60 }] }, []);
	});

	it("G16 lets a source row use the 24 px link target and wrap", () => {
		const row = { ...LINK, listed: true };
		expect("G16", { sources: [{ ...row, height: 60 }] }, []);
		expect("G16", { sources: [{ ...row, height: 24 }] }, []);
		expect("G16", { sources: [{ ...row, height: 23 }] }, ["#source"]);
		expect(
			"G16",
			{ sources: [{ ...row, height: 60 }], choiceBackgrounds: [PAPER] },
			["#source"],
		);
	});

	it("G17 keeps every heading source mark on the final word’s line", () => {
		expect(
			"G17",
			{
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
			["#source"],
		);
		expect(
			"G17",
			{
				sources: [{ ...LINK, markLines: [{ top: 32, bottom: 52 }] }],
			},
			["#source"],
		);
		expect("G17", { sources: [LINK] }, []);
	});
});
