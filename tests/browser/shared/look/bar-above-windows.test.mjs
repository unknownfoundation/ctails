// Measure the rendered bar and open windows at the family phone and desktop sizes.
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "../register-case.mjs";
import { browser, sleep } from "../browser-session.mjs";
import { pixelsAt } from "../../../../scripts/shared/testing/pixels.mjs";
import { PHONE, PORT, VIEWS, builtAddress } from "./built-address.mjs";
import { inspect } from "./measure-bar-overlap.mjs";
import { openPreviewFixture } from "../preview-fixture.mjs";
const ABOUT = [
	["cloudsoup", "#about:modal"],
	["cloudballoon", "#dialog-about:modal"],
	["cloudforest", "#about:modal"],
	["cloudsunset", "#about:modal"],
];
const CASES = [
	...ABOUT.map(([product, selector]) => ({
		product,
		name: "about",
		selector,
		press: product === "cloudforest" ? '[data-opens="about"]' : ".about-open",
	})),
	{
		product: "cloudballoon",
		name: "setup",
		selector: "#dialog-set:modal",
		press: ".quiz-row[data-area=storage]",
	},
	{
		product: "cloudballoon",
		name: "leave",
		state: "?state=question&dialog=leave",
		selector: "#dialog-leave:modal",
	},
	{
		product: "cloudballoon",
		name: "away",
		state: "?state=question&dialog=away",
		selector: "#dialog-away:modal",
	},
	{
		product: "cloudballoon",
		name: "notice",
		state: "?state=home&notice=1",
		selector: ".page-notice:popover-open",
	},
	{
		product: "cloudforest",
		name: "notice",
		state: "?notice=unavailable",
		selector: ".page-notice:popover-open",
	},
	{
		product: "cloudforest",
		name: "setup",
		state: "?step=2",
		selector: "#set:modal",
	},
	{
		product: "cloudforest",
		name: "settings",
		state: "?step=3",
		selector: "#set:modal",
	},
	{
		product: "cloudforest",
		name: "pause",
		state: "?state=choose",
		selector: "[data-pause-window] #cover",
		press: "#pause",
	},
	{
		product: "cloudforest",
		name: "question",
		state: "?state=picked",
		selector: "#question-window[open]",
	},
	{
		product: "cloudforest",
		name: "suit",
		state: "?state=suit",
		selector: ".name-suit",
	},
	{
		product: "cloudsoup",
		name: "drawer",
		selector: "#drawer[aria-modal=true]",
		press: "#services",
		phone: true,
	},
	{
		product: "cloudsoup",
		name: "search",
		selector: "#search.open",
		press: "#search-open",
		phone: true,
	},
	{
		product: "cloudsoup",
		name: "search-retry",
		selector: "#search.open",
		press: "#search-open",
		phone: true,
		searchRetry: true,
	},
	{
		product: "cloudsoup",
		name: "search-retry",
		selector: ".page-notice:popover-open",
		press: "#find",
		desktop: true,
		searchRetry: true,
	},
];
const PIXEL = 1,
	PIXEL_CENTRE = 0.5;
const COLOUR_ROUNDING = 5;
const FIXED_EDGE_ROUNDING = 16;
const WINDOW_OPEN_TRIES = 30;
const WINDOW_OPEN_STEP = 50;
const SEARCH_INDEX_URL = "*/parts/search-index.js";
const SCROLL_SETTLE = 120;
const FOCUS_SETTLE = 60;
const SWIPE_CLEARANCE = 20;
const SWIPE_DISTANCE = -150;
const SWIPE_SPEED = 500;
const WHEEL_DISTANCE = 800;
let tab;
openPreviewFixture(
	() => browser(PORT, { steady: true, settled: true }),
	(preview) => {
		tab = preview;
	},
);

const read = (measure, ...args) =>
	tab.js(
		`(${measure})(${args.map((value) => JSON.stringify(value)).join(",")})`,
	);

const calculateColourDifference = (a, b) => {
	return Math.max(...a.map((channel, i) => Math.abs(channel - b[i])));
};

const countChangedBarPixels = ({ closedFrame, openFrame, closed, opened }) => {
	const { width, height } = closed.bar;
	const points = Array.from({ length: width * height }, (_, i) => [
		i % width,
		Math.floor(i / width),
	]);
	const baseline = pixelsAt(closedFrame, points);
	const differences = pixelsAt(openFrame, points).map((colour, i) =>
		calculateColourDifference(colour, baseline[i]),
	);
	const disc = closed.balloonDisc;

	if (!disc)
		return differences.filter((difference) => difference > COLOUR_ROUNDING)
			.length;

	const isDiscStationary =
		closed.barPosition !== "fixed" &&
		opened.barPosition === "fixed" &&
		JSON.stringify(closed.bar) === JSON.stringify(opened.bar) &&
		JSON.stringify(disc) === JSON.stringify(opened.balloonDisc);
	const radius = disc.width / 2;

	return differences.filter((difference, i) => {
		if (difference <= COLOUR_ROUNDING) return false;
		if (!isDiscStationary || difference > FIXED_EDGE_ROUNDING) return true;

		// Fixing the bar can round isolated pixels on the Balloon disc's edge.
		const [x, y] = points[i];
		const distance = Math.hypot(
			x + PIXEL_CENTRE - (disc.left + radius),
			y + PIXEL_CENTRE - (disc.top + radius),
		);

		if (Math.abs(distance - radius) > PIXEL) return true;

		const neighbours = [-1, 0, 1].flatMap((dy) =>
			[-1, 0, 1]
				.filter(
					(dx) =>
						(dx !== 0 || dy !== 0) &&
						x + dx >= 0 &&
						x + dx < width &&
						y + dy >= 0 &&
						y + dy < height,
				)
				.map((dx) => i + dx + dy * width),
		);

		return (
			neighbours.some((j) => differences[j] > COLOUR_ROUNDING) ||
			!neighbours.some(
				(j) =>
					calculateColourDifference(baseline[i], baseline[j]) >
					FIXED_EDGE_ROUNDING,
			)
		);
	}).length;
};

const scrollInside = async (selector, view) => {
	const position = await read((selector) => {
		const sheet = document.querySelector(selector);
		const candidates = [sheet, ...sheet.querySelectorAll("*")].filter(
			(element) =>
				element.scrollHeight > element.clientHeight &&
				/^(auto|scroll)$/.test(getComputedStyle(element).overflowY),
		);
		const scroller = candidates.find((element) => {
			const { x, y, width, height } = element.getBoundingClientRect();

			return sheet.contains(
				document.elementFromPoint(x + width / 2, y + height / 2),
			);
		});
		const target = scroller ?? sheet;
		const { x, y, width, height } = target.getBoundingClientRect();

		target.scrollTop = 0;
		window.testWindowScroller = target;

		return {
			x: Math.round(x + width / 2),
			y: Math.round(y + height / 2),
			hasOverflow: Boolean(scroller),
			initial: scrollY,
		};
	}, selector);
	const { x, y, hasOverflow, initial } = position;
	const gesture = async () => {
		if (view.width === PHONE.width) {
			await tab.send("Input.synthesizeScrollGesture", {
				x,
				y: y + SWIPE_CLEARANCE,
				yDistance: SWIPE_DISTANCE,
				speed: SWIPE_SPEED,
				gestureSourceType: "touch",
				preventFling: true,
			});
		} else {
			await tab.send("Input.dispatchMouseEvent", {
				type: "mouseWheel",
				x,
				y,
				deltaX: 0,
				deltaY: WHEEL_DISTANCE,
			});
		}
		await sleep(SCROLL_SETTLE);
	};

	await gesture();

	const result = await read(() => ({
		inner: window.testWindowScroller.scrollTop,
		page: scrollY,
	}));

	if (hasOverflow) {
		await read(() => {
			window.testWindowScroller.scrollTop =
				window.testWindowScroller.scrollHeight;
		});
		await gesture();
	}

	return {
		...result,
		edgePage: await read(() => scrollY),
		initial,
		hasOverflow,
	};
};

const openWindow = async (
	{ state, press, selector, searchRetry },
	product,
	view,
) => {
	if (state) await tab.load(builtAddress(product, state), view);
	if (searchRetry) {
		await tab.send("Network.enable");
		await tab.send("Network.setBlockedURLs", { urls: [SEARCH_INDEX_URL] });
	}
	try {
		if (press)
			assert.ok(
				await tab.press(`document.querySelector(${JSON.stringify(press)})`),
				"the opener is missing",
			);
		await tab.send("Input.dispatchMouseEvent", {
			type: "mouseMoved",
			x: view.width - 1,
			y: view.height - 1,
		});
		const opening = searchRetry ? ".page-notice:popover-open" : selector;
		for (
			let attempt = 0;
			attempt < WINDOW_OPEN_TRIES && !(await read(inspect, opening)).window;
			attempt++
		)
			await sleep(WINDOW_OPEN_STEP);
		await tab.settle({ holdLoops: true });
	} finally {
		if (searchRetry) {
			await tab.send("Network.setBlockedURLs", { urls: [] });
			await tab.send("Network.disable");
		}
	}
};

for (const testCase of CASES) {
	const { product, name, selector, phone, desktop, searchRetry } = testCase;
	for (const view of VIEWS.filter(
		(view) =>
			(!phone || view.width === PHONE.width) &&
			(!desktop || view.width !== PHONE.width),
	)) {
		test(`${product} ${name} leaves the bar above the window at ${view.width}`, async () => {
			const label = `${product}-${name}-${view.width}`;
			const frames = process.env.BAR_WINDOW_FRAMES;

			await tab.load(builtAddress(product, ""), view);
			await tab.send("Input.dispatchMouseEvent", {
				type: "mouseMoved",
				x: view.width - 1,
				y: view.height - 1,
			});

			const closed = await read(inspect, selector);
			const closedFrame = await tab.frame();

			if (frames && name === "about")
				writeFileSync(
					join(frames, `${product}-closed-${view.width}.png`),
					closedFrame,
				);
			await openWindow(testCase, product, view);

			const opened = await read(inspect, selector);
			const openFrame = await tab.frame();

			if (frames) writeFileSync(join(frames, `${label}.png`), openFrame);
			assert.ok(opened.window, "the requested window did not open");

			const changedBarPixels = countChangedBarPixels({
				closedFrame,
				openFrame,
				closed,
				opened,
			});

			if (name === "search") {
				await tab.send("Input.insertText", { text: "amazon" });
				const overflow = () =>
					read(() => {
						const search = document.querySelector("#search");

						return search.scrollHeight > search.clientHeight;
					});
				for (
					let attempt = 0;
					attempt < WINDOW_OPEN_TRIES && !(await overflow());
					attempt++
				)
					await sleep(WINDOW_OPEN_STEP);
				assert.equal(
					await overflow(),
					true,
					"the search produced enough results to scroll",
				);
			}

			const scrolled = await scrollInside(selector, view);
			const afterScroll = await read(inspect, selector);
			const focus = await read(() => {
				// Some engines do not support inertness through CSS.
				document.querySelector(".fam > ul").style.interactivity = "auto";

				const original = document.activeElement;
				const sound = document.querySelector(".fam-sound");

				sound.focus({ preventScroll: true });

				return {
					tookFocus: sound === document.activeElement,
					keptFocus: original === document.activeElement,
				};
			});
			const sound = await read(() => {
				const button = document.querySelector(".fam-sound");
				const { x, y, width, height } = button.getBoundingClientRect();

				return {
					x: x + width / 2,
					y: y + height / 2,
					pressed: button.getAttribute("aria-pressed"),
				};
			});

			if (sound.y >= 0) {
				for (const type of ["mousePressed", "mouseReleased"]) {
					await tab.send("Input.dispatchMouseEvent", {
						type,
						x: sound.x,
						y: sound.y,
						button: "left",
						clickCount: 1,
					});
				}
			}

			const pressed = await read(() =>
				document.querySelector(".fam-sound").getAttribute("aria-pressed"),
			);

			if (frames)
				console.log(
					label,
					JSON.stringify({ opened, scrolled, changedBarPixels, focus }),
				);

			// a notice is a plate, not a window: it keeps the bar above it and leaves the page and the bar usable
			const isNotice = selector === ".page-notice:popover-open";
			const findings = [];

			if (
				opened.bar.top !== 0 ||
				opened.bar.left !== 0 ||
				opened.bar.right !== opened.viewport[0]
			)
				findings.push("bar bounds");
			if (!opened.clear.every(Boolean)) findings.push("bar hit points");
			if (changedBarPixels)
				findings.push(`${changedBarPixels} bar pixels changed`);
			if (opened.window.top < opened.bar.bottom - PIXEL)
				findings.push("window overlaps the bar");
			if (
				opened.backdrop !== null &&
				Math.abs(parseFloat(opened.backdrop) - opened.bar.bottom) > PIXEL
			)
				findings.push("backdrop overlaps the bar");
			if (
				!isNotice &&
				view.width === PHONE.width &&
				(Math.abs(opened.window.top - opened.bar.bottom) > PIXEL ||
					Math.abs(opened.window.bottom - opened.viewport[1]) > PIXEL ||
					opened.window.left !== 0 ||
					opened.window.right !== opened.viewport[0])
			)
				findings.push("phone window does not fill the screen below the bar");
			if (scrolled.hasOverflow && scrolled.inner === 0)
				findings.push("the window did not scroll");
			if (
				!isNotice &&
				(scrolled.page !== scrolled.initial ||
					scrolled.edgePage !== scrolled.initial ||
					afterScroll.bar.top !== opened.bar.top)
			)
				findings.push("scroll moved the page or the bar");
			if (!isNotice && (focus.tookFocus || !focus.keptFocus))
				findings.push("the bar accepted focus");
			if (
				!isNotice &&
				(sound.pressed !== pressed || !(await read(inspect, selector)).window)
			)
				findings.push("pressing the bar acted on the page");
			if (isNotice && !focus.tookFocus)
				findings.push("the bar is locked under a notice");
			if (isNotice && opened.pageOverflow === "hidden")
				findings.push("the notice locks document scrolling");
			assert.deepEqual(findings, []);
			assert.deepEqual(tab.errors(), []);
			if (searchRetry) {
				const retry = await read(() => {
					const button = document.querySelector(
						".page-notice:popover-open button:not([hidden])",
					);

					if (!button) return null;

					const { x, y, width, height } = button.getBoundingClientRect();

					button.focus();

					return {
						focusable: document.activeElement === button,
						reachable: button.contains(
							document.elementFromPoint(x + width / 2, y + height / 2),
						),
					};
				});
				assert.deepEqual(
					retry,
					{ focusable: true, reachable: true },
					"the failed index offers an actionable Retry",
				);
				assert.ok(
					await tab.press(
						'document.querySelector(".page-notice:popover-open [data-notice-retry]")',
					),
				);
				const indexReady = () =>
					read(
						() => document.getElementById("drop").dataset.partState === "ready",
					);
				for (
					let attempt = 0;
					attempt < WINDOW_OPEN_TRIES && !(await indexReady());
					attempt++
				)
					await sleep(WINDOW_OPEN_STEP);
				assert.equal(
					await indexReady(),
					true,
					"Retry loads the index once it is available again",
				);
			}
			if (name === "about") {
				await tab.key("Escape");
				await sleep(FOCUS_SETTLE);
				assert.equal(
					await read(() =>
						document.activeElement.matches('.about-open,[data-opens="about"]'),
					),
					true,
					"Escape restores the opener",
				);
			}
		});
	}
}

for (const [layer, selector] of [
	["drawer", "#drawer"],
	["search", "#search"],
]) {
	test(`cloudsoup keeps ${layer} inline at desktop width`, async () => {
		const view = VIEWS[1];

		await tab.load(builtAddress("cloudsoup", `?${layer}=open`), view);

		const state = await read((selector) => {
			const element = document.querySelector(selector);
			const fixed = getComputedStyle(element).position === "fixed",
				open = element.matches("[aria-modal=true],.open");

			document.querySelector(".fam-sound").focus();

			return {
				fixed,
				open,
				barFocusable: document.activeElement.matches(".fam-sound"),
			};
		}, selector);

		assert.deepEqual(state, {
			fixed: false,
			open: false,
			barFocusable: true,
		});

		const frames = process.env.BAR_WINDOW_FRAMES;

		if (frames)
			writeFileSync(
				join(frames, `cloudsoup-${layer}-1440.png`),
				await tab.frame(),
			);
	});
}
