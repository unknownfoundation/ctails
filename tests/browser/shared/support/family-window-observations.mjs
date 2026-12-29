import assert from "node:assert/strict";
import { test, usingBrowser } from "./register-case.mjs";
import { pixelsAt } from "../../../../scripts/shared/testing/pixels.mjs";
import { VIEWS } from "./look/built-pages.mjs";

const FOREST_QUESTION = [
	"cloudforest",
	"index.html?screen=table&game=last-card&state=picked",
	".question-window",
];

const SOUP_SHADOW = [42, 132, 222];

const BALLOON_SHADOW = [31, 53, 102];

const FOREST_SHADOW = [138, 90, 51];

const SUNSET_SHADOW = [242, 122, 93];

const WOOD_SHADOW = [63, 35, 18];

const DESKTOP_WOOD_SHADOW = [52, 28, 16];

const ABOUT_WINDOWS = [
	[["cloudsoup", "storage/index.html?dialog=about", "#about"], SOUP_SHADOW],
	[
		["cloudballoon", "index.html?screen=home&dialog=about", "#dialog-about"],
		BALLOON_SHADOW,
	],
	[["cloudforest", "index.html?dialog=about", "#about"], FOREST_SHADOW],
	[["cloudsunset", "index.html?dialog=about", "#about"], SUNSET_SHADOW],
];

const SHADOW_WINDOWS = [...ABOUT_WINDOWS, [FOREST_QUESTION, WOOD_SHADOW]];

const WINDOWS = [
	[
		"cloudforest",
		"index.html?screen=end&game=last-card",
		"#end",
		["New game", "Play again"],
	],
	[
		"cloudballoon",
		"index.html?screen=question&dialog=leave",
		"#dialog-leave",
		["Keep answering", "Leave quiz"],
	],
	[
		"cloudballoon",
		"index.html?screen=question&pause=tab-hidden",
		"#dialog-away",
		["Resume quiz"],
	],
];

const SETUPS = [
	["cloudballoon", "index.html?screen=setup", "#dialog-set"],
	["cloudballoon", "index.html?screen=setup&loading=failed", "#dialog-set"],
	[
		"cloudforest",
		"index.html?screen=setup&step=players&game=last-card",
		".set",
	],
	["cloudforest", "index.html?screen=setup&step=game&game=last-card", ".set"],
];

export const TOLERANCE = 1;

const WINDOW_ACTIONS_WIDTH = 328;

const ACTION_GAP = 12;

const FOREST_SHADOW_OFFSET = 12;
const SOUP_BALLOON_SUNSET_SHADOW_OFFSET = 8;

const MIN_SHADOW_CONTRAST = 1.15;

const MIN_SHADOW_SAMPLES = 3;

const SAMPLE_SHARES = [0.25, 0.5, 0.75];

const MAX_CHANNEL = 255;

const CHANNEL_BREAK = 0.04045;

const LINEAR_CHANNEL = 12.92;

const EXPONENT = 2.4;

const CONTRAST_OFFSET = 0.05;

const CHANNEL_OFFSET = 0.055;

const CHANNEL_SCALE = 1.055;

const CHANNEL_WEIGHTS = [0.2126, 0.7152, 0.0722];

const actionBoxes = (selector) => {
	const parent = [...document.querySelectorAll(selector)].find((element) =>
		element.checkVisibility(),
	);
	const row = parent?.querySelector(".dialog-sheet-actions");
	if (!row) return null;
	const rect = (element) => {
		const { left, right, top, bottom, width } = element.getBoundingClientRect();
		return { left, right, middle: (top + bottom) / 2, width };
	};
	const content = row.parentElement;
	const style = getComputedStyle(content);
	const sheetStyle = getComputedStyle(parent);
	return {
		window: rect(content),
		row: rect(row),
		inset: parseFloat(style.paddingInlineStart),
		isFooter: Boolean(row.closest("footer")),
		modal: parent.matches(":modal"),
		innerRight:
			parent.getBoundingClientRect().right -
			parseFloat(sheetStyle.borderRightWidth) -
			parseFloat(sheetStyle.paddingRight),
		slots: [...parent.children]
			.filter((child) => child.checkVisibility())
			.map((child) => child.localName),
		header: [...parent.querySelectorAll("header button")].filter((button) =>
			button.checkVisibility(),
		).length,
		actions: [...row.children]
			.filter((action) => action.checkVisibility())
			.map((action) => {
				const face = action.firstElementChild ?? action;
				const words = document.createRange();
				words.selectNodeContents(face);
				const lines = new Set(
					[...words.getClientRects()]
						.filter((box) => box.width && box.height)
						.map((box) => box.top),
				);
				const computedStyle = getComputedStyle(face);
				const after = getComputedStyle(face, "::after");
				const balancingSpace =
					after.content === "none"
						? 0
						: parseFloat(after.flexBasis) + parseFloat(computedStyle.columnGap);
				const natural =
					words.getBoundingClientRect().width +
					parseFloat(computedStyle.paddingLeft) +
					parseFloat(computedStyle.paddingRight) +
					balancingSpace;
				return {
					...rect(action),
					label: action.textContent.trim(),
					lines: lines.size,
					natural,
				};
			}),
	};
};

const assertRow = (boxes, setup = false) => {
	assert.ok(boxes, "the window has a family action row");
	const { row, actions, window, inset } = boxes;
	assert.ok(actions.length > 0, "the action row is populated");
	const [first] = actions;
	const last = actions.at(-1);
	assert.ok(
		actions.every(
			(action) => Math.abs(action.middle - first.middle) <= TOLERANCE,
		),
		JSON.stringify(actions),
	);
	assert.ok(
		Math.abs(last.right - row.right) <= TOLERANCE,
		JSON.stringify(boxes),
	);
	if (actions.length === 1) {
		assert.ok(
			Math.abs(last.right - boxes.innerRight) <= TOLERANCE,
			JSON.stringify(boxes),
		);
		return;
	}
	assert.ok(
		Math.abs(first.left - row.left) <= TOLERANCE,
		JSON.stringify(boxes),
	);
	assert.ok(
		Math.abs(row.left + row.right - window.left - window.right) <=
			2 * TOLERANCE,
		JSON.stringify(boxes),
	);
	if (setup || boxes.modal)
		assert.ok(
			Math.abs(row.width - (window.width - 2 * inset)) <= TOLERANCE,
			JSON.stringify(boxes),
		);
	else if (actions.length === 2)
		assert.ok(
			row.width <= WINDOW_ACTIONS_WIDTH + TOLERANCE,
			JSON.stringify(boxes),
		);
};

const contrast = (first, second) => {
	const luminance = (color) =>
		color
			.map((value) => value / MAX_CHANNEL)
			.map((value) =>
				value <= CHANNEL_BREAK
					? value / LINEAR_CHANNEL
					: ((value + CHANNEL_OFFSET) / CHANNEL_SCALE) ** EXPONENT,
			)
			.reduce(
				(total, value, index) => total + value * CHANNEL_WEIGHTS[index],
				0,
			);
	const a = luminance(first),
		b = luminance(second);
	return (
		(Math.max(a, b) + CONTRAST_OFFSET) / (Math.min(a, b) + CONTRAST_OFFSET)
	);
};

const registerFittedActions = (view, current, open) => {
	test(`put fitted modal actions at the content edges and wrap them only when needed at ${view.width}`, async () => {
		const { tab } = current();
		for (const [site, address, selector, labels] of WINDOWS) {
			await open(site, address, view);
			const boxes = await tab.js(
				`(${actionBoxes})(${JSON.stringify(selector)})`,
			);
			assert.ok(boxes, address);
			const { actions, row } = boxes;
			assert.deepEqual(
				actions.map((action) => action.label),
				labels,
				address,
			);
			assertRow(boxes);
			const gap = ACTION_GAP;
			for (const action of actions) {
				assert.ok(
					Math.abs(action.width - action.natural) <= TOLERANCE,
					action.label,
				);
				assert.equal(action.lines, 1, action.label);
			}
			const gaps = actions
				.slice(1)
				.map((action, index) => action.left - actions[index].right);
			assert.ok(
				gaps.every(
					(space) =>
						space >= gap - TOLERANCE && Math.abs(space - gaps[0]) <= TOLERANCE,
				),
				address,
			);
			if (!boxes.modal && actions.length > 1) {
				assert.ok(
					Math.abs(
						row.width -
							actions.reduce((width, action) => width + action.width, 0) -
							(actions.length - 1) * gap,
					) <= TOLERANCE,
					address,
				);
			}
		}
	});
	test(`places both setups’ actions at their content edges at ${view.width}`, async () => {
		const { tab } = current();
		for (const [site, address, selector] of SETUPS) {
			await open(site, address, view);
			const boxes = await tab.js(
				`(${actionBoxes})(${JSON.stringify(selector)})`,
			);
			assertRow(boxes, true);
			assert.equal(boxes.actions.length, 2, address);
			for (const action of boxes.actions)
				assert.ok(
					Math.abs(action.width - action.natural) <= TOLERANCE,
					action.label,
				);
		}
	});
	test(`Balloon’s setup choices stretch across their field at ${view.width}`, async () => {
		const { page } = current();
		await open("cloudballoon", "index.html?screen=setup", view);
		const choices = await page.read(() =>
			[...document.querySelectorAll("#dialog-set .length-choices")]
				.filter((row) => row.checkVisibility())
				.map((row) => {
					const field = row.closest("fieldset").getBoundingClientRect();
					const first = row.firstElementChild.getBoundingClientRect();
					const last = row.lastElementChild.getBoundingClientRect();
					return {
						count: row.childElementCount,
						firstInset: first.left - field.left,
						lastInset: field.right - last.right,
					};
				}),
		);
		assert.ok(choices.length > 0, "setup has visible choice rows");
		for (const { count, firstInset, lastInset } of choices) {
			assert.ok(count > 1, "each row offers a choice");
			assert.ok(
				Math.abs(firstInset) <= TOLERANCE,
				"choices reach the start of the field",
			);
			assert.ok(
				Math.abs(lastInset) <= TOLERANCE,
				"choices reach the end of the field",
			);
		}
	});
	test(`Forest opens setup directly and gives the rules their own page at ${view.width}`, async () => {
		const { tab, page } = current();
		await open("cloudforest", "index.html", view);
		assert.ok(
			await tab.press(
				"document.querySelector('.game-open[data-game=last-card]')",
			),
		);
		await page.until(
			() => document.querySelector("#set:modal")?.dataset.page === "1",
			"The first setup step did not open",
		);
		assert.equal(
			await page.read(() => Boolean(document.querySelector("#rules:modal"))),
			false,
		);
		await open("cloudforest", "rules-last-card.html", view);
		const reading = await page.read(() => ({
			heading: document.querySelector("main h1").textContent.trim(),
			rules: document.querySelector("main .rules-page").checkVisibility(),
			cards:
				document.querySelector("main .sheet-cards")?.checkVisibility() ??
				Boolean(document.querySelector("main .card")),
			modal: Boolean(document.querySelector("dialog:modal")),
			deckLink: Boolean(document.querySelector('main a[href="deck.html"]')),
		}));
		assert.deepEqual(reading, {
			heading: "Last card",
			rules: true,
			cards: true,
			modal: false,
			deckLink: false,
		});
	});

	test(`Forest offers New game and Play again on one row at ${view.width}`, async () => {
		const { tab } = current();
		await open(...WINDOWS[0].slice(0, 2), view);
		const boxes = await tab.js(`(${actionBoxes})('#end')`);
		assert.equal(
			await tab.js('document.querySelector("#end-other").textContent.trim()'),
			"New game",
		);
		assertRow(boxes);
		assert.deepEqual(
			boxes.actions.map((action) => action.label),
			["New game", "Play again"],
		);
	});
};

const registerWindowFooters = (view, current, open) => {
	test(
		`lone actions meet the window's inner right edge at ${view.width}`,
		usingBrowser(async (caseContext) => {
			const { page } = current();
			const measurements = [];
			for (const [site, address, selector] of [
				...ABOUT_WINDOWS.map(([window]) => window),
				FOREST_QUESTION,
			]) {
				await open(site, address, view);
				const boxes = await page.read(actionBoxes, selector);
				assert.ok(boxes, `${site} ${address}`);
				assert.ok(boxes.isFooter, `${site} ${address}`);
				assert.equal(boxes.header, 0, site);
				if (selector === "#about" || selector === "#dialog-about") {
					assert.deepEqual(boxes.slots, ["h2", "div", "footer"], site);
				}
				measurements.push({
					site,
					address,
					actions: boxes.actions.map((action) => action.label),
					expected: selector === FOREST_QUESTION[2] ? "Choose" : "Close",
					right: boxes.actions.at(-1)?.right,
					innerRight: boxes.innerRight,
					width: boxes.actions.at(-1)?.width,
					natural: boxes.actions.at(-1)?.natural,
				});
			}
			caseContext.diagnostic(JSON.stringify(measurements));
			assert.deepEqual(
				measurements.filter(
					({ actions, expected, right, innerRight, width, natural }) =>
						actions.length !== 1 ||
						actions[0] !== expected ||
						Math.abs(right - innerRight) > TOLERANCE ||
						Math.abs(width - natural) > TOLERANCE,
				),
				[],
				"lone action must meet the window's inner right edge within 1 px",
			);
		}),
	);

	test(
		`each solid window shadow uses its approved colour and stands apart from the ground at ${view.width}`,
		usingBrowser(async (caseContext) => {
			const { tab } = current();
			const measurements = [];
			for (const [[site, address, selector], shade] of SHADOW_WINDOWS) {
				const approved =
					selector === FOREST_QUESTION[2] && view.width === VIEWS[1].width
						? DESKTOP_WOOD_SHADOW
						: shade;
				const offset =
					site === "cloudforest"
						? FOREST_SHADOW_OFFSET
						: SOUP_BALLOON_SUNSET_SHADOW_OFFSET;
				const sampleOffset = Math.floor(offset / 2);
				await open(site, address, view);
				await tab.settle();
				const { shadow, points, fillsPhone } = await tab.js(`(() => {
          const sheet = document.querySelector(${JSON.stringify(selector)});
          const { left, right, top, bottom } = sheet.getBoundingClientRect();
          const points = ${JSON.stringify(SAMPLE_SHARES)}.flatMap(share => [
            [Math.ceil(right + ${sampleOffset}), Math.round(top + (bottom - top) * share)],
            [Math.round(left + (right - left) * share), Math.ceil(bottom + ${sampleOffset})],
          ]).filter(([x, y]) => x >= 0 && x < innerWidth && y >= 0 && y < innerHeight);
          return { shadow: getComputedStyle(sheet).boxShadow, points, fillsPhone: right === innerWidth && bottom === innerHeight };
        })()`);
				const approvedShadow = `rgb(${approved.join(", ")}) ${offset}px ${offset}px 0px 0px`;
				assert.equal(shadow, approvedShadow, site);
				if (view === VIEWS[0]) {
					assert.equal(fillsPhone, true, site);
					assert.deepEqual(points, [], site);
					continue;
				}
				assert.ok(points.length >= MIN_SHADOW_SAMPLES, site);
				const withShadow = pixelsAt(await tab.captureFrame(), points);
				await tab.js(
					`document.querySelector(${JSON.stringify(selector)}).style.boxShadow = 'none'`,
				);
				await tab.js(
					"new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))",
				);
				const ground = pixelsAt(await tab.captureFrame(), points);
				const ratios = withShadow.map((color, index) =>
					contrast(color, ground[index]),
				);
				measurements.push({
					site,
					address,
					shadow,
					approvedShadow,
					samples: withShadow.length,
					ground,
					minContrast: Math.min(...ratios),
					approvedPixels: withShadow.every((color) =>
						color.every((channel, index) => channel === approved[index]),
					),
				});
			}
			caseContext.diagnostic(JSON.stringify(measurements));
			assert.deepEqual(
				measurements.filter(
					({ shadow, approvedShadow, minContrast, approvedPixels }) =>
						shadow !== approvedShadow ||
						!approvedPixels ||
						minContrast <= MIN_SHADOW_CONTRAST,
				),
				[],
				"window shadow must use the approved colour and 12 px solid offset and exceed 1.15:1 over the ground",
			);
		}),
	);
};

export const registerFamilyWindowCases = (view, current, open) => {
	registerFittedActions(view, current, open);
	registerWindowFooters(view, current, open);
};
