// Measure window, reference and keyboard rules on the built public sites.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { browser } from "../lib/browser.mjs";
import { addressPage } from "../addresses/page.mjs";
import { reachedState } from "../addresses/registered.mjs";
import { pixelsAt } from "../lib/pixels.mjs";
import { PORT, VIEWS, builtAddress } from "./built-address.mjs";

const SCHEDULE_COUNT = 4;
const FOREST_QUESTION = [
	"cloudforest",
	"index.html?state=picked",
	".question-window",
];
const SOUP_SHADOW = [42, 132, 222];
const BALLOON_SHADOW = [31, 53, 102];
const FOREST_SHADOW = [138, 90, 51];
const SUNSET_SHADOW = [242, 122, 93];
const WOOD_SHADOW = [63, 35, 18];
const DESKTOP_WOOD_SHADOW = [13, 7, 4];
const ABOUT_WINDOWS = [
	[["cloudsoup", "storage/index.html?dialog=about", "#about"], SOUP_SHADOW],
	[
		["cloudballoon", "index.html?state=home&dialog=about", "#d-about"],
		BALLOON_SHADOW,
	],
	[["cloudforest", "index.html?dialog=about", "#about"], FOREST_SHADOW],
	[["cloudsunset", "index.html?dialog=about", "#about"], SUNSET_SHADOW],
];
const SHADOW_WINDOWS = [...ABOUT_WINDOWS, [FOREST_QUESTION, WOOD_SHADOW]];
const WINDOWS = [
	["cloudforest", "index.html?screen=end", "#end", ["New game", "Play again"]],
	[
		"cloudballoon",
		"index.html?state=question&dialog=leave",
		"#d-leave",
		["Keep answering", "Leave quiz"],
	],
	[
		"cloudballoon",
		"index.html?state=question&dialog=away",
		"#d-away",
		["Resume quiz"],
	],
];
const SETUPS = [
	["cloudballoon", "index.html?state=setup", "#d-set"],
	["cloudballoon", "index.html?state=setup&load=failed", "#d-set"],
	["cloudforest", "index.html?step=2", ".set"],
	["cloudforest", "index.html?step=3", ".set"],
];
const TOLERANCE = 1;
const WINDOW_ACTIONS_WIDTH = 328;
const ACTION_GAP = 12;
const MIN_SHADOW_CONTRAST = 1.15;
const MIN_SHADOW_SAMPLES = 3;
const SAMPLE_SHARES = [0.25, 0.5, 0.75];
const SAMPLE_OFFSET = 5;
const LINK_LEADING = 1.9;
const LEADING_TOLERANCE = 0.01;
const MAX_CHANNEL = 255;
const CHANNEL_BREAK = 0.04045;
const LINEAR_CHANNEL = 12.92;
const EXPONENT = 2.4;
const CONTRAST_OFFSET = 0.05;
const CHANNEL_OFFSET = 0.055;
const CHANNEL_SCALE = 1.055;
const CHANNEL_WEIGHTS = [0.2126, 0.7152, 0.0722];
let tab, page;
before(async () => {
	tab = await browser(PORT, { steady: true });
	page = addressPage(tab);
});
after(async () => {
	await tab?.close();
});

async function open(site, address, view) {
	const base = process.env.RULES_PREVIEW;
	const url = base
		? new URL(site + "/" + address, base).href
		: builtAddress(site, address);
	await page.setViewport({ ...view, mobile: view.width === VIEWS[0].width });
	await page.open(url);
	await tab.js("document.fonts.ready.then(() => true)");
	assert.equal(await tab.js("location.href"), url);
	await page.until(
		reachedState,
		"The page did not reach " + address,
		site,
		site + "/" + address,
		view.width === VIEWS[0].width,
	);
}

function actionBoxes(selector) {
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
				const style = getComputedStyle(face);
				const after = getComputedStyle(face, "::after");
				const balancingSpace =
					after.content === "none"
						? 0
						: parseFloat(after.flexBasis) + parseFloat(style.columnGap);
				const natural =
					words.getBoundingClientRect().width +
					parseFloat(style.paddingLeft) +
					parseFloat(style.paddingRight) +
					balancingSpace;
				return {
					...rect(action),
					label: action.textContent.trim(),
					lines: lines.size,
					natural,
				};
			}),
	};
}

function assertRow(boxes, setup = false) {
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
}

function contrast(first, second) {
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
}

function labelOffsets(selector, labelSelector) {
	const controls = [...document.querySelectorAll(selector)].filter((control) =>
		control.checkVisibility({
			visibilityProperty: true,
			opacityProperty: true,
		}),
	);
	return controls.flatMap((control) => {
		const target = control.querySelector(labelSelector) ?? control;
		const range = document.createRange();
		const box = control.getBoundingClientRect();
		const axis = (box.left + box.right) / 2;
		const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
		const lines = new Map();
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			if (
				!node.textContent.trim() ||
				node.parentElement.matches("svg *, .vh, [aria-hidden=true]")
			)
				continue;
			range.selectNodeContents(node);
			for (const part of range.getClientRects()) {
				if (!part.width || !part.height) continue;
				const previous = lines.get(part.top) ?? part;
				lines.set(part.top, {
					left: Math.min(part.left, previous.left),
					right: Math.max(part.right, previous.right),
				});
			}
		}
		// OX.02 centres the words and the outward mark as one group.
		if (control.matches(".source-link, .web-search-mark")) {
			const mark = control.querySelector("svg").getBoundingClientRect();
			const bounds = [...lines.values(), mark];
			const left = Math.min(...bounds.map((line) => line.left));
			const right = Math.max(...bounds.map((line) => line.right));
			return [
				{
					label: target.textContent.trim(),
					offset: Math.abs((left + right) / 2 - axis),
				},
			];
		}
		return [...lines.values()].map(({ left, right }) => ({
			label: target.textContent.trim(),
			offset: Math.abs((left + right) / 2 - axis),
		}));
	});
}

function iconAppearance(selector) {
	return [...document.querySelectorAll(selector)]
		.filter((icon) => icon.checkVisibility())
		.map((icon) => {
			const frame = icon.parentElement;
			const bounds = icon.getBoundingClientRect();
			const backing = frame.getBoundingClientRect();
			const iconStyle = getComputedStyle(icon);
			const frameStyle = getComputedStyle(frame);
			const inView =
				bounds.bottom > 0 &&
				bounds.top < innerHeight &&
				bounds.right > 0 &&
				bounds.left < innerWidth;
			const hasPixels = icon.complete && icon.naturalWidth > 0;
			return {
				path: icon.getAttribute("src"),
				hasPixels: hasPixels || (!inView && icon.loading === "lazy"),
				effect: iconStyle.filter,
				opacity: iconStyle.opacity,
				clip: iconStyle.clipPath,
				frameEffect: frameStyle.filter,
				radius: parseFloat(frameStyle.borderRadius),
				contained:
					bounds.left >= backing.left &&
					bounds.right <= backing.right &&
					bounds.top >= backing.top &&
					bounds.bottom <= backing.bottom,
			};
		});
}

describe("Family rules on built pages", () => {
	for (const view of VIEWS) {
		it(`FR.01 and FR.02 put fitted modal actions at the content edges and wrap them only when needed at ${view.width}`, async () => {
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
							space >= gap - TOLERANCE &&
							Math.abs(space - gaps[0]) <= TOLERANCE,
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

		it(`FR.03 places both setups’ actions at their content edges at ${view.width}`, async () => {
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

		it(`FR.03 Balloon’s setup choices stretch across their field at ${view.width}`, async () => {
			await open("cloudballoon", "index.html?state=setup", view);
			const choices = await page.read(() =>
				[...document.querySelectorAll("#d-set .len-choices")]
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

		it(`FR.03a Forest opens setup directly and gives the rules their own page at ${view.width}`, async () => {
			await open("cloudforest", "index.html", view);
			assert.ok(
				await tab.press(
					"document.querySelector('.g-open[data-game=last-card]')",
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

		it(`FR.04 Forest offers New game and Play again on one row at ${view.width}`, async () => {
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

		it(`FR.01 and FR.25 lone actions meet the window's inner right edge at ${view.width}`, async (test) => {
			const measurements = [];
			for (const [site, address, selector] of [
				...ABOUT_WINDOWS.map(([window]) => window),
				FOREST_QUESTION,
			]) {
				await open(site, address, view);
				const boxes = await page.read(actionBoxes, selector);
				assert.ok(boxes, site + " " + address);
				assert.ok(boxes.isFooter, site + " " + address);
				assert.equal(boxes.header, 0, site);
				if (selector === "#about" || selector === "#d-about") {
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
			test.diagnostic(JSON.stringify(measurements));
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
		});

		it(`FR.05 each solid window shadow uses its approved colour and stands apart from the ground at ${view.width}`, async (test) => {
			const measurements = [];
			for (const [[site, address, selector], shade] of SHADOW_WINDOWS) {
				const approved =
					selector === FOREST_QUESTION[2] && view.width === VIEWS[1].width
						? DESKTOP_WOOD_SHADOW
						: shade;
				await open(site, address, view);
				await tab.settle();
				const { shadow, points, fillsPhone } = await tab.js(`(() => {
          const sheet = document.querySelector(${JSON.stringify(selector)});
          const { left, right, top, bottom } = sheet.getBoundingClientRect();
          const points = ${JSON.stringify(SAMPLE_SHARES)}.flatMap(share => [
            [Math.ceil(right + ${SAMPLE_OFFSET}), Math.round(top + (bottom - top) * share)],
            [Math.round(left + (right - left) * share), Math.ceil(bottom + ${SAMPLE_OFFSET})],
          ]).filter(([x, y]) => x >= 0 && x < innerWidth && y >= 0 && y < innerHeight);
          return { shadow: getComputedStyle(sheet).boxShadow, points, fillsPhone: right === innerWidth && bottom === innerHeight };
        })()`);
				const approvedShadow = `rgb(${approved.join(", ")}) 12px 12px 0px 0px`;
				assert.equal(shadow, approvedShadow, site);
				if (view === VIEWS[0]) {
					assert.equal(fillsPhone, true, site);
					assert.deepEqual(points, [], site);
					continue;
				}
				assert.ok(points.length >= MIN_SHADOW_SAMPLES, site);
				const withShadow = pixelsAt(await tab.frame(), points);
				await tab.js(
					`document.querySelector(${JSON.stringify(selector)}).style.boxShadow = 'none'`,
				);
				await tab.js(
					"new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))",
				);
				const ground = pixelsAt(await tab.frame(), points);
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
			test.diagnostic(JSON.stringify(measurements));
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
		});

		it(`FR.12 and FR.13 Soup uses white inked Search the web buttons at ${view.width}`, async () => {
			await open("cloudsoup", "databases/amazon-aurora/index.html", view);
			const look = await tab.js(`(() => {
        return { marks: document.querySelectorAll('.soup-svc .section-source').length, webSearch: [...document.querySelectorAll('[data-web-search]')].map(link => {
          const { color, backgroundColor } = getComputedStyle(link);
          return [color, backgroundColor];
        }) };
      })()`);
			assert.ok(look.webSearch.length);
			assert.ok(
				look.webSearch.every(
					([ink, face]) =>
						ink === "rgb(16, 19, 28)" && face === "rgb(255, 255, 255)",
				),
				JSON.stringify(look.webSearch),
			);
			assert.equal(look.marks, 0);
		});

		it(`FR.14 and FR.14b source links keep focus and selection room at ${view.width}`, async () => {
			for (const [site, address, selector] of [
				[
					"cloudsoup",
					"databases/amazon-aurora/index.html",
					".source-list-link",
				],
				["cloudsunset", "index.html?dialog=about", "#about .source-link"],
			]) {
				await open(site, address, view);
				const look = await tab.js(`(() => {
          const link = document.querySelector(${JSON.stringify(selector)});
          const text = link.querySelector('.source-address, :scope > span') ?? link;
          link.focus({ focusVisible: true });
          getSelection().selectAllChildren(text);
          const style = getComputedStyle(text);
          return { ratio: parseFloat(style.lineHeight) / parseFloat(style.fontSize), selected: String(getSelection()),
            outline: Math.max(parseFloat(style.outlineWidth), parseFloat(getComputedStyle(link).outlineWidth)),
            decoration: style.boxDecorationBreak };
        })()`);
				assert.ok(
					Math.abs(look.ratio - LINK_LEADING) < LEADING_TOLERANCE,
					site + " " + JSON.stringify(look),
				);
				assert.ok(
					look.selected.length && look.outline > 0,
					site + " " + JSON.stringify(look),
				);
				assert.equal(look.decoration, "clone", site);
			}
		});

		it(`FR.15 the card says Facts at ${view.width}`, async () => {
			await open(
				"cloudsoup",
				"analytics/amazon-kinesis-data-streams/index.html",
				view,
			);
			assert.equal(
				await tab.js('document.querySelector(".facts h3").textContent.trim()'),
				"Facts",
			);
		});

		it(`FR.17 Soup retains its four mark colours at ${view.width}`, async () => {
			await open(
				"cloudsoup",
				"compute/amazon-ec2-auto-scaling/index.html",
				view,
			);
			const colors =
				await tab.js(`Array.from(document.querySelectorAll('.aa:not(.is-current)[data-cycle]')).map(row => row.dataset.cycle).filter((cycle, index, all) => all.indexOf(cycle) === index).sort().map(cycle => getComputedStyle(document.querySelector(
        '.aa:not(.is-current)[data-cycle="' + cycle + '"] .cyc-mark')).backgroundColor)`);
			assert.deepEqual(colors, [
				"rgb(255, 212, 0)",
				"rgb(42, 110, 0)",
				"rgb(31, 109, 194)",
				"rgb(196, 55, 26)",
			]);
		});

		it(`FR.01b and FR.22 button words are centred within 1 px at ${view.width}`, async () => {
			const examples = [
				[
					"cloudsoup",
					"databases/amazon-aurora/index.html",
					"a.step, [data-web-search]",
					":scope > span",
				],
				[
					"cloudballoon",
					"index.html?state=question",
					".choice",
					".choice-text",
				],
				[
					"cloudballoon",
					"index.html?state=setup",
					"#d-set .btn",
					":scope > span",
				],
				["cloudforest", "index.html?screen=end", "#end .btn", ":scope > span"],
				[
					"cloudsunset",
					"index.html?dialog=about",
					"#about .dialog-sheet-actions .btn",
					":scope > span",
				],
			];
			for (const [site, address, control, label] of examples) {
				await open(site, address, view);
				const measured = await tab.js(
					`(${labelOffsets})(${JSON.stringify(control)},${JSON.stringify(label)})`,
				);
				assert.ok(measured.length, site + " " + control);
				const offsets = measured.filter((line) => line.offset > TOLERANCE);
				assert.deepEqual(offsets, [], site + " " + control);
			}
		});

		it(`FR.19 registered service icons keep their frames and artwork at ${view.width}`, async () => {
			for (const [site, address, selector] of [
				[
					"cloudsoup",
					"databases/amazon-aurora/index.html",
					".svc-head .well img",
				],
				["cloudballoon", "index.html?state=home", ".qz-icons .svc-icon img"],
				[
					"cloudforest",
					"index.html?game=collect&state=" +
						(view.width === VIEWS[0].width ? "ready" : "question"),
					'.ib img[src*="/aws/"]',
				],
				["cloudsunset", "index.html", '.row img[src*="/aws/"]'],
			]) {
				await open(site, address, view);
				const icons = await tab.js(
					`(${iconAppearance})(${JSON.stringify(selector)})`,
				);
				assert.ok(icons.length, site);
				assert.deepEqual(
					icons.filter(
						(icon) =>
							!icon.hasPixels ||
							icon.effect !== "none" ||
							icon.frameEffect !== "none" ||
							icon.opacity !== "1" ||
							icon.clip !== "none" ||
							!icon.contained ||
							icon.radius <= 0,
					),
					[],
					site,
				);
			}
		});

		it(`DS.19 Balloon and Forest keep the answered outcome at full contrast at ${view.width}`, async () => {
			for (const [site, address, selector] of [
				["cloudballoon", "index.html?state=wrong", ".has-verdict .verdict-say"],
				["cloudforest", "index.html?state=wrong", "#question-window .verdict"],
			]) {
				await open(site, address, view);
				await tab.settle();
				const opacity =
					await tab.js(`[...document.querySelectorAll(${JSON.stringify(selector)})]
          .filter(node => node.checkVisibility()).map(node => {
            let opacity = 1;
            for (let parent = node; parent; parent = parent.parentElement) opacity *= Number(getComputedStyle(parent).opacity);
            return opacity;
          })`);
				assert.ok(opacity.length, site + " has a visible outcome");
				assert.ok(
					opacity.every((value) => value === 1),
					site + " outcome keeps its full palette contrast",
				);
			}
		});

		it(`DS.19 Forest keeps the turn cue and game pieces inside the board stacking context at ${view.width}`, async () => {
			await open("cloudforest", "index.html?state=played", view);
			const paint = await tab.js(`(() => {
        const board = document.querySelector('.table');
        const pieces = [...document.querySelectorAll('.seat .hand, .pile')];
        const cue = board.querySelector('.seat.is-turn .plate');
        return { isolated: getComputedStyle(board).isolation, inside: pieces.length > 1 && pieces.every(piece => board.contains(piece)),
          cue: cue?.checkVisibility(), opacity: cue && Number(getComputedStyle(cue).opacity) };
      })()`);
			assert.deepEqual(paint, {
				isolated: "isolate",
				inside: true,
				cue: true,
				opacity: 1,
			});
		});

		it(`FR.19 Soup keeps its footer order and opens About at ${view.width}`, async () => {
			await open("cloudsoup", "storage/index.html", view);
			const actions =
				await tab.js(`[...document.querySelectorAll('.ft :is(a[href],button)')]
        .map(action=>[...action.querySelectorAll(':scope > span:not(.vh)')].map(word=>word.textContent.trim()).join(''))`);
			assert.deepEqual(actions, [
				"Made by the Unknown Foundation",
				"About this page",
			]);
			await tab.js("document.querySelector('.ft .ft-maker').focus()");
			await tab.key("Tab");
			assert.ok(await tab.js("document.activeElement.matches('.ft button')"));
			assert.ok(await tab.press("document.querySelector('.ft button')"));
			assert.ok(
				await tab.js(
					"Boolean(document.querySelector('#about[open] .about-sheet-body'))",
				),
			);
		});

		it(`J7 the four Sunset schedules centre their words and outward marks at ${view.width}`, async () => {
			await open("cloudsunset", "index.html", view);
			const schedules =
				await tab.js(`[...document.querySelectorAll('.sec-lists a.source-link')].map(link=>{
        const words=document.createRange();
        words.selectNodeContents(link.querySelector(':scope > span'));
        const label=words.getBoundingClientRect();
        const mark=link.querySelector('svg')?.getBoundingClientRect();
        const box=link.getBoundingClientRect();
        return {name:link.textContent.trim(),href:link.href,target:link.target,
          offset:mark ? Math.abs((Math.min(label.left,mark.left)+Math.max(label.right,mark.right)-box.left-box.right)/2) : null};
      })`);
			assert.equal(schedules.length, SCHEDULE_COUNT);
			for (const { name, href, target, offset } of schedules) {
				assert.match(href, /^https:/, name);
				assert.equal(target, "_blank", name);
				assert.ok(
					offset !== null && offset <= TOLERANCE,
					name + " offset " + offset,
				);
			}
		});

		it(`N114 · FR.23 Space types in a field and advances Balloon's answered question outside it at ${view.width}`, async () => {
			await open("cloudballoon", "index.html?state=wrong", view);
			assert.equal(
				await tab.js('document.querySelector(".world").dataset.state'),
				"wrong",
			);
			const before = await tab.js(`(() => {
        const card = document.querySelector('.question.is-current');
        return { id: card.dataset.question, number: Number(card.querySelector('.counter').textContent.match(/Question ([0-9]+)/)[1]) };
      })()`);
			assert.ok(before.id && Number.isInteger(before.number));
			await tab.js(`(() => {
        const field = document.createElement('input');
        field.id = 'space-test';
        document.body.append(field);
        field.focus();
      })()`);
			await tab.key(" ");
			assert.equal(
				await tab.js('document.getElementById("space-test").value'),
				" ",
			);
			assert.equal(
				await tab.js('document.querySelector(".world").dataset.state'),
				"wrong",
			);
			await tab.js('document.getElementById("space-test").remove()');
			await tab.key(" ");
			assert.equal(
				await tab.js('document.querySelector(".world").dataset.state'),
				"question",
			);
			const after = await tab.js(`(() => {
        const card = document.querySelector('.question.is-current');
        return { id: card.dataset.question, counter: card.querySelector('.counter').textContent };
      })()`);
			assert.ok(after.id && after.id !== before.id);
			assert.match(
				after.counter,
				new RegExp("Question " + (before.number + 1) + " of "),
			);
		});
	}
});
