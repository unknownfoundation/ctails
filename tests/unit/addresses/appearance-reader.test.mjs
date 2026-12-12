// The real appearance reader assigns actions using both their boxes and their keyboard roles.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { runInNewContext } from "node:vm";
import { findAppearanceFindings } from "../../addresses/visibility/appearance.mjs";

const readerSource = readFileSync(
	new URL("../../addresses/visibility/read-appearance.mjs", import.meta.url),
	"utf8",
);

function readActions({
	recovery,
	reversed = false,
	onlyMain = false,
	ruled = false,
}) {
	const box = (left, right, top, bottom) => ({
		left,
		right,
		top,
		bottom,
		width: right - left,
		height: bottom - top,
	});
	const rowBox = box(0, 328, 80, 128);
	const backBox = box(0, 108, 80, 128);
	const mainBox = box(168, 328, 80, 128);
	const action = (id, quiet, main, bounds) => ({
		id,
		box: bounds,
		children: [],
		matches: (selector) => selector === ".btn-quiet" && quiet,
		hasAttribute: (name) => name === "data-page-main" && main,
		closest: (selector) => (selector === "[inert]" ? null : sheet),
	});
	const back = action("#back", true, false, reversed ? mainBox : backBox);
	const proceed = action(
		recovery ? "#retry" : "#start",
		recovery,
		recovery,
		reversed ? backBox : mainBox,
	);
	const buttons = onlyMain ? [proceed] : [back, proceed];
	const option = {
		...action("#time", false, false, box(0, 60, 20, 48)),
		closest: (selector) =>
			selector.startsWith("dialog.dialog-sheet") ? sheet : null,
	};
	const optionBackground = "rgb(255, 255, 255)";
	const foot = { box: box(0, 328, 61, 128) };
	const content = {
		box: box(0, 328, 15, 45),
		closest: (selector) => (selector === "[inert]" ? null : sheet),
	};
	const row = {
		box: rowBox,
		parentElement: { closest: () => null },
		contains: (element) => buttons.includes(element),
		closest: (selector) =>
			selector.startsWith("dialog.dialog-sheet")
				? sheet
				: selector === ".dialog-sheet-foot" && ruled
					? foot
					: null,
	};
	const sheet = {
		id: "#setup",
		box: box(0, 328, 0, 128),
		matches: () => false,
		closest: () => null,
		querySelector: () => null,
		querySelectorAll(selector) {
			if (selector.startsWith(".dialog-sheet-actions")) return [row];
			if (selector.startsWith(":scope > header")) return [];
			if (selector.startsWith(".choice-face")) return [option];
			if (selector.startsWith("img, svg"))
				return ruled ? [content, ...buttons] : buttons;
			return buttons;
		},
	};
	const document = {
		documentElement: {},
		createElement: () => ({ style: {} }),
		createTreeWalker: () => ({ nextNode: () => null }),
		querySelectorAll: (selector) =>
			selector.startsWith("dialog.dialog-sheet") ? [sheet] : [],
	};
	const layout = {
		selector: (element) => element.id,
		rectangle: (element) => element.box,
		clientBox: (element) => element.box,
		hasArea: (bounds) => bounds.width > 0 && bounds.height > 0,
		isPainted: () => true,
		clipAncestors: () => [],
		isDecorative: () => false,
		style: (element) => ({
			fontSize: "16px",
			direction: "ltr",
			paddingInlineStart: "0px",
			paddingInlineEnd: "0px",
			backgroundColor:
				element === option ? optionBackground : "rgb(214, 231, 247)",
			boxShadow: "none",
			getPropertyValue: () => "0px",
		}),
	};
	const createReader = runInNewContext(
		readerSource.replace("export function", "function") +
			"\ncreateAppearanceReader",
		{
			document,
			NodeFilter: { SHOW_TEXT: 4 },
			getComputedStyle: () => ({ content: "none" }),
		},
	);
	return createReader(layout, { all: () => [] }, "").read();
}

describe("The appearance reader assigns the Setup actions to the row edges", () => {
	it("BM.03 D18 measures Back on the left when the right-hand Quiet Retry owns Space", () => {
		const appearance = readActions({ recovery: true });
		const [sheet] = appearance.sheets;
		assert.deepEqual(
			Array.from(sheet.actions, ({ selector, quiet, main }) => [
				selector,
				quiet,
				main,
			]),
			[
				["#back", true, false],
				["#retry", true, true],
			],
		);
		assert.equal(sheet.quietAtStart, true);
		assert.equal(sheet.mainAtEnd, true);
	});

	it("BM.03 D14 also measures the ordinary Quiet Back and Main Start at opposite ends", () => {
		const [sheet] = readActions({ recovery: false }).sheets;
		assert.equal(sheet.quietAtStart, true);
		assert.equal(sheet.mainAtEnd, true);
	});

	it("BN.01 measures the gap to the modal rule above the button row", () => {
		const [sheet] = readActions({ recovery: false, ruled: true }).sheets;
		assert.equal(sheet.spaceBeforeActions, 16);
		assert.equal(sheet.quietAtStart, true);
		assert.equal(sheet.mainAtEnd, true);
	});

	it("BM.03 D18 assigns a lone Quiet recovery action only to the main edge", () => {
		const [sheet] = readActions({ recovery: true, onlyMain: true }).sheets;
		assert.equal(sheet.quietAtStart, true);
		assert.equal(sheet.mainAtEnd, true);
	});

	it("BM.03 D18 reports a misplaced action pair when Retry sits to the left of Back", () => {
		const appearance = readActions({ recovery: true, reversed: true });
		assert.deepEqual(
			Array.from(
				findAppearanceFindings(
					{ appearance, viewport: { width: 360, height: 740 } },
					{ product: "cloudballoon" },
				).filter((finding) => finding.rule === "G14"),
				({ rule, selector }) => [rule, selector],
			),
			[["G14", "#setup"]],
		);
	});
});
