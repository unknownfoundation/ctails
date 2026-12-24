// Measure the catalogue and pause controls, the lantern motion and the quiz setup in the browser.
import assert from "node:assert/strict";
import { test } from "../register-case.mjs";
import { setTimeout as wait } from "node:timers/promises";
import { browser } from "../browser-session.mjs";
import { DESKTOP, PHONE, PORT, VIEWS, builtAddress } from "./built-address.mjs";
import { openPreviewFixture } from "../preview-fixture.mjs";

const FOREST = "cloudforest";
const FIREFLY_COUNT = 6;
const WAIT_ATTEMPTS = 20;
const WAIT_INTERVAL = 50;
const BAND_HEIGHT = 112;
const ROW_TREE_COUNT = 20;
const PHONE_TREE_COUNT = 8;
const WIDE = [768, 1024, 1288, DESKTOP.width, 1600, 1728, 1920, 2560];
const LANTERN_BEFORE = 32;
const OWL_WIDTH = { [PHONE.width]: 88, [DESKTOP.width]: 112 };
// the time into the star's play (ms) at which a second press comes, well before its end
const STAR_PRESS_PAUSE = 150;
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
	let tab;
	openPreviewFixture(
		() => browser(PORT, { settled: true, steady: true }),
		(preview) => {
			tab = preview;
		},
	);

	const open = async (product, address, view) => {
		assert.ok(await tab.load(builtAddress(product, address), view));
		assert.deepEqual(tab.errors(), []);
	};
	const measure = (reader) => tab.js(`(${reader})()`);
	const reduce = (value) =>
		tab.send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value }],
		});
	const drift = () =>
		tab
			.animations()
			.filter((animation) => animation.startsWith("drift (CSSAnimation)"));
	const waitFor = async (selector) => {
		for (let attempt = 0; attempt < WAIT_ATTEMPTS; attempt++) {
			if (
				await tab.js(
					`Boolean(document.querySelector(${JSON.stringify(selector)}))`,
				)
			)
				return;
			await wait(WAIT_INTERVAL);
		}
		assert.fail("control did not open " + selector);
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

	for (const view of VIEWS)
		test(`replays the catalogue star without leaving the page at ${view.width}px`, async () => {
			await open(FOREST, "", view);
			await tab.restartAnimations();
			await reduce("no-preference");
			await measure(async () => {
				const star = document.querySelector(
					".masthead-large .masthead-twinkle",
				);
				for (const animation of star.getAnimations())
					if (animation.playState === "paused") animation.play();
				await Promise.all(
					star.getAnimations().map((animation) => animation.finished),
				);
			});
			const logo = ".masthead-large .masthead-logo";
			const original = await tab.js("location.href");
			assert.equal(
				await measure(
					() =>
						getComputedStyle(
							document.querySelector(".masthead-large .masthead-logo"),
						).cursor,
				),
				"pointer",
			);
			for (let replay = 0; replay < 2; replay++) {
				await waitFor(logo + ":not(.motion-twinkle)");
				assert.ok(
					await tab.press(`document.querySelector(${JSON.stringify(logo)})`),
				);
				await waitFor(logo + ".motion-twinkle");
				assert.ok(
					await measure(() =>
						document
							.querySelector(".masthead-large .masthead-twinkle")
							.getAnimations()
							.some((animation) => animation.playState === "running"),
					),
				);
				// as on the other three sites, a press while the star still plays starts nothing: it plays on to its end
				// the star is set partway through its play, so a restart would show as a time back at the start
				const before = await tab.js(`(() => {
        const star=document.querySelector('.masthead-large .masthead-twinkle').getAnimations()[0];
        star.currentTime=${STAR_PRESS_PAUSE};
        return star.currentTime;
      })()`);
				assert.ok(
					await tab.press(`document.querySelector(${JSON.stringify(logo)})`),
				);
				const after = await measure(
					() =>
						document
							.querySelector(".masthead-large .masthead-twinkle")
							.getAnimations()[0]?.currentTime ?? Infinity,
				);
				assert.ok(after >= before, JSON.stringify({ before, after }));
				assert.equal(await tab.js("location.href"), original);
				assert.equal(
					await measure(() =>
						document
							.querySelector(".masthead-large .masthead-logo")
							.closest("a,[tabindex]"),
					),
					null,
				);
				assert.equal(
					await measure(
						() => document.querySelectorAll(".game-choice .motion-grow").length,
					),
					0,
				);
				await measure(async () => {
					const star = document.querySelector(
						".masthead-large .masthead-twinkle",
					);
					await Promise.all(
						star.getAnimations().map((animation) => animation.finished),
					);
				});
			}
		});

	test("keeps the small table masthead outside the keyboard order", async () => {
		await open(FOREST, "?state=choose", DESKTOP);
		await tab.key("Tab");
		assert.equal(
			await measure(() =>
				document.querySelector(".title .masthead-logo").closest("a,[tabindex]"),
			),
			null,
		);
		assert.ok(await tab.press("document.querySelector('.fam-forest')"));
		await waitFor("#table[data-cover=abandon] #leave[open]");
	});

	for (const motion of ["no-preference", "reduce"]) {
		for (const [state, selector, lit] of [
			["choose", ".heap .lantern", true],
			["signal10", ".heap .lantern", true],
			["paused", ".pause-art .lantern", true],
			["right", ".heap .lantern", false],
		]) {
			test(`keeps the ${state} lantern's fireflies ${lit && motion === "no-preference" ? "drifting" : "still"} with ${motion}`, async () => {
				await reduce("reduce");
				try {
					await open(FOREST, `?state=${state}`, DESKTOP);
					assert.equal(
						await tab.js(
							`document.querySelector('${selector}').checkVisibility()`,
						),
						true,
					);
					// Read the animations started in this state after the table has loaded.
					if (motion === "no-preference") {
						await tab.restartAnimations();
						await reduce(motion);
						await tab.settle();
						await wait(WAIT_INTERVAL);
					}
					const animations = drift();
					if (lit && motion === "no-preference") {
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
						await tab.js(
							`getComputedStyle(document.querySelector('${selector}')).animationName`,
						),
						state === "signal10" ? "pulse" : "none",
					);
				} finally {
					await reduce("no-preference");
				}
			});
		}
	}

	for (const view of VIEWS) {
		test(`keeps the owl in place beside a larger lantern and draws the pause tools at ${view.width}px`, async () => {
			await open(FOREST, "?game=ladder&state=paused", view);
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
			// the lantern stands beside the owl on the level of its branch, and the two are centred as one group
			assert.ok(
				lantern.right < owl.left &&
					Math.abs(lantern.bottom - owl.branchTop) <= 1,
				JSON.stringify({ lantern, owl }),
			);
			assert.equal(owl.width, OWL_WIDTH[view.width]);
			assert.ok(
				Math.abs(groupCentre - view.width / 2) <= 1,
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
				await tab.js(
					"document.querySelector('[data-paused-tool=rules]').getAttribute('href')",
				),
				"rules-ladder.html",
			);
			assert.ok(await tab.press("document.querySelector('.pause-owl')"));
			await waitFor(".pause-art[data-owl-mood=wake]");
			const awake = await measure(readPause);
			assert.deepEqual(awake.owl, owl);
			assert.deepEqual(awake.lantern, lantern);
			assert.ok(
				await tab.press("document.querySelector('.pause-actions button')"),
			);
			await waitFor("main[data-screen=setup] #setup-heading");
			await open(FOREST, "?game=ladder&state=paused", view);
			assert.ok(
				await tab.press(
					"document.querySelector('.pause-actions [data-go=resume]')",
				),
			);
			await waitFor("#table:not([data-pause-window])");
		});
	}

	test("selects two minutes when a visitor opens Balloon setup on a phone", async () => {
		await open("cloudballoon", "", PHONE);
		assert.ok(
			await tab.press("document.querySelector('button[data-area=storage]')"),
		);
		const readSetup = () =>
			tab.js(`[...document.querySelectorAll('dialog[open] input[type=radio]')].map(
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
			await tab.press(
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
