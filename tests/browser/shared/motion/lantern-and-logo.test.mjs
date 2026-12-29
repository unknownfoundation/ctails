// Measure the catalogue and pause controls, the lantern motion and the quiz setup in the browser.
import assert from "node:assert/strict";
import { test } from "../support/register-case.mjs";
import { setTimeout as wait } from "node:timers/promises";
import { browser } from "../support/browser-session.mjs";
import {
	DESKTOP,
	PHONE,
	PORT,
	VIEWS,
	builtAddress,
} from "../support/look/built-pages.mjs";
import { openPreviewSession } from "../support/preview-fixture.mjs";
import {
	registerReplaysCatalogueStarWithoutLeavingCases,
	FOREST,
} from "./register-catalogue-replay-cases.mjs";

const registerKeepsSmallTableMastheadOutsideCases = ({
	open,
	measure,
	waitFor,
	reduce,
	waitForDrift,
	stepState,
}) => {
	test("keeps the small table masthead outside the keyboard order", async () => {
		await open(FOREST, "?screen=table&game=last-card&state=your-turn", DESKTOP);
		await stepState.tab.key("Tab");
		assert.equal(
			await measure(() =>
				document.querySelector(".title .masthead-logo").closest("a,[tabindex]"),
			),
			null,
		);
		assert.ok(
			await stepState.tab.press("document.querySelector('.fam-forest')"),
		);
		await waitFor("#table[data-cover=abandon] #leave[open]");
	});

	const createKeepsLanternSFirefliesCase =
		({ state, selector, motion, shouldDrift }) =>
		async () => {
			await reduce("reduce");
			try {
				const query =
					state === "right" ? "screen=table&game=last-card&state=right" : state;
				await open(FOREST, `?${query}`, DESKTOP);
				assert.equal(
					await stepState.tab.js(
						`document.querySelector('${selector}').checkVisibility()`,
					),
					true,
				);
				// Read the animations started in this state after the table has loaded.
				if (motion === "no-preference") {
					await stepState.tab.restartAnimations();
					await reduce(motion);
					await stepState.tab.settle();
				}
				const animations = await waitForDrift(shouldDrift ? FIREFLY_COUNT : 0);
				if (shouldDrift) {
					assert.equal(
						animations.length,
						FIREFLY_COUNT,
						JSON.stringify(animations),
					);
					assert.ok(
						animations.every((animation) => animation.includes("× infinite")),
						JSON.stringify(animations),
					);
				} else {
					assert.deepEqual(animations, []);
				}
				assert.equal(
					await stepState.tab.js(
						`getComputedStyle(document.querySelector('${selector}')).animationName`,
					),
					state.includes("seconds-left=10") ? "pulse" : "none",
				);
				if (shouldDrift) {
					await reduce("reduce");
					await stepState.tab.settle();
					assert.deepEqual(await waitForDrift(0), []);
				}
			} finally {
				await reduce("no-preference");
			}
		};
	for (const motion of ["no-preference", "reduce"]) {
		for (const [state, selector, lit] of [
			["screen=table&game=last-card&state=your-turn", ".heap .lantern", true],
			[
				"screen=table&game=last-card&state=question&seconds-left=10",
				".heap .lantern",
				true,
			],
			[
				"screen=table&game=last-card&state=question&pause=pressed",
				".pause-art .lantern",
				true,
			],
			["right", ".heap .lantern", false],
		]) {
			const shouldDrift = lit && motion === "no-preference";
			test(
				`keeps the ${state} lantern's fireflies ${shouldDrift ? "drifting" : "still"} with ${motion}`,
				createKeepsLanternSFirefliesCase({
					state,
					selector,
					motion,
					shouldDrift,
				}),
			);
		}
	}
};

const registerKeepsOwlPlaceBesideLargerCases = ({
	open,
	measure,
	waitFor,
	stepState,
}) => {
	const createKeepsOwlPlaceBesideLargerLanternCase =
		({ view }) =>
		async () => {
			await open(
				FOREST,
				"?screen=table&game=ladder&state=question&pause=pressed",
				view,
			);
			const {
				lantern,
				tableLantern,
				owl,
				groupCentre,
				controls,
				tool,
				endIcon,
			} = await measure(readPause);
			// the table's own lantern, lit, larger than before; on a desktop smaller than the table's (a phone's table lantern is a
			// small target of the stacked table, so there the pause keeps it smaller than the owl)
			const limit = view === DESKTOP ? tableLantern : owl.width;
			assert.ok(
				lantern.width > LANTERN_BEFORE && lantern.width < limit,
				JSON.stringify({ lantern, tableLantern, limit }),
			);
			// the lantern stands beside the owl on the level of its branch, and the two are placed as one group
			assert.ok(
				lantern.right < owl.left &&
					Math.abs(lantern.bottom - owl.branchTop) <= 1,
				JSON.stringify({ lantern, owl }),
			);
			assert.equal(owl.width, OWL_WIDTH[view.width]);
			assert.ok(
				Math.abs(
					groupCentre + PAUSE_GROUP_SHIFT[view.width] - view.width / 2,
				) <= 1,
				JSON.stringify({ groupCentre }),
			);
			assert.deepEqual(
				controls.map((control) => control.words),
				["End game", "Rules", "Play on"],
			);
			assert.deepEqual(
				controls.map((control) => control.icons),
				[["#icon-exit"], ["#icon-rules"], ["#icon-play"]],
			);
			assert.equal(endIcon, controls[0].icons[0]);
			assert.ok(
				controls.every(
					({ face, font, iconWidth, wordsVisible }) =>
						face === tool.face &&
						font === tool.font &&
						iconWidth === tool.iconWidth &&
						wordsVisible === (view === DESKTOP),
				),
			);
			assert.equal(
				await stepState.tab.js(
					"document.querySelector('[data-paused-tool=rules]').getAttribute('href')",
				),
				"rules-ladder.html",
			);
			assert.ok(
				await stepState.tab.press("document.querySelector('.pause-owl')"),
			);
			await waitFor(".pause-art[data-owl-mood=wake]");
			const awake = await measure(readPause);
			assert.deepEqual(awake.owl, owl);
			assert.deepEqual(awake.lantern, lantern);
			assert.ok(
				await stepState.tab.press(
					"document.querySelector('.pause-actions button')",
				),
			);
			await waitFor("main[data-screen=setup] #setup-heading");
			await open(
				FOREST,
				"?screen=table&game=ladder&state=question&pause=pressed",
				view,
			);
			assert.ok(
				await stepState.tab.press(
					"document.querySelector('.pause-actions [data-go=resume]')",
				),
			);
			await waitFor("#table:not([data-pause-window])");
		};
	for (const view of VIEWS) {
		test(
			`keeps the owl in place beside a larger lantern and draws the pause tools at ${view.width}px`,
			createKeepsOwlPlaceBesideLargerLanternCase({ view }),
		);
	}
};

const FIREFLY_COUNT = 6;

const WAIT_ATTEMPTS = 20;

const WAIT_INTERVAL = 50;

const BAND_HEIGHT = 112;

const ROW_TREE_COUNT = 20;

const PHONE_TREE_COUNT = 8;

const WIDE = [768, 1024, 1288, DESKTOP.width, 1600, 1728, 1920, 2560];

const LANTERN_BEFORE = 32;

const OWL_WIDTH = { [PHONE.width]: 88, [DESKTOP.width]: 112 };

// on a phone the group stands left of the middle, so that the owl's bubble fits beside it
const PAUSE_GROUP_SHIFT = { [PHONE.width]: 32, [DESKTOP.width]: 0 };

// every site's logo starts to move at --logo-start (100 ms) after its page opens: a start held back by a page's own
// entrance (Soup's inks take about 1.5 s) fails the latest, and the spread keeps the four alike
const LOGO_START_LATEST = 600;

const LOGO_START_SPREAD = 300;

const LOGO_PRODUCTS = [
	"cloudsoup",
	"cloudballoon",
	"cloudforest",
	"cloudsunset",
];

const readTrees = () => {
	const trees = document.querySelector(".forest-row");
	const band = trees.getBoundingClientRect();
	const foot = document.querySelector("footer.foot").getBoundingClientRect();
	return {
		shown: trees.checkVisibility(),
		bandBottom: band.bottom,
		bandHeight: band.height,
		footTop: foot.top,
	};
};

const readPause = () => {
	const cover = document.querySelector("#cover");
	const lantern = cover.querySelector(".lantern").getBoundingClientRect();
	const owl = cover.querySelector(".pause-owl").getBoundingClientRect();
	const readControl = (control) => {
		const button = control.firstElementChild;
		const style = getComputedStyle(button);
		return {
			words: control.textContent.trim(),
			icons: [...control.querySelectorAll("svg use")].map((icon) =>
				icon.getAttribute("href"),
			),
			iconWidth: control.querySelector("svg")?.getBoundingClientRect().width,
			face: style.backgroundColor,
			font: style.font,
			wordsVisible:
				getComputedStyle(button.lastElementChild).clipPath === "none",
		};
	};
	return {
		lantern: {
			width: lantern.width,
			left: lantern.left,
			right: lantern.right,
			bottom: lantern.bottom,
		},
		tableLantern: document
			.querySelector(".heap .lantern")
			.getBoundingClientRect().width,
		owl: {
			width: owl.width,
			left: owl.left,
			right: owl.right,
			bottom: owl.bottom,
			branchTop: cover
				.querySelector(".pause-owl .owl-branch")
				.getBoundingClientRect().top,
		},
		groupCentre: (lantern.left + owl.right) / 2,
		controls: [...cover.querySelectorAll(".pause-actions > *")].map(
			readControl,
		),
		tool: readControl(document.querySelector("#rules-open")),
		endIcon: document.querySelector("#over use").getAttribute("href"),
	};
};

test.describe("Tree band, Forest masthead and pause, and Balloon setup", () => {
	const browserSession = openPreviewSession(() =>
		browser(PORT, { settled: true, steady: true }),
	);

	const open = async (product, address, view) => {
		assert.ok(
			await browserSession.tab.load(builtAddress(product, address), view),
		);
		assert.deepEqual(browserSession.tab.errors(), []);
	};
	const measure = (reader) => browserSession.tab.js(`(${reader})()`);
	const reduce = (value) =>
		browserSession.tab.send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value }],
		});
	const drift = () =>
		browserSession.tab
			.animations({ activeOnly: true })
			.filter((animation) => animation.startsWith("drift (CSSAnimation)"));
	const waitForDrift = async (count) => {
		for (let attempt = 0; attempt < WAIT_ATTEMPTS; attempt++) {
			const animations = drift();
			if (animations.length === count) return animations;
			await wait(WAIT_INTERVAL);
		}
		return drift();
	};
	const waitFor = async (selector) => {
		for (let attempt = 0; attempt < WAIT_ATTEMPTS; attempt++) {
			if (
				await browserSession.tab.js(
					`Boolean(document.querySelector(${JSON.stringify(selector)}))`,
					{ navigating: true },
				)
			)
				return;
			await wait(WAIT_INTERVAL);
		}
		assert.fail(`control did not open ${selector}`);
	};

	for (const width of [PHONE.width, ...WIDE]) {
		test(`anchors the published tree row at the foot of the catalogue at ${width}px where it shows`, async () => {
			await open(
				FOREST,
				"",
				width === PHONE.width ? PHONE : { ...DESKTOP, width },
			);
			const { shown, bandBottom, bandHeight, footTop } =
				await measure(readTrees);
			assert.equal(shown, width !== PHONE.width);
			const groups = await measure(() => {
				const firs = (selector) =>
					[...document.querySelectorAll(selector)].filter((tree) =>
						tree.checkVisibility(),
					);
				return {
					row: firs(
						'.forest-band use[href="#fir"],.forest-row use[href="#fir"]',
					).length,
					left: firs('.forest-side-left use[href="#fir"]').map((tree) =>
						tree.getAttribute("class"),
					),
					right: firs('.forest-side-right use[href="#fir"]').map((tree) =>
						tree.getAttribute("class"),
					),
				};
			});
			assert.equal(groups.row, shown ? ROW_TREE_COUNT : PHONE_TREE_COUNT);
			// both groves stand as published: a tall rear fir and a front one
			if (groups.left.length || groups.right.length) {
				assert.deepEqual(groups.left, ["forest-row-back", "forest-row-front"]);
				assert.deepEqual(groups.right, ["forest-row-back", "forest-row-front"]);
			}
			if (!shown) return;
			assert.ok(
				Math.abs(bandBottom - footTop) <= 1,
				JSON.stringify({ bandBottom, footTop }),
			);
			assert.equal(bandHeight, BAND_HEIGHT);
		});
	}

	registerReplaysCatalogueStarWithoutLeavingCases({
		open,
		reduce,
		measure,
		waitFor,
		stepState: browserSession,
	});

	registerKeepsSmallTableMastheadOutsideCases({
		open,
		measure,
		waitFor,
		reduce,
		waitForDrift,
		stepState: browserSession,
	});

	registerKeepsOwlPlaceBesideLargerCases({
		open,
		measure,
		waitFor,
		stepState: browserSession,
	});

	test("selects two minutes when a visitor opens Balloon setup on a phone", async () => {
		await open("cloudballoon", "", PHONE);
		assert.ok(
			await browserSession.tab.press(
				"document.querySelector('button[data-area=storage]')",
			),
		);
		const readSetup = () =>
			browserSession.tab.js(`[...document.querySelectorAll('dialog[open] input[type=radio]')].map(
      radio => [radio.name, radio.value, radio.checked])`);
		const setup = await readSetup();
		assert.deepEqual(
			setup.filter(([name]) => name === "time"),
			[
				["time", "60", false],
				["time", "120", true],
				["time", "180", false],
			],
		);
		assert.deepEqual(
			setup.filter(([name]) => name === "len").map(([, value]) => value),
			["20", "40", "60"],
		);
		assert.ok(
			await browserSession.tab.press(
				"document.querySelector('dialog[open] input[name=time][value=\"180\"]').closest('label')",
			),
		);
		assert.deepEqual(
			(await readSetup()).filter(
				([name, , checked]) => name === "time" && checked,
			),
			[["time", "180", true]],
		);
	});
});

test.describe("Every site's logo starts together", () => {
	let tab;
	test.beforeAll(async () => {
		tab = await browser(PORT);
		await tab.send("Page.addScriptToEvaluateOnNewDocument", {
			source: `window.logoStarts = [];
      addEventListener('animationstart', event => {
        if (event.target.closest?.('.masthead-large, .masthead-home, .soup-bits')) logoStarts.push(performance.now());
      }, true);`,
		});
	});
	test.afterAll(async () => {
		await tab?.close();
	});

	test("starts each site's logo at the same moment after its page opens", async () => {
		const starts = {};
		for (const product of LOGO_PRODUCTS) {
			assert.ok(await tab.load(builtAddress(product, ""), DESKTOP));
			await wait(LOGO_START_LATEST * 2);
			starts[product] = await tab.js("window.logoStarts[0] ?? null");
		}
		const times = Object.values(starts);
		assert.ok(
			times.every((time) => time !== null && time <= LOGO_START_LATEST),
			JSON.stringify(starts),
		);
		assert.ok(
			Math.max(...times) - Math.min(...times) <= LOGO_START_SPREAD,
			JSON.stringify(starts),
		);
	});
});
