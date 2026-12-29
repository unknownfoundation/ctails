// Measure the rendered bar and open windows at the family phone and desktop sizes.
import { findScriptAddress } from "../../../../scripts/shared/delivery/script-addresses.mjs";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { test } from "../support/register-case.mjs";
import { browser, sleep } from "../support/browser-session.mjs";
import {
	PHONE,
	PORT,
	VIEWS,
	builtAddress,
} from "../support/look/built-pages.mjs";
import { inspect } from "../support/look/measure-bar-overlap.mjs";
import { openPreviewFixture } from "../support/preview-fixture.mjs";
import { registerBarWindowScrollCases } from "./register-bar-window-scroll-cases.mjs";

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
		state: "?screen=question&dialog=leave",
		selector: "#dialog-leave:modal",
	},
	{
		product: "cloudballoon",
		name: "away",
		state: "?screen=question&pause=tab-hidden",
		selector: "#dialog-away:modal",
	},
	{
		product: "cloudballoon",
		name: "notice",
		state: "?screen=home&notice=progress-lost",
		selector: ".page-notice:popover-open",
	},
	{
		product: "cloudforest",
		name: "notice",
		state: "?screen=home&notice=storage-unavailable",
		selector: ".page-notice:popover-open",
	},
	{
		product: "cloudforest",
		name: "setup",
		state: "?screen=setup&step=players&game=last-card",
		selector: "#set:modal",
	},
	{
		product: "cloudforest",
		name: "settings",
		state: "?screen=setup&step=game&game=last-card",
		selector: "#set:modal",
	},
	{
		product: "cloudforest",
		name: "pause",
		state: "?screen=table&game=last-card&state=your-turn",
		selector: "[data-pause-window] #cover",
		press: "#pause",
	},
	{
		product: "cloudforest",
		name: "question",
		state: "?screen=table&game=last-card&state=picked",
		selector: "#question-window[open]",
	},
	{
		product: "cloudforest",
		name: "suit",
		state: "?screen=table&game=last-card&state=suit-choice",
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

const WINDOW_OPEN_TRIES = 30;

const WINDOW_OPEN_STEP = 50;

const SEARCH_INDEX_URL =
	"*/parts/" +
	basename(
		findScriptAddress(
			new URL("parts/search-index.js", builtAddress("cloudsoup", "")),
		),
	);

const SCROLL_SETTLE = 120;

const FOCUS_SETTLE = 60;

const SWIPE_CLEARANCE = 20;

const SWIPE_DISTANCE = -150;

const SWIPE_SPEED = 500;

const WHEEL_DISTANCE = 800;

const browserSession = { tab: undefined };

openPreviewFixture(
	() => browser(PORT, { steady: true, settled: true }),
	(preview) => {
		browserSession.tab = preview;
	},
);

const read = (measure, ...args) =>
	browserSession.tab.js(
		`(${measure})(${args.map((value) => JSON.stringify(value)).join(",")})`,
	);

const scrollInside = async (selector, view) => {
	const position = await read((targetSelector) => {
		const sheet = document.querySelector(targetSelector);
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
			await browserSession.tab.send("Input.synthesizeScrollGesture", {
				x,
				y: y + SWIPE_CLEARANCE,
				yDistance: SWIPE_DISTANCE,
				speed: SWIPE_SPEED,
				gestureSourceType: "touch",
				preventFling: true,
			});
		} else {
			await browserSession.tab.send("Input.dispatchMouseEvent", {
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
	if (state) await browserSession.tab.load(builtAddress(product, state), view);
	if (searchRetry) {
		await browserSession.tab.send("Network.enable");
		await browserSession.tab.send("Network.setBlockedURLs", {
			urls: [SEARCH_INDEX_URL],
		});
	}
	try {
		if (press)
			assert.ok(
				await browserSession.tab.press(
					`document.querySelector(${JSON.stringify(press)})`,
				),
				"the opener is missing",
			);
		await browserSession.tab.send("Input.dispatchMouseEvent", {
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
		await browserSession.tab.settle({ holdLoops: true });
	} finally {
		if (searchRetry) {
			await browserSession.tab.send("Network.setBlockedURLs", { urls: [] });
			await browserSession.tab.send("Network.disable");
		}
	}
};

const { createLeavesBarAboveWindowCase } = registerBarWindowScrollCases({
	read,
	openWindow,
	windowOpenTries: WINDOW_OPEN_TRIES,
	windowOpenStep: WINDOW_OPEN_STEP,
	scrollInside,
	pixel: PIXEL,
	focusSettle: FOCUS_SETTLE,
	liveBindings: browserSession,
});

for (const testCase of CASES) {
	const { product, name, selector, phone, desktop, searchRetry } = testCase;
	for (const view of VIEWS.filter(
		(currentView) =>
			(!phone || currentView.width === PHONE.width) &&
			(!desktop || currentView.width !== PHONE.width),
	)) {
		test(
			`${product} ${name} leaves the bar above the window at ${view.width}`,
			createLeavesBarAboveWindowCase({
				product,
				name,
				view,
				selector,
				testCase,
				searchRetry,
			}),
		);
	}
}

const createCloudsoupKeepsInlineDesktopWidthCase =
	({ layer, selector }) =>
	async () => {
		const view = VIEWS[1];

		await browserSession.tab.load(
			builtAddress("cloudsoup", `?${layer}=open`),
			view,
		);

		const state = await read((targetSelector) => {
			const element = document.querySelector(targetSelector);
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
				await browserSession.tab.captureFrame(),
			);
	};

for (const [layer, selector] of [
	["drawer", "#drawer"],
	["search", "#search"],
]) {
	test(
		`cloudsoup keeps ${layer} inline at desktop width`,
		createCloudsoupKeepsInlineDesktopWidthCase({ layer, selector }),
	);
}
