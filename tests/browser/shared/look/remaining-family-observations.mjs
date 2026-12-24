import assert from "node:assert/strict";
import { test } from "../register-case.mjs";
import { openPreviewFixture } from "../preview-fixture.mjs";
import { addressPage } from "../addresses/page.mjs";
import { reachedState } from "../addresses/registered.mjs";
import { browser } from "../browser-session.mjs";
import {
	startGame,
	waitForReadyTable,
} from "../../cloudforest/table/live-table.mjs";
import { PORT, VIEWS, builtAddress } from "./built-address.mjs";

const PHONE_WIDTH = 360;
const SERVICE_FRAME_RADIUS = 6;
const FOREST = "cloudforest";
const SHADOW = "rgba(0, 0, 0, 0.32) 4px 4px 0px 0px";
const RISEN_SHADOW = "rgba(0, 0, 0, 0.29) 7px 7px 0px 0px";
const FLIGHT_SHADOW = "rgba(0, 0, 0, 0.2) 16px 16px 0px 0px";
const PLAYABLE = ".seat.is-turn .hand button:has([data-playable])";
const TOLERANCE = 1;
const RIM = 0.05;
const INDEX_GAP = 3;
const PHONE_HAND_STEP = 40;
const STRIP_CLEARANCE = 1;
const MAXIMUM_COLLECT_TRADES = 24;
const COLLECT_LIST_LENGTH = 5;
const COLLECT_TRADE_SEED = 11;
const MAXIMUM_CAPTION_LINES = 2;
const LONG_CAPTION = "Application integration ".repeat(6);

const registerCardShadows = (view, current, open) => {
	test(`FR.08 a lying card and a seat plate have one shadow at ${view.width}`, async () => {
		const { tab, page } = current();
		await open(FOREST, "index.html?state=choose", view);
		for (const selector of [".seat .hand .card", ".seat .plate", ".deck .cb"]) {
			const shadow = await page.read(
				(selector) =>
					getComputedStyle(document.querySelector(selector)).boxShadow,
				selector,
			);
			assert.equal(shadow, SHADOW, selector);
		}
		assert.equal(
			await tab.js(
				"getComputedStyle(document.querySelector('.plate .portrait img')).filter",
			),
			"none",
		);
	});
	test(`FR.08 a lifted and a flying card each cast one shadow at ${view.width}`, async () => {
		const { tab, page } = current();
		await open(FOREST, "index.html?state=choose", view);
		const lifted = await page.read((selector) => {
			const control = document.querySelector(selector);
			control.focus();
			return getComputedStyle(control.firstElementChild).boxShadow;
		}, PLAYABLE);
		assert.equal(lifted, RISEN_SHADOW);
		await tab.key("Enter");
		await page.until(
			() => Boolean(document.querySelector(".in-flight .card")),
			"The card did not fly to the pile",
		);
		const flying = await tab.js(
			"getComputedStyle(document.querySelector('.in-flight .card')).boxShadow",
		);
		assert.equal(flying, FLIGHT_SHADOW);
		await page.until(
			() => !document.querySelector(".in-flight"),
			"The card did not land",
		);
		assert.equal(
			await tab.js(
				"getComputedStyle(document.querySelector('.top-card .card')).boxShadow",
			),
			SHADOW,
		);
	});
};

const registerCardSurfaces = (view, current, open) => {
	test(`FR.09 faces and backs share a rim and a radius at ${view.width}`, async () => {
		const { page } = current();
		await open(FOREST, "index.html?state=choose", view);
		const measured = await page.read(() => {
			const face = document.querySelector(".seat.is-turn .hand .card");
			const back = document.querySelector(".deck .cb");
			const field = face.querySelector(".field");
			return {
				face: getComputedStyle(face).borderRadius,
				back: getComputedStyle(back).borderRadius,
				rim: parseFloat(getComputedStyle(field).marginLeft),
				width: face.offsetWidth,
				backRim: parseFloat(getComputedStyle(back, "::before").left),
				backWidth: back.offsetWidth,
			};
		});
		assert.equal(measured.face, measured.back);
		assert.ok(
			Math.abs(measured.rim - measured.width * RIM) <= TOLERANCE,
			JSON.stringify(measured),
		);
		assert.ok(
			Math.abs(measured.backRim - measured.backWidth * RIM) <= TOLERANCE,
			JSON.stringify(measured),
		);
	});
	test(`FR.09 a special and a joker keep the shared field and index inset at ${view.width}`, async () => {
		const { page } = current();
		for (const [state, variant] of [
			["king", '.card[data-kind="king"]'],
			["joker-ready", '.card[data-kind="joker"]'],
		]) {
			await open(FOREST, "index.html?state=" + state, view);
			const measured = await page.read((selector) => {
				const card = [...document.querySelectorAll(selector)].find((element) =>
					element.checkVisibility(),
				);
				const field = card.querySelector(".field"),
					corner = card.querySelector(".corner");
				return {
					width: card.offsetWidth,
					inset: corner.offsetLeft,
					top: corner.offsetTop,
					rim: field.offsetLeft,
					rimTop: field.offsetTop,
				};
			}, variant);
			const rim = measured.width * RIM;
			const index = rim + INDEX_GAP;
			assert.ok(measured.width > 0);
			assert.ok(
				Math.abs(measured.rim - rim) <= TOLERANCE,
				JSON.stringify(measured),
			);
			assert.ok(
				Math.abs(measured.rimTop - rim) <= TOLERANCE,
				JSON.stringify(measured),
			);
			assert.ok(
				Math.abs(measured.inset - index) <= TOLERANCE,
				JSON.stringify(measured),
			);
			assert.ok(
				Math.abs(measured.top - index) <= TOLERANCE,
				JSON.stringify(measured),
			);
		}
	});
	test(`FR.09 a Collect service icon keeps the shared inset where the strip has room at ${view.width}`, async () => {
		const { page } = current();
		await open(FOREST, "index.html?game=collect&state=ready", view);
		const icons = await page.read(() =>
			[
				...document.querySelectorAll(
					".seat.is-turn .hand li:not(.gone,.drawn) .card",
				),
			].map((face) => {
				const icon = face.querySelector(".caption .ib");
				const caption = getComputedStyle(icon.parentElement);
				const style = getComputedStyle(icon);
				return {
					width: face.offsetWidth,
					frameWidth: icon.offsetWidth,
					left: parseFloat(caption.left),
					bottom: parseFloat(caption.bottom),
					padding: parseFloat(style.paddingLeft),
					radius: parseFloat(style.borderRadius),
				};
			}),
		);
		assert.ok(icons.length > 1);
		for (const [
			index,
			{ width, frameWidth, left, bottom, padding, radius },
		] of icons.entries()) {
			const inset = width * RIM + INDEX_GAP;
			const expectedLeft =
				index === icons.length - 1
					? inset
					: view.width === PHONE_WIDTH
						? Math.min(inset, PHONE_HAND_STEP - frameWidth - STRIP_CLEARANCE)
						: STRIP_CLEARANCE;
			assert.ok(
				Math.abs(left - expectedLeft) <= TOLERANCE,
				JSON.stringify({ left, expectedLeft }),
			);
			assert.ok(
				Math.abs(bottom - inset) <= TOLERANCE,
				JSON.stringify({ bottom, inset }),
			);
			assert.equal(padding, 2);
			assert.equal(radius, SERVICE_FRAME_RADIUS);
		}
	});
};

const registerCardCaption = (view, current, open) => {
	test(`FR.10 a long caption is clamped inside its card at ${view.width}`, async () => {
		const { page } = current();
		await open(FOREST, "index.html?state=choose", view);
		const measured = await page.read((longCaption) => {
			const caption = document.querySelector(
				".seat.is-turn .hand .card .caption",
			);
			const words = caption.querySelector(".caption-text") ?? caption;
			words.textContent = longCaption;
			const style = getComputedStyle(words);
			const box = words.getBoundingClientRect();
			const face = caption.closest(".card").getBoundingClientRect();
			return {
				lines: box.height / parseFloat(style.lineHeight),
				overflow: style.overflow,
				ellipsis: style.textOverflow,
				clipped: words.scrollWidth > words.clientWidth,
				left: box.left - face.left,
				right: face.right - box.right,
				bottom: face.bottom - box.bottom,
			};
		}, LONG_CAPTION);
		assert.ok(
			measured.lines > 0 && measured.lines <= MAXIMUM_CAPTION_LINES,
			JSON.stringify(measured),
		);
		assert.ok(measured.clipped);
		assert.equal(measured.overflow, "hidden");
		assert.equal(measured.ellipsis, "ellipsis");
		assert.ok(
			[measured.left, measured.right, measured.bottom].every(
				(value) => value >= -TOLERANCE,
			),
			JSON.stringify(measured),
		);
	});
};

const registerCollectArtwork = (view, current) => {
	test(`FR.11 filled and open Collect entries use their unbacked art at ${view.width}`, async () => {
		const { tab, page } = current();
		const press = async (selector) => {
			await page.until(
				(selector) => {
					const control = document.querySelector(selector);
					return (
						control?.checkVisibility() &&
						!control.disabled &&
						!control.closest("[inert]") &&
						!document.querySelector("#table[data-moving]")
					);
				},
				"Missing actionable " + selector,
				selector,
			);
			assert.ok(
				await tab.js(`(() => {
	          const control=document.querySelector(${JSON.stringify(selector)});
	          control.focus();
	          return document.activeElement===control;
	        })()`),
				selector,
			);
			await tab.key("Enter");
		};
		await startGame(tab, {
			game: "collect",
			seats: 2,
			width: view.width,
			height: view.height,
			seed: COLLECT_TRADE_SEED,
			answers: "aloud",
			length: COLLECT_LIST_LENGTH,
		});
		const mixedList =
			".collect-aim:has([data-matched]):has(li:not([data-matched]))";
		for (let turn = 0; turn < MAXIMUM_COLLECT_TRADES; turn++) {
			await waitForReadyTable(tab);
			await press(".seat.is-turn .hand .pick:enabled");
			await press("#question-window[open] .show-ans:enabled");
			await press('#question-window[open] [data-verdict-pick="right"]');
			await press('#question-window[open] [data-g-go="next"]:enabled');
			await page.until(
				() =>
					Boolean(
						document.querySelector(
							"#table:not([data-moving])[data-gstate=owing] #draw-card:not([hidden]):enabled",
						),
					),
				"The trade never left a card owing from the deck",
			);
			const before = await page.read(() => ({
				count: Number(document.querySelector(".deck-left").textContent),
				seat: document.querySelector(".seat.is-turn").dataset.p,
				cards: [
					...document.querySelectorAll(
						".seat.is-turn .hand li:not(.gone,.drawn)",
					),
				].map((card) => card.dataset.card),
			}));
			await press("#draw-card:enabled");
			await waitForReadyTable(tab);
			const after = await page.read(
				(seat) => ({
					count: Number(document.querySelector(".deck-left").textContent),
					cards: [
						...document.querySelectorAll(
							'.seat[data-p="' + seat + '"] .hand li:not(.gone,.drawn)',
						),
					].map((card) => card.dataset.card),
				}),
				before.seat,
			);
			assert.equal(after.count, before.count - 1);
			assert.equal(
				after.cards.length,
				before.cards.length + 1,
				JSON.stringify({ before, after }),
			);
			assert.ok(
				before.cards.every((card) => after.cards.includes(card)),
				JSON.stringify({ before, after }),
			);
			if (
				await page.read(
					(selector) => Boolean(document.querySelector(selector)),
					mixedList,
				)
			)
				break;
		}
		for (const entry of ["[data-matched]", ":not([data-matched])"]) {
			const appearance = await page.read(
				(list, entry) => {
					const image = document.querySelector(list + " li" + entry + " img");
					if (!image) return null;
					return {
						loaded: image.complete && image.naturalWidth > 0,
						backing: getComputedStyle(image.parentElement).backgroundColor,
						opacity: getComputedStyle(image).opacity,
						filter: getComputedStyle(image).filter,
						earned:
							getComputedStyle(image.closest("li"), "::after").content !==
							"none",
					};
				},
				mixedList,
				entry,
			);
			assert.deepEqual(
				appearance,
				{
					loaded: true,
					backing: "rgba(0, 0, 0, 0)",
					opacity: "1",
					filter: "none",
					earned: entry === "[data-matched]",
				},
				entry,
			);
		}
	});
};

const registerFamilyKeys = (view, current, open) => {
	test(`FR.26 Space presses an open reading window's action on all four sites at ${view.width}`, async () => {
		const { tab, page } = current();
		for (const [product, address, selector] of [
			["cloudsoup", "storage/index.html?dialog=about", "#about"],
			["cloudballoon", "index.html?state=home&dialog=about", "#d-about"],
			[FOREST, "index.html?dialog=about", "#about"],
			["cloudsunset", "index.html?dialog=about", "#about"],
		]) {
			await open(product, address, view);
			await tab.key(" ");
			await page.until(
				(selector) => !document.querySelector(selector).open,
				product + " did not close its window",
				selector,
			);
			await open(product, address, view);
			await tab.key("Escape");
			await page.until(
				(selector) => !document.querySelector(selector).open,
				product + " did not close its window",
				selector,
			);
		}
	});
	test(`FR.26 Escape closes Balloon's return window at ${view.width}`, async () => {
		const { tab, page } = current();
		await open("cloudballoon", "index.html?state=question&dialog=away", view);
		await tab.key("Escape");
		await page.until(
			() => !document.querySelector("#d-away").open,
			"Balloon stayed paused behind the return window",
		);
	});
	test(`FR.29 Space advances Balloon after a right, wrong or timed-out answer at ${view.width}`, async () => {
		const { tab, page } = current();
		for (const state of ["right", "wrong", "late"]) {
			await open("cloudballoon", "index.html?state=" + state, view);
			await tab.key(" ");
			await page.until(
				() => document.querySelector(".world").dataset.state === "question",
				"The next question did not open after " + state,
			);
		}
	});
	test(`FR.27 Enter wakes the owl and Space resumes the paused table at ${view.width}`, async () => {
		const { tab, page } = current();
		await open(FOREST, "index.html?state=paused", view);
		await tab.key("Enter");
		await page.until(() => {
			const art = document.querySelector('.pause-art[data-owl-mood="wake"]');
			return art?.querySelector(".pause-bubble").textContent.trim().length > 0;
		}, "The owl stayed asleep");
		assert.ok(
			await page.read(() => {
				const bubble = document.querySelector(
					'.pause-art[data-owl-mood="wake"] .pause-bubble',
				);
				const box = bubble.getBoundingClientRect();
				return (
					bubble.checkVisibility({
						visibilityProperty: true,
						opacityProperty: true,
					}) &&
					box.width > 0 &&
					box.height > 0
				);
			}),
			"The owl’s populated wake bubble is visible",
		);
		assert.equal(
			await tab.js("document.querySelector('#table').dataset.cover"),
			"paused",
		);
		await tab.key(" ");
		await page.until(
			() => !document.querySelector("#table").dataset.cover,
			"The table stayed paused",
		);
	});
};

const registerFamilyObservations = (register) => {
	let tab, page;

	const open = async (product, address, view) => {
		const preview = process.env.RULES_PREVIEW;
		const url = preview
			? new URL(product + "/" + address, preview).href
			: builtAddress(product, address);
		await page.setViewport({ ...view, mobile: view.width === VIEWS[0].width });
		await page.open(url);
		await tab.settle();
		await page.until(
			reachedState,
			url + " did not open",
			product,
			product + "/" + address,
			view.width === VIEWS[0].width,
		);
		await tab.js("document.fonts.ready.then(() => true)");
	};

	test.describe("Remaining family rules", () => {
		openPreviewFixture(
			() => browser(PORT, { steady: true }),
			(preview) => {
				tab = preview;
				page = addressPage(tab);
			},
		);
		const current = () => ({ tab, page });
		for (const view of VIEWS) register(view, current, open);
	});
};

export const registerRemainingFamilyObservations = () =>
	registerFamilyObservations((view, current, open) => {
		if (!process.env.CTALES_PLAYWRIGHT) {
			registerCardShadows(view, current, open);
			registerCardSurfaces(view, current, open);
			registerCardCaption(view, current, open);
		}
		registerCollectArtwork(view, current);
		if (!process.env.CTALES_PLAYWRIGHT) registerFamilyKeys(view, current, open);
	});

export const registerForestCardShadows = () =>
	registerFamilyObservations(registerCardShadows);

export const registerForestCardSurfaces = () =>
	registerFamilyObservations((view, current, open) => {
		registerCardSurfaces(view, current, open);
		registerCardCaption(view, current, open);
	});

export const registerFamilyShortcutObservations = () =>
	registerFamilyObservations(registerFamilyKeys);
