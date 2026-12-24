// The real appearance reader assigns actions using both their boxes and their keyboard roles.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runInNewContext } from "node:vm";
import { findAppearanceFindings } from "./appearance.mjs";
import { createAppearanceReader } from "./read-appearance.mjs";

const readActions = ({
	recovery,
	reversed = false,
	onlyMain = false,
	ruled = false,
}) => {
	const box = ({ left, right, top, bottom }) => ({
		left,
		right,
		top,
		bottom,
		width: right - left,
		height: bottom - top,
	});
	const rowBox = box({ left: 0, right: 328, top: 80, bottom: 128 });
	const backBox = box({ left: 0, right: 108, top: 80, bottom: 128 });
	const mainBox = box({ left: 168, right: 328, top: 80, bottom: 128 });
	const action = ({ id, quiet, main, bounds }) => ({
		id,
		box: bounds,
		children: [],
		matches: (selector) => selector === ".quiet-button" && quiet,
		hasAttribute: (name) => name === "data-page-main" && main,
		closest: (selector) => (selector === "[inert]" ? null : sheet),
	});
	const back = action({
		id: "#back",
		quiet: true,
		main: false,
		bounds: reversed ? mainBox : backBox,
	});
	const proceed = action({
		id: recovery ? "#retry" : "#start",
		quiet: recovery,
		main: recovery,
		bounds: reversed ? backBox : mainBox,
	});
	const buttons = onlyMain ? [proceed] : [back, proceed];
	const option = {
		...action({
			id: "#time",
			quiet: false,
			main: false,
			bounds: box({ left: 0, right: 60, top: 20, bottom: 48 }),
		}),
		closest: (selector) =>
			selector.startsWith("dialog.dialog-sheet") ? sheet : null,
	};
	const optionBackground = "rgb(255, 255, 255)";
	const foot = { box: box({ left: 0, right: 328, top: 61, bottom: 128 }) };
	const content = {
		box: box({ left: 0, right: 328, top: 15, bottom: 45 }),
		closest: (selector) => (selector === "[inert]" ? null : sheet),
	};
	const row = {
		box: rowBox,
		parentElement: { closest: () => null },
		contains: (element) => buttons.includes(element),
		closest: (selector) => {
			if (selector.startsWith("dialog.dialog-sheet")) {
				return sheet;
			}
			if (selector === ".dialog-sheet-foot" && ruled) {
				return foot;
			}
			return null;
		},
	};
	const sheet = {
		id: "#setup",
		box: box({ left: 0, right: 328, top: 0, bottom: 128 }),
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
	const createReader = runInNewContext(`(${createAppearanceReader})`, {
		document,
		NodeFilter: { SHOW_TEXT: 4 },
		getComputedStyle: () => ({ content: "none" }),
	});
	return createReader(layout, { all: () => [] }, "").read();
};

describe("The appearance reader assigns the Setup actions to the row edges", () => {
	it("measures Back on the left when the right-hand Quiet Retry owns Space", () => {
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

	it("also measures the ordinary Quiet Back and Main Start at opposite ends", () => {
		const [sheet] = readActions({ recovery: false }).sheets;
		assert.equal(sheet.quietAtStart, true);
		assert.equal(sheet.mainAtEnd, true);
	});

	it("measures the gap to the modal rule above the button row", () => {
		const [sheet] = readActions({ recovery: false, ruled: true }).sheets;
		assert.equal(sheet.spaceBeforeActions, 16);
		assert.equal(sheet.quietAtStart, true);
		assert.equal(sheet.mainAtEnd, true);
	});

	it("assigns a lone Quiet recovery action only to the main edge", () => {
		const [sheet] = readActions({ recovery: true, onlyMain: true }).sheets;
		assert.equal(sheet.quietAtStart, true);
		assert.equal(sheet.mainAtEnd, true);
	});

	it("reports a misplaced action pair when Retry sits to the left of Back", () => {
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
