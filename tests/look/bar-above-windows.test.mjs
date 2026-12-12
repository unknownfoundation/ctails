// Measure the rendered bar and open windows at the family phone and desktop sizes.
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, before, it } from "node:test";
import { browser, sleep } from "../lib/browser.mjs";
import { pixelsAt } from "../lib/pixels.mjs";
import { PHONE, PORT, VIEWS, builtAddress } from "./built-address.mjs";

const ABOUT = [
	["cloudsoup", "#about:modal"],
	["cloudballoon", "#d-about:modal"],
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
		selector: "#d-set:modal",
		press: ".qz[data-area=storage]",
	},
	{
		product: "cloudballoon",
		name: "leave",
		state: "?state=question&dialog=leave",
		selector: "#d-leave:modal",
	},
	{
		product: "cloudballoon",
		name: "away",
		state: "?state=question&dialog=away",
		selector: "#d-away:modal",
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
const PIXEL = 1;
const COLOUR_ROUNDING = 5;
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
before(async () => {
	tab = await browser(PORT, { steady: true, settled: true });
});
after(async () => {
	await tab?.close();
});

const read = (measure, ...args) =>
	tab.js(
		`(${measure})(${args.map((value) => JSON.stringify(value)).join(",")})`,
	);

function inspect(selector) {
	const box = (element) => element.getBoundingClientRect().toJSON();
	const bar = document.querySelector(".fam");
	const sheet = document.querySelector(selector);
	const { width, height } = box(bar);
	const points = [
		[width / 2, height / 2],
		[1, 1],
		[width - 1, 1],
		[1, height - 1],
		[width - 1, height - 1],
	];
	const hits = points.map(([x, y]) => document.elementFromPoint(x, y));
	// Native modality prevents the bar and its links from entering pointer hit testing.
	// The frame comparison checks that the pixels behind those points are still the bar.
	return {
		bar: box(bar),
		window: sheet?.checkVisibility() ? box(sheet) : null,
		viewport: [innerWidth, innerHeight],
		scroll: scrollY,
		pageOverflow: getComputedStyle(document.documentElement).overflowY,
		clear: hits.map(
			(hit) =>
				hit &&
				(bar.contains(hit) ||
					hit === document.documentElement ||
					hit === document.body),
		),
		backdrop: sheet?.matches(":modal")
			? getComputedStyle(sheet, "::backdrop").top
			: null,
	};
}

function countChangedBarPixels(closed, opened, { width, height }) {
	// Moving the bar to a composited layer can round a logo's antialiased edge differently.
	const points = Array.from({ length: width * height }, (_, i) => [
		i % width,
		Math.floor(i / width),
	]);
	const baseline = pixelsAt(closed, points);
	return pixelsAt(opened, points).filter((colour, i) =>
		colour.some(
			(channel, j) => Math.abs(channel - baseline[i][j]) > COLOUR_ROUNDING,
		),
	).length;
}

async function scrollInside(selector, view) {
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
	async function gesture() {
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
	}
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
}

async function openWindow(
	{ state, press, selector, searchRetry },
	product,
	view,
) {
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
}

for (const testCase of CASES) {
	const { product, name, selector, phone, desktop, searchRetry } = testCase;
	for (const view of VIEWS.filter(
		(view) =>
			(!phone || view.width === PHONE.width) &&
			(!desktop || view.width !== PHONE.width),
	)) {
		it(`${product} ${name} leaves the bar above the window at ${view.width}`, async () => {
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
			const changedBarPixels = countChangedBarPixels(
				closedFrame,
				openFrame,
				closed.bar,
			);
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
	it(`cloudsoup keeps ${layer} inline at desktop width`, async () => {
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
		assert.deepEqual(state, { fixed: false, open: false, barFocusable: true });
		const frames = process.env.BAR_WINDOW_FRAMES;
		if (frames)
			writeFileSync(
				join(frames, `cloudsoup-${layer}-1440.png`),
				await tab.frame(),
			);
	});
}
