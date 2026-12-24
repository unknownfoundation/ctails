// Drive the built Forest table through the play, focus and saved-game contracts.
import { startPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { readSourceRecord } from "../../../../src/shared/build/source-record.mjs";
import { resolveSourceUrl } from "../../../../scripts/shared/testing/roots.mjs";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { sleep } from "../../shared/browser-session.mjs";
import { applyQuestionBinding } from "../../../../src/cloudforest/features/table/engine/questions/question-ledger.mjs";
import { findCheckpointKey } from "../../../../src/cloudforest/engine/checkpoint-keys.mjs";
import { buildTableEngine as tableEngine } from "../../../../src/cloudforest/features/table/engine/table.mjs";
import { buildReviewTable as frozenTable } from "../../../../src/cloudforest/build/review-states/table-reviews.mjs";
import { tableLayout } from "../../../../src/cloudforest/build/content/page-settings.mjs";
import {
	forest,
	ruleBook,
} from "../../../../src/cloudforest/build/content/page-data.mjs";
import { lastCardGame } from "../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import {
	isOfferReady,
	resolveSelectedOffer,
} from "../../../../src/cloudforest/engine/offer.mjs";
import { collectGame as collect } from "../../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { ladderGame as ladder } from "../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { flashGame as flash } from "../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { buildSeededRandom } from "../../../../src/shared/adapters/build-seeded-random.mjs";
import { forestWindowCases } from "./windows.mjs";
import { readForestEllipsis } from "./forest-ellipsis.mjs";
import {
	expectedSourceTargets,
	readSourceTargets,
	SOURCE_EDGE_SAMPLE,
} from "../../shared/addresses/source-targets.mjs";
import { forestControl } from "./measure-forest-control.mjs";
startPageInputs();
const GAME_TILE_COUNT = 4;
const GAME_KEY = "cloudforest.current-table-key";
const SETTINGS_KEY = "cloudforest.settings";
const QUESTION = "#question-window";
const HEADING = "#question-heading";
const TABLE = "#table";
const DESKTOP_VIEWPORT = { width: 1440, height: 900, mobile: false };
const PHONE_VIEWPORT = { width: 360, height: 740, mobile: true };
const VERDICT_TIME = 320;
const LEGACY_WARNING = 30;
const FOLD_TIME = 200;
const TURN_STAGES = [900, 520, 320, 200, 900];
const DRAW_FLIGHT = [900, 0];
const FLIGHT_SHADOW = "rgba(0, 0, 0, 0.2) 16px 16px 0px 0px";
const PEEK_WAIT = { min: 20000, max: 40000 };
const PEEK_OPEN = 120;
const PEEK_HOLD = 1600;
const TREE_GROWTH = { groups: 3, duration: 1400, step: 80 };
const WINNER_SAMPLES = [
	[0, 0, 1],
	[270, -10, 1.08],
	[500, 0, 1],
	[680, -5, 1],
	[900, 0, 1],
];
const WINNER_MOMENT = 900;
const OWL_PLATE_WIDTH = 264;
const OWL_BOARD_WORDS = readSourceRecord(
	readFileSync(resolveSourceUrl("src/cloudforest/locales/owl.mjs"), "utf8"),
).table;
const NARROW_PHONE_VIEWPORT = { ...PHONE_VIEWPORT, width: 320 };
const TABLE_STEP = 2;
const GAME_STEP = 3;
// the question window and the pause lie on the table, with the table's three buttons live above them; every other window is a native modal
const TABLE_STATE_ADDRESSES = ["?state=played", "?state=paused"];
// the pause window holds Play on, Rules and End game itself, so the table's own tools stand hidden behind its cover
const PLAY_ON = "#cover [data-go=resume]";
const PAUSED_END = "#cover [data-paused-tool=end]";
const SUITS = 4;
const SCENE_WAIT = 100;
const SWIPE = { start: 240, end: 60 };
const CREATURE_ANIMATION_MS = 600;
const CREATURE_REPEAT_PRESS_MS = 360;
const FLIGHT_CLOCK_TOLERANCE_MS = 250;
const COMPACT_CARD_TARGET = 24;
const CARD_TARGET = 44;
const VERDICT_SOURCE_TARGET = 44;
const PHONE_HAND_STEP = 40;
const KING_PHONE_CARDS = 7,
	KING_PHONE_STEPS = Array(KING_PHONE_CARDS).fill(PHONE_HAND_STEP);
const PHONE_RAIL_WIDTH = 336;
const COLLECT_HAND = 7;
const COLLECT_OPENING_HAND = 6;
const LADDER_TURN_ALLOWANCE = 3;
const COLLECT_PHONE_CARD = 96;
const COLLECT_PHONE_LANE = 336;
const CORNER_INSET = 6;
// the browser scrolls and reports sizes in whole pixels, so a box scrolled to the edge or one line high can read one pixel off
const WHOLE_PIXEL = 1;
const CEREMONY_DURATION = 5000;
const FOUR_SEATS = 4;
const MULTIPLAYER_SEATS = [2, 3, 4];
const TABLE_CONTROLS = 3;
const LADDER_HAND = 6;
const LADDER_HEIGHTS = [5, 10, 15];
const LADDER_REFILL_DEALS = [
	[1, 36102],
	[2, 36202],
];
const LADDER_DEFAULT_HEIGHT = 10;
const LADDER_WRAPPING_PROMPT_SEED = 3218976787;
const FLASH_PLATE_DEAL_SEEDS = Object.freeze({ 3: 51164642, 4: 1372040735 });
const LAST_CARD_PLATE_DEAL_SEED = 3783829580;
const LADDER_THREE_SEAT_PLATE_DEAL_SEED = 4214413870;
const CROWDED_HAND_SIZE = 12;
const KING_RECEIVER_HAND_SIZES = [10, 11, CROWDED_HAND_SIZE];
const LAST_CARD_FULL_HAND_SEED = 3677075927;
const LAST_CARD_PLATE_SEEDS = {
	2: LAST_CARD_FULL_HAND_SEED,
	4: LAST_CARD_PLATE_DEAL_SEED,
};
const LADDER_PLATE_SEEDS = {
	3: LADDER_THREE_SEAT_PLATE_DEAL_SEED,
	4: LADDER_WRAPPING_PROMPT_SEED,
};
const WRAPPING_FLASH_SEAT_NAME = "Emoji-Only Reviewer";
const LADDER_CAPTION_SAMPLE_SHARES = Object.freeze([0.1, 0.5, 0.9]);
const FLASH_BOARD_BY_SEATS = [20, 20, 30, 20];
const FLASH_SEAT_COUNTS = [1, 2, 3, 4];
const FLASH_RELOAD_SEED = 42;
const FLASH_GAME_KEY = findCheckpointKey("flash");
const SHORTEST_FLASH_ANSWER_SECONDS = Math.min(
	...ruleBook.shared.timer.choices,
);
const MILLISECONDS_PER_SECOND = 1000;
const SHORTEST_FLASH_ANSWER_MS =
	SHORTEST_FLASH_ANSWER_SECONDS * MILLISECONDS_PER_SECOND;
const SHORTEST_LADDER_HEIGHT = 5;
const BOARD_CASE_SEATS = [2, 4];
const TABLE_VIEWPORTS = [PHONE_VIEWPORT, DESKTOP_VIEWPORT];
const REMAINING =
	/\b\d[\d,]*\s+(?:questions?|cards?|games?)\s+(?:left|remaining)\b/i;
const REMOVED_INSTRUCTIONS =
	/Pick one, then confirm\.|Back again|See the ladders|One card for all\.|Each writes a letter|This round/;
const move = (type) => QUESTION + " [data-game-go=" + type + "]";

const visibleWords = (selector, { step, phase } = {}) => {
	const read = (element) => {
		if (element.nodeType === Node.TEXT_NODE) return element.textContent;
		if (element.matches("[hidden], script, style, svg, .visually-hidden"))
			return "";
		if (step && element.dataset.pageOf && element.dataset.pageOf !== step)
			return "";
		if (
			phase &&
			element.dataset.in &&
			!element.dataset.in.split(" ").includes(phase)
		)
			return "";
		return [...element.childNodes].map(read).join(" ");
	};
	return read(document.querySelector(selector));
};
const settledHands = async () => {
	await document.fonts.ready;
	await new Promise((resolve) => requestAnimationFrame(resolve));
	const hands = [...document.querySelectorAll(".hand")];
	await Promise.all(
		hands
			.flatMap((hand) => hand.getAnimations({ subtree: true }))
			.map((animation) => animation.finished.catch(() => {})),
	);
};

// A table slot lies inside the table; on a desktop the whole table is one screen, on a phone the first screen holds the
// title, the tools, the centre and the acting seat, and the waiting seats and creatures follow below it. Where the centre is a board of
// cards longer than the screen (Flash's twenty cards on a phone), the first screen holds the title, the tools and the top of the board, the
// rest of the page follows below it, and a card is a target where the screen holds it.
const measureTableSlots = (
	target,
	handTarget,
	cornerInset,
	rounding,
	isWholeTableInScreen,
	isBoardLongerThanScreen,
	readEllipsis,
) => {
	const table = document.querySelector("#table");
	const box = (element) => element.getBoundingClientRect();
	const visible = (element) =>
		element.checkVisibility({ visibilityProperty: true });
	const bar = document.querySelector(".fam").getBoundingClientRect();
	// The middle is its objects (the deck, the pile, the lantern with its clock, the pile's rule line and a game's board), not the layer that holds
	// them, and a hand is its cards as well as its lane: a card of a hand lying over the deck, the pile or the lantern is an overlap, as a plate
	// over a card is (the cards of one hand overlap by design and are not read against one another). A narrow table's hand is a row that scrolls, whose
	// cards out of sight lie outside the table by design, so its cards are read on the wide table only.
	const stencil =
		"#table :is(.title,.tools,.heap .deck,.heap .pile,.heap .timer,.heap .rule,.centre > .game-panel,.plate,.hand,.earned-cards,.critter)";
	const isWideTable =
		getComputedStyle(document.querySelector("#table .centre")).position ===
		"absolute";
	// a card of a row that scrolls, out of sight beyond its lane, is not on the table
	const isInSight = (element) => {
		const hand = element.closest(".hand[data-hand-scroll]");
		if (!hand || !element.matches(".card")) return true;
		const card = box(element),
			lane = box(hand);
		return (
			card.left >= lane.left - rounding && card.right <= lane.right + rounding
		);
	};
	const slots = [
		...document.querySelectorAll(
			stencil + (isWideTable ? ", #table .hand li .card" : ""),
		),
	]
		.filter(visible)
		.filter(isInSight);
	const name = (element) =>
		element.className + (element.closest(".seat")?.dataset.seat ?? "");
	const tableBox = box(table);
	const isInFirstScreen = (element) =>
		isWholeTableInScreen ||
		element.matches(".title,.tools") ||
		(!isBoardLongerThanScreen && element.closest(".centre,.seat.is-turn"));
	const clipped = slots.flatMap((element) => {
		const bounds = box(element);
		const bottom = isInFirstScreen(element) ? innerHeight : tableBox.bottom;
		return bounds.left < tableBox.left - rounding ||
			bounds.right > tableBox.right + rounding ||
			bounds.top < bar.bottom - rounding ||
			bounds.bottom > bottom + rounding
			? [{ name: name(element), box: bounds.toJSON(), bottom }]
			: [];
	});
	const hitPoints = (bounds) => {
		const x = bounds.left + bounds.width / 2,
			y = bounds.top + bounds.height / 2;
		const left = bounds.left + cornerInset,
			right = bounds.right - cornerInset,
			top = bounds.top + cornerInset,
			bottom = bounds.bottom - cornerInset;
		return [
			[x, y],
			[left, top],
			[right, top],
			[left, bottom],
			[right, bottom],
		];
	};
	const isTextCut = (plate) => {
		const control = plate.querySelector(".hand-toggle");
		const controlBox = control && visible(control) ? box(control) : null;
		const slot = box(plate);
		return [...plate.querySelectorAll(".who b,.stand .score-pair,.hand-count")]
			.filter(visible)
			.some((text) => {
				const range = document.createRange();
				range.selectNodeContents(text);
				const ellipsis = readEllipsis(text);
				const [first, ...rest] = ellipsis?.name
					? [box(text)]
					: range.getClientRects();
				return (
					!first ||
					[first, ...rest].some(
						(line) =>
							line.left < slot.left - rounding ||
							line.right > slot.right + rounding ||
							(text.matches(".who b") &&
								Math.abs(line.top - first.top) > rounding) ||
							(controlBox &&
								Math.min(line.right, controlBox.right) >
									Math.max(line.left, controlBox.left) &&
								Math.min(line.bottom, controlBox.bottom) >
									Math.max(line.top, controlBox.top)),
					)
				);
			});
	};
	const cut = slots
		.filter((element) => element.matches(".plate") && isTextCut(element))
		.map(name);
	const isInside = (inner, outer) =>
		inner.left >= outer.left - rounding &&
		inner.right <= outer.right + rounding &&
		inner.top >= outer.top - rounding &&
		inner.bottom <= outer.bottom + rounding;
	const linesOf = (element) => {
		const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
		const lines = [];
		for (let node = texts.nextNode(); node; node = texts.nextNode()) {
			const text = node.parentElement;
			const style = getComputedStyle(text);
			if (
				!node.data.trim() ||
				text.closest("svg") ||
				!visible(text) ||
				style.clipPath === "inset(50%)"
			)
				continue;
			const range = document.createRange();
			range.selectNodeContents(node);
			const fragments = [...range.getClientRects()];
			if (
				text.matches(".caption-text") &&
				style.overflow === "hidden" &&
				(Number(style.webkitLineClamp) > 0 || readEllipsis(text)?.name)
			) {
				const bounds = box(text);
				lines.push(
					...fragments
						.filter((fragment) => fragment.bottom <= bounds.bottom + rounding)
						.map((fragment) =>
							style.textOverflow === "ellipsis"
								? {
										left: Math.max(fragment.left, bounds.left),
										right: Math.min(fragment.right, bounds.right),
										top: fragment.top,
										bottom: fragment.bottom,
									}
								: fragment,
						),
				);
			} else lines.push(...fragments);
		}
		return lines;
	};
	const isCardCut = (card) => {
		const field = box(card.querySelector(".field"));
		const fieldLabel = card.querySelector(".field > :not(svg)");
		if (
			fieldLabel &&
			!linesOf(fieldLabel).every((line) => isInside(line, field))
		)
			return true;
		const caption = card.querySelector(".caption");
		if (!caption || !visible(caption)) return false;
		const captionBox = box(caption);
		const icon = caption.querySelector(".icon-backing");
		return (
			(Math.min(field.right, captionBox.right) >
				Math.max(field.left, captionBox.left) &&
				Math.min(field.bottom, captionBox.bottom) >
					Math.max(field.top, captionBox.top)) ||
			!linesOf(caption).every((line) => isInside(line, captionBox)) ||
			(Boolean(icon) && (!visible(icon) || !isInside(box(icon), captionBox)))
		);
	};
	// a waiting hand's cards are tilted and scaled, which turns every inner rectangle into the box that holds it: a card's rows are read upright
	const tilted = [...table.querySelectorAll(".hand > li")].filter(
		(li) =>
			getComputedStyle(li).rotate !== "none" ||
			getComputedStyle(li).scale !== "none",
	);
	for (const li of tilted) {
		li.style.transition = "none";
		li.style.rotate = "none";
		li.style.scale = "none";
	}
	const cardsCut = [...table.querySelectorAll(".hand .card,.pile .card")]
		.filter((card) => visible(card) && isCardCut(card))
		.map((card) => card.dataset.id);
	for (const li of tilted) {
		li.style.removeProperty("transition");
		li.style.removeProperty("rotate");
		li.style.removeProperty("scale");
	}
	const opacityOf = (element) => {
		let product = 1;
		for (let node = element; node && node !== table; node = node.parentElement)
			product *= Number(getComputedStyle(node).opacity);
		return product;
	};
	const seeThrough = slots
		.filter(
			(element) =>
				element.matches(".plate,.hand,.earned-cards") && opacityOf(element) < 1,
		)
		.map(name);
	const isPartOfOther = (first, second) =>
		first.contains(second) ||
		second.contains(first) ||
		(Boolean(first.closest(".hand")) &&
			first.closest(".hand") === second.closest(".hand"));
	const overlaps = slots.flatMap((first, index) =>
		slots.slice(index + 1).flatMap((second) => {
			if (isPartOfOther(first, second)) return [];
			const a = box(first),
				b = box(second);
			return Math.min(a.right, b.right) > Math.max(a.left, b.left) &&
				Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top)
				? [[name(first), name(second)]]
				: [];
		}),
	);
	const hand = table.querySelector(".seat.is-turn .hand");
	const controls = hand
		? [...hand.querySelectorAll("button:has([data-playable])")]
		: [];
	const scroll = hand?.scrollLeft;
	const pageTop = window.scrollY;
	const misses = controls.flatMap((control, index) => {
		const slot = box(hand);
		control.scrollIntoView({
			block: "nearest",
			inline: "nearest",
			behavior: "instant",
		});
		const before = box(control);
		hand.scrollTo({
			left:
				hand.scrollLeft +
				before.left -
				slot.left -
				(slot.width - before.width) / 2,
			behavior: "instant",
		});
		const bounds = box(control);
		const left = Math.max(bounds.left, slot.left, 0),
			top = Math.max(bounds.top, slot.top, bar.bottom);
		// an open row's cards overlap by a small step, each over the one before it: a press lands on the part of a card in sight, which ends where the next begins
		const nextCard = control
			.closest("li")
			?.nextElementSibling?.querySelector(".card");
		const right = Math.min(
			bounds.right,
			nextCard ? box(nextCard).left : Infinity,
			slot.left + hand.clientWidth,
			innerWidth,
		);
		const bottom = Math.min(
			bounds.bottom,
			slot.top + hand.clientHeight,
			innerHeight,
		);
		if (right - left < handTarget - rounding || bottom - top < target)
			return [{ index, width: right - left, height: bottom - top }];
		const x = (left + right) / 2,
			y = (top + bottom) / 2,
			inset = handTarget / 2 - 1;
		const points = [
			[x, y],
			[x - inset, y - inset],
			[x + inset, y - inset],
			[x - inset, y + inset],
			[x + inset, y + inset],
		];
		const covered = points.filter(
			([pointX, pointY]) =>
				!control.contains(document.elementFromPoint(pointX, pointY)),
		);
		return covered.length ? [{ index, covered }] : [];
	});
	if (hand) hand.scrollLeft = scroll;
	window.scrollTo({ top: pageTop, behavior: "instant" });
	const centreTargets = [
		...table.querySelectorAll(".centre button,.tools :is(button,a[href])"),
	].filter(
		(button) =>
			visible(button) &&
			!button.disabled &&
			(!isBoardLongerThanScreen || box(button).bottom <= innerHeight),
	);
	const cardPoints = (bounds) => {
		const x = bounds.left + bounds.width / 2,
			y = bounds.top + bounds.height / 2,
			inset = target / 2 - 1;
		return [
			[x, y],
			[x - inset, y - inset],
			[x + inset, y - inset],
			[x - inset, y + inset],
			[x + inset, y + inset],
		];
	};
	const blocked = centreTargets
		.filter((control) => {
			const bounds = box(control);
			return (
				Math.min(bounds.width, bounds.height) < target ||
				!(
					control.matches(".pick") ? cardPoints(bounds) : hitPoints(bounds)
				).every(([px, py]) =>
					control.contains(document.elementFromPoint(px, py)),
				)
			);
		})
		.map((control) => control.id || control.dataset.move);
	return {
		clipped,
		overlaps,
		misses,
		blocked,
		cut,
		cardsCut,
		seeThrough,
		cards: controls.length,
		faces: hand?.children.length ?? 0,
		plates: slots.filter((node) => node.matches(".plate")).length,
		centre: slots.some((node) =>
			node.matches(".heap .deck,.heap .timer,.centre > .game-panel"),
		),
		current: table.querySelectorAll(".seat[aria-current=true]").length,
		flights: table.querySelectorAll(".dealing-card").length,
		horizontal: document.documentElement.scrollWidth - innerWidth,
	};
};

const forestPage = (page, built) => {
	const { read, until, clean } = page;
	const waitForStartup = async (setupPage) => {
		await until(
			(setupPage) =>
				!document.documentElement.hasAttribute("data-opening-table") &&
				(!setupPage ||
					document.querySelector("#set:not([hidden])")?.dataset.page ===
						setupPage),
			"Forest startup did not settle",
			setupPage,
		);
		assert.equal(
			await read(
				() =>
					!document.querySelector(".page-notice[data-kind=error]:popover-open"),
			),
			true,
			"Forest showed a part error",
		);
	};
	const open = async (query = "", { file = "index.html", storage } = {}) => {
		await page.open(pathToFileURL(join(built, file)).href + query, storage);
		if (file !== "index.html") return;
		const params = new URLSearchParams(query);
		const step = Number(params.get("step"));
		const game = params.get("game");
		const unknownGame = game && !Object.hasOwn(ruleBook.games, game);
		const setupPage =
			step > 1 && !unknownGame ? String(Math.min(2, step - 1)) : null;
		await waitForStartup(setupPage);
	};
	const reload = async () => {
		await page.reload();
		await waitForStartup(null);
	};
	const active = async (selector) => {
		const element = await read(forestControl, selector, "read");
		assert.ok(element, "Expected an active " + selector);
		return element;
	};
	const click = async (selector) => {
		await until(
			forestControl,
			"Expected an enabled " + selector,
			selector,
			"click",
		);
	};
	const focus = async (selector) => {
		await until(
			forestControl,
			"Expected to focus " + selector,
			selector,
			"focus",
		);
	};
	const press = async (selector, ready, ...args) => {
		await focus(selector);
		await click(selector);
		await until(ready, "No successor for " + selector, ...args);
	};
	const endWith = async (selector) => {
		await focus(selector);
		await click(selector);
		await page.untilNavigation(
			"document.activeElement?.id==='setup-heading'",
			"End game did not focus Choose a game",
		);
	};
	const endFromPause = () => endWith(PAUSED_END);
	const leaveFromConfirmation = () => endWith("#leave .leave-button");
	return {
		open,
		reload,
		read,
		until,
		clean,
		endFromPause,
		leaveFromConfirmation,
		expectConsoleError: page.expectConsoleError,
		setScripts: page.setScripts,
		pointer: page.pointer,
		key: page.key,
		active,
		click,
		focus,
		press,
		words: (selector, options = {}) => read(visibleWords, selector, options),
	};
};

const readSaved = async (page) => {
	return page.read(
		(key) => JSON.parse(localStorage.getItem(localStorage.getItem(key))),
		GAME_KEY,
	);
};
const startPublicGame = async (
	page,
	game,
	seats,
	{ firstSeatName, hideCaptions = false, expectSaved = true } = {},
) => {
	await page.click(".game-open[data-game=" + game + "]");
	await page.click('#set input[name=seats][value="' + seats + '"]');
	if (firstSeatName)
		await page.read((name) => {
			const field = document.querySelector("#player-name-1");
			field.value = name;
			field.dispatchEvent(new Event("input", { bubbles: true }));
		}, firstSeatName);
	await page.click('#set[data-page="1"] .set-next');
	if (hideCaptions) await page.click("#set input[name=captions][value=off]");
	await page.press(
		"#start",
		forestControl,
		"#table .seat[aria-current=true]",
		"read",
	);
	const position = await readSaved(page);
	if (expectSaved) assert.ok(position, "the public game was stored");
	return position;
};

const waitForRestoredQuestion = async (page, saved) => {
	const readRestore = (key) => {
		const pointer = localStorage.getItem(key);
		const stored = JSON.parse(localStorage.getItem(pointer));
		return {
			pointer,
			tableId: stored?.tableId,
			revision: stored?.revision,
			screen: document.querySelector("main").dataset.screen,
			cover: document.querySelector("#table").dataset.cover,
			opening: document.documentElement.hasAttribute("data-opening-table"),
			notice: document.querySelector(".page-notice:popover-open")?.innerText,
		};
	};
	try {
		await page.until(
			(read, key, tableId) => {
				const state = read(key);
				return (
					state.tableId === tableId &&
					state.screen === "play" &&
					state.cover === "paused"
				);
			},
			"The saved question did not return behind Pause",
			readRestore,
			GAME_KEY,
			saved.tableId,
		);
	} catch (error) {
		throw new Error(
			error.message +
				" " +
				JSON.stringify(await page.read(readRestore, GAME_KEY)),
			{ cause: error },
		);
	}
};

const savedTableStorage = (table) => {
	const key = findCheckpointKey(table.game);
	return { [GAME_KEY]: key, [key]: { ...table, savedAt: Date.now() } };
};

const restore = async (page, table) => {
	await page.open("", { storage: savedTableStorage(table) });
	assert.equal((await page.active(TABLE)).dataset.cover, "paused");
	await page.press(
		PLAY_ON,
		() => !document.querySelector("#table").dataset.cover,
	);
};

const assertFocus = async (page, selector) => {
	assert.ok(
		await page.read(
			(selector) => document.activeElement === document.querySelector(selector),
			selector,
		),
		"Expected focus at " + selector,
	);
};
const shownWaitingHand = (selector) => {
	const seat = document.querySelector(selector);
	return (
		seat.querySelector(".hand-toggle").getAttribute("aria-expanded") ===
			"true" && seat.querySelector(".hand").checkVisibility()
	);
};
const exists = (selector) => Boolean(document.querySelector(selector));
const hidden = (selector) =>
	document.querySelector(selector)?.matches("[hidden],dialog:not([open])") ===
	true;
const shown = (selector) => document.querySelector(selector)?.hidden === false;
const enabled = (selector) =>
	document.querySelector(selector)?.disabled === false;
const pressed = (selector) =>
	document.querySelector(selector)?.getAttribute("aria-pressed") === "true";

const _nextHandOrPlaces = (hand, key) => {
	return document.querySelector("main").dataset.screen === "end"
		? Boolean(document.querySelector("#end .end-seat-score"))
		: document.querySelector("#question-window").hidden &&
				Boolean(
					localStorage.getItem(key) &&
						document.querySelector(hand)?.closest("ul").inert === false,
				);
};

// a seat with no card to play sees the deck lit and takes its card by pressing it
const nextHandOrDeck = (hand, key) => {
	return document.querySelector("main").dataset.screen === "end"
		? Boolean(document.querySelector("#end .end-seat-score"))
		: document.querySelector("#question-window").hidden &&
				Boolean(localStorage.getItem(key)) &&
				(document.querySelector("#draw-card")?.hidden === false ||
					document.querySelector(hand)?.closest("ul").inert === false);
};
const engines = { "last-card": lastCardGame, collect, ladder, flash };

const forestEngine = (game) => {
	return tableEngine({
		game: engines[game],
		rule: ruleBook.games[game],
		shared: ruleBook.shared,
		cards: forest.cards,
		areaOrder: forest.parts.map((part) => part.id),
		seeded: buildSeededRandom,
		fingerprint: forest.fingerprint,
	});
};

export const finalEnginePosition = (before, action) => {
	const engine = forestEngine(before.game);
	const { table } = engine.applyTableAction(before, {
		...action,
		tableId: before.tableId,
		revision: before.revision,
		now: before.runningSince ?? 0,
	});
	assert.equal(
		table.revision,
		before.revision + 1,
		"the engine accepted the last press",
	);
	assert.ok(table.report, "the last press ends the engine table");
	return table;
};

const assertEnding = async (page, before, action, names) => {
	const table = finalEnginePosition(before, action);
	const actual = await page.read(() => ({
		seats: [...document.querySelectorAll("#end .end-seat")].map((row) => ({
			id: row.dataset.seat,
			place: Number(row.dataset.place),
			animal: row.dataset.animal,
			name: row.querySelector(".end-seat-name").textContent,
			score: Number(row.dataset.score),
			right: Number(row.dataset.right),
		})),
		scores: [...document.querySelectorAll("#end .end-seat-score")].map(
			(row) => row.textContent,
		),
		rights: [...document.querySelectorAll("#end .end-seat-right")].map(
			(row) => row.textContent,
		),
		misses: [...document.querySelectorAll("#end .end-miss")].map((row) => ({
			id: row.dataset.card,
			seat: row.dataset.seat,
		})),
	}));
	assert.deepEqual(
		actual.seats,
		table.report.places.map(({ seat, place, keys }) => ({
			id: seat,
			place,
			animal: table.seats.find((row) => row.id === seat).animals[0],
			name: names[seat],
			score: keys[0],
			right: table.results.filter(
				(row) => row.seat === seat && row.outcome === "right",
			).length,
		})),
	);
	for (const [index, row] of actual.seats.entries()) {
		assert.ok(
			actual.scores[index].split(" ").includes(String(row.score)),
			actual.scores[index],
		);
		assert.equal(actual.rights[index], row.right + " right");
	}
	assert.deepEqual(
		actual.misses,
		table.report.misses.map(({ id, seat }) => ({ id, seat })),
	);
};

const readNames = async (page, table) => {
	return page.read(
		(ids) =>
			Object.fromEntries(
				ids.map((id) => [
					id,
					document.querySelector('.seat[data-seat="' + id + '"] .who b')
						.textContent,
				]),
			),
		table.seats.map((seat) => seat.id),
	);
};

export const forestCases = (tab, { root, built, browserTab }) => {
	const page = forestPage(tab, built);
	const cases = [];
	const testAtViews = (name, views, run, { prepare } = {}) => {
		const steps = views.map((view, index) => ({
			view,
			async run(prepared) {
				const context = index === 0 && prepare ? await prepare() : prepared;
				await run(view, context);
				return context;
			},
		}));
		cases.push({ name, steps, keepsStepsTogether: Boolean(prepare) });
	};
	const test = (name, run) => {
		testAtViews(name, [PHONE_VIEWPORT], run);
	};

	testAtViews(
		"T.11 a pointer or Enter on a focused suit key immediately closes the picker",
		TABLE_VIEWPORTS,
		async () => {
			const chosen = '.suits button[data-suit="acorn"]';
			const finished = () => {
				const table = document.querySelector("#table");
				const sign = table.querySelector(
					'.top-card :is(.follow-mark .suit-sign,.corner .sign)[data-suit="acorn"]',
				);
				const canMove = table.querySelector(
					".seat.is-turn .hand .pick:enabled,#draw-card:not([hidden]):enabled",
				);
				return (
					!table.querySelector(".name-suit").checkVisibility() &&
					Boolean(sign && canMove) &&
					["choose", "owing"].includes(table.dataset.state)
				);
			};
			await page.open("?state=suit");
			await page.pointer(chosen);
			await page.until(finished, "the pointer did not commit the suit");
			await page.open("?state=suit");
			await page.focus(chosen);
			await page.key("Enter");
			await page.until(finished, "Enter did not commit the suit");
		},
	);

	testAtViews(
		"T.17 T.18 T.19 the owl wakes, keeps its place and yields to Space or a table tap",
		TABLE_VIEWPORTS,
		async () => {
			const isPaused = () =>
				document.querySelector("#table").dataset.cover === "paused";
			const isPlaying = () => !document.querySelector("#table").dataset.cover;
			const line = () =>
				document.querySelector('.pause-art[data-owl-mood="wake"] .pause-bubble')
					?.textContent;
			await page.open("?state=paused");
			const heading = await page.read(() =>
				document
					.querySelector("#cover-heading")
					.getBoundingClientRect()
					.toJSON(),
			);
			await page.pointer(".pause-owl");
			const first = await page.until(line, "the owl did not wake when pressed");
			const bubble = await page.read(() => {
				const box = (selector) =>
					document.querySelector(selector).getBoundingClientRect();
				return {
					left: box(".pause-bubble").left,
					owlRight: box(".pause-owl").right,
					heading: box("#cover-heading").toJSON(),
				};
			});
			assert.ok(
				bubble.left > bubble.owlRight,
				"the bubble must be on the owl’s right",
			);
			assert.deepEqual(
				bubble.heading,
				heading,
				"showing the bubble must leave the heading in place",
			);
			await page.focus(".pause-owl");
			await page.key("Enter");
			await page.until(
				(before) =>
					document.querySelector(".pause-bubble").textContent !== before,
				"Enter must choose a different line",
				first,
			);
			assert.ok(await page.read(isPaused));
			await page.key(" ");
			await page.until(isPlaying, "Space on the owl must play on");
			await page.open("?state=paused");
			await page.read(() => document.querySelector(".pause-art").click());
			assert.ok(
				await page.read(isPaused),
				"a tap in the clear ground must keep the pause",
			);
			await page.read(() => document.querySelector("#cover").click());
			await page.until(isPlaying, "a tap on the cover must play on");
		},
	);

	testAtViews(
		"F01 T.22 End game preserves the table on the first press and keeps the typed name after ending",
		TABLE_VIEWPORTS,
		async () => {
			await page.open();
			const name = "Night Tester";
			const before = await startPublicGame(page, "last-card", 2, {
				firstSeatName: name,
				hideCaptions: true,
			});
			const settings = () =>
				page.read((key) => JSON.parse(localStorage.getItem(key)), SETTINGS_KEY);
			const original = await settings();
			await page.press("#over", () => document.querySelector("#leave").open);
			assert.equal((await readSaved(page)).tableId, before.tableId);
			assert.deepEqual((await settings()).table, original.table);
			await page.leaveFromConfirmation();
			assert.equal(await readSaved(page), null);
			assert.equal(
				await page.read(
					(key) => localStorage.getItem(key),
					findCheckpointKey(before.game),
				),
				null,
			);
			assert.equal((await settings()).table, null);
			assert.equal((await settings()).names[0], name);
			await page.reload();
			await page.press(".game-open[data-game=ladder]", () =>
				Boolean(
					document.querySelector('#set[open][data-game=ladder][data-page="1"]'),
				),
			);
			assert.equal(
				await page.read(() => document.querySelector("#player-name-1").value),
				name,
			);
			assert.equal(
				await page.read(() => document.querySelector("#set").dataset.game),
				"ladder",
			);
		},
	);

	testAtViews(
		"an old abandon address opens its game paused without writing the live checkpoint",
		TABLE_VIEWPORTS,
		async () => {
			await page.open();
			const saved = await startPublicGame(page, "last-card", 2);
			const key = findCheckpointKey(saved.game);
			for (const game of ["last-card", "collect", "ladder", "flash"]) {
				const prefix = game === "last-card" ? "" : "game=" + game + "&";
				await page.open("?" + prefix + "state=abandon", {
					storage:
						game === "last-card" ? { [GAME_KEY]: key, [key]: saved } : null,
				});
				assert.deepEqual(
					await page.read(() => [
						location.search,
						document.querySelector("#table").dataset.engine,
						document.querySelector("#table").dataset.cover,
						document.activeElement.id,
						Boolean(document.querySelector("#leave[open],dialog:modal")),
					]),
					[
						"?" + prefix + "state=paused",
						game,
						"paused",
						"cover-heading",
						false,
					],
				);
				assert.deepEqual(await readSaved(page), saved);
			}
			await page.endFromPause();
			assert.equal(await page.read(() => location.search), "?screen=setup");
			assert.deepEqual(await readSaved(page), saved);
		},
	);

	testAtViews(
		"a legacy v18 checkpoint keeps its picked question and answer balance through one Play on",
		TABLE_VIEWPORTS,
		async () => {
			await page.open();
			await startPublicGame(page, "ladder", 2);
			await page.press(".hand button[data-move]", shown, QUESTION);
			const firstChoice = "#question-window .choice-item button";
			await page.press(firstChoice, () =>
				Boolean(
					document.querySelector(
						"#question-window .choice-item button[aria-checked=true]",
					),
				),
			);
			const picked = await readSaved(page);
			assert.equal(picked.question.picks.length, 1);
			const key = findCheckpointKey(picked.game);
			const checkpoint = {
				...picked,
				covers: ["leave"],
				answerLeftMs: 29_000,
				signalsSent: [LEGACY_WARNING],
			};
			await page.open("", { storage: { [GAME_KEY]: key, [key]: checkpoint } });
			await waitForRestoredQuestion(page, checkpoint);
			assert.deepEqual(await readSaved(page), checkpoint);
			await page.press(
				PLAY_ON,
				() => document.querySelector("#question-window").open,
			);
			const resumed = await readSaved(page);
			assert.deepEqual(resumed.question, picked.question);
			assert.deepEqual(resumed.zones, picked.zones);
			assert.equal(resumed.answerLeftMs, 29_000);
			assert.deepEqual(resumed.signalsSent, [LEGACY_WARNING]);
			assert.deepEqual(resumed.covers, []);
		},
	);

	testAtViews(
		"a refused pointer removal opens Choose a game with its store notice and keeps the durable save",
		TABLE_VIEWPORTS,
		async () => {
			await page.open();
			const first = await startPublicGame(page, "flash", 2);
			await page.press(
				"#pause",
				() => document.querySelector("#table").dataset.cover === "paused",
			);
			await page.read((key) => {
				const removeItem = Storage.prototype.removeItem;
				Storage.prototype.removeItem = {
					removeItem(name) {
						if (name === key)
							throw new DOMException(
								"Pointer removal refused",
								"SecurityError",
							);
						return removeItem.call(this, name);
					},
				}.removeItem;
			}, GAME_KEY);
			await page.endFromPause();
			const notice = await page.active(
				".page-notice:popover-open .notice-words",
			);
			assert.equal(
				notice.text,
				"This browser won’t keep your game if you leave the page.",
			);
			assert.equal((await readSaved(page)).tableId, first.tableId);
			assert.equal(
				await page.read(() => document.querySelector("main").dataset.screen),
				"setup",
			);
		},
	);

	for (const state of ["choose", "king"])
		testAtViews(
			"F02 F08 T.09 ?state=" +
				state +
				" transfers one card per press after the question folds",
			TABLE_VIEWPORTS,
			async ({ mobile }) => {
				const first = ".seat.is-turn button.pick:has([data-playable])";
				const next = move("next");
				await page.open("?state=" + state);
				await page.read(() => {
					const original = Element.prototype.animate;
					const light = document.querySelector(".turn-light");
					const table = document.querySelector("#table");
					const pools = document.querySelector(".action-lights");
					const lightColour = getComputedStyle(
						document.querySelector(".glow"),
					).backgroundColor;
					const readLight = () => ({
						actor: table.querySelector(".seat.is-turn")?.dataset.seat,
						hand: getComputedStyle(light).backgroundColor === lightColour,
						deck: [...pools.querySelectorAll('[data-key="deck"]')].some(
							(pool) => getComputedStyle(pool).backgroundColor === lightColour,
						),
					});
					const trace = { motions: [], fades: [], initial: readLight() };
					window.turnTrace = trace;
					window.readTurnLight = readLight;
					table.addEventListener("transitionrun", (event) => {
						if (
							event.target.matches(".turn-light,.action-light") &&
							event.propertyName === "opacity"
						) {
							trace.fades.push(event.propertyName);
						}
					});
					Element.prototype.animate = {
						animate(...args) {
							const motion = original.apply(this, args);
							if (
								this.matches(".turn-light,.action-light") &&
								(Array.isArray(args[0]) ? args[0] : [args[0]]).some((frame) =>
									Object.hasOwn(frame, "opacity"),
								)
							) {
								trace.fades.push("opacity");
							}
							if (
								!this.matches(
									".top-card.in-flight,.dealing-card,#question-window,#question-window .question-body",
								)
							)
								return motion;
							const row = {
								at: performance.now(),
								window: document.querySelector("#question-window").open,
								target: this.className,
								duration: motion.effect.getTiming().duration,
								delay: motion.effect.getTiming().delay,
								easing: motion.effect.getTiming().easing,
								shadow: getComputedStyle(this.querySelector(".card") ?? this)
									.boxShadow,
								size: [this.offsetWidth, this.offsetHeight],
								light: readLight(),
								keys: [...new Set(args[0].flatMap(Object.keys))].filter(
									(key) => key !== "offset",
								),
							};
							trace.motions.push(row);
							if (this.matches(".dealing-card")) {
								row.lightWhileMoving = [row.light];
								const sample = () => {
									if (motion.playState !== "running") return;
									row.lightWhileMoving.push(readLight());
									requestAnimationFrame(sample);
								};
								requestAnimationFrame(sample);
							}
							motion.finished.then(() => {
								row.end = performance.now();
							});
							return motion;
						},
					}.animate;
				});
				if (state === "choose") {
					await page.focus(first);
					await page.key("Enter");
					await page.until(
						shown,
						"?state=choose did not open a question",
						QUESTION,
					);
					const question = await page.read(() => {
						const panel = document.querySelector(".question-panel");
						const choices = [...panel.querySelectorAll(".choice-item button")];
						const pair = panel.querySelector(
							'[data-label="question.pickCount"]',
						);
						return { count: choices.length, required: pair ? 2 : 1 };
					});
					assert.ok(question.count >= 2);
					for (let pick = 1; pick <= question.required; pick++) {
						await page.click(
							QUESTION + " .choice-item:nth-child(" + pick + ") button",
						);
					}
					await page.until(
						enabled,
						"the needed picks enable Choose",
						QUESTION + " .confirm",
					);
					await page.press(QUESTION + " .confirm", exists, next);
					assert.equal((await page.active(TABLE)).dataset.verdict, "wrong");
					await page.until(
						(duration) =>
							window.turnTrace.motions.some(
								(row) =>
									row.duration === duration &&
									row.end &&
									row.target === "question-body",
							),
						"The verdict fade did not finish",
						VERDICT_TIME,
					);
				}
				await page.read(() => {
					window.turnTrace.continueAt = performance.now();
				});
				await page.press(
					next,
					() => !document.querySelector("#question-window").open,
				);
				const count = state === "king" ? 2 : 1;
				const owing = await page.until(
					() =>
						!document.querySelector("#table[data-moving]") &&
						window.readTurnLight(),
					"The question did not leave the owed deck press",
				);
				assert.deepEqual(
					await page.read(() =>
						window.turnTrace.motions.filter(
							(row) => row.target === "dealing-card",
						),
					),
					[],
				);
				for (let press = 1; press <= count; press++) {
					await page.press(
						"#draw-card",
						(n) =>
							window.turnTrace.motions.filter(
								(row) => row.target === "dealing-card" && row.end,
							).length === n,
						press,
					);
				}
				const nextLight = await page.until(
					() =>
						!document.querySelector("#table[data-moving]") &&
						window.readTurnLight(),
					"The last transfer did not settle",
				);
				const trace = await page.read(() => window.turnTrace);
				const draws = trace.motions.filter(
					(row) => row.target === "dealing-card",
				);
				const fold = trace.motions.find((row) => row.duration === FOLD_TIME);
				assert.ok(
					fold?.end >= trace.continueAt,
					"The question must fold after Continue",
				);
				assert.ok(
					draws.every(
						(row) =>
							!row.window &&
							row.at >= fold.end &&
							row.shadow === FLIGHT_SHADOW &&
							row.size.every((length) => length > 0) &&
							row.easing === "cubic-bezier(0.16, 1, 0.3, 1)" &&
							row.keys.every((key) => ["opacity", "transform"].includes(key)),
					),
					"The transfer must start after the question folds " +
						JSON.stringify(trace),
				);
				assert.equal(draws.length, count);
				assert.deepEqual(
					draws.map((row) => [row.duration, row.delay]),
					Array(count).fill(DRAW_FLIGHT),
				);
				assert.ok(
					draws.every((row, i) => i === 0 || row.at >= draws[i - 1].end),
					"each separate press starts a new flight",
				);
				assert.ok(
					owing.deck && !owing.hand,
					"only the owed deck press is lit between the fold and the draw",
				);
				assert.ok(
					nextLight.hand && !nextLight.deck,
					"only the ready hand is lit after the last transfer",
				);
				assert.notEqual(
					nextLight.actor,
					trace.initial.actor,
					"the next seat takes the turn",
				);
				const receiver =
					state === "choose" ? trace.initial.actor : nextLight.actor;
				assert.equal(
					owing.actor,
					receiver,
					"the card is owed by the receiving seat",
				);
				assert.ok(
					draws.every(
						(row) =>
							row.lightWhileMoving.length > 1 &&
							row.lightWhileMoving.every(
								(sample) =>
									sample.actor === receiver && (sample.hand || sample.deck),
							),
					),
					"the receiving seat stays in turn with its hand or deck lit throughout each press",
				);
				assert.ok(
					trace.motions.every(
						(row) =>
							row.easing === "cubic-bezier(0.16, 1, 0.3, 1)" &&
							row.keys.every((key) => ["opacity", "transform"].includes(key)),
					),
					JSON.stringify(trace),
				);
				assert.deepEqual(
					trace.fades,
					[],
					"the table pools change without fading",
				);
				if (state === "choose") {
					assert.equal(trace.motions[0].shadow, FLIGHT_SHADOW);
					assert.deepEqual(
						trace.motions.map((row) => row.duration),
						TURN_STAGES,
					);
					assert.ok(
						trace.motions
							.slice(1)
							.every((row, index) => row.at >= trace.motions[index].end),
						"A turn stage began before the previous stage finished " +
							JSON.stringify(trace),
					);
				}
				if (mobile && state === "king") {
					const rail = await page.read(() => {
						const hand = document.querySelector(".seat.is-turn .hand");
						const cards = [...hand.children].map((card) =>
							card.getBoundingClientRect(),
						);
						const steps = cards
							.slice(1)
							.map((card, index) => card.left - cards[index].left);
						hand.scrollLeft = hand.scrollWidth;
						return {
							width: hand.clientWidth,
							scroll: hand.scrollWidth,
							steps,
							scrolled: hand.scrollLeft,
							lastFace:
								hand.lastElementChild.querySelector(".card").offsetWidth,
						};
					});
					const lastFace = tableLayout.hand.stackedCardWidth;
					const scroll = lastFace + KING_PHONE_STEPS.length * PHONE_HAND_STEP;
					assert.deepEqual(
						rail,
						{
							width: PHONE_RAIL_WIDTH,
							scroll,
							steps: KING_PHONE_STEPS,
							scrolled: scroll - PHONE_RAIL_WIDTH,
							lastFace,
						},
						"Z.01 King opens the eight-card rail",
					);
				}
			},
		);

	testAtViews(
		"F09 T.16 paused holds two seeded peeks fully open before closing",
		TABLE_VIEWPORTS,
		async () => {
			const { identifier } = await browserTab.send(
				"Page.addScriptToEvaluateOnNewDocument",
				{
					source: `
      (() => {
      window.pausePeeks=[];
      window.pauseHolds=[];
      const timer=window.setTimeout;
      window.setTimeout=function (callback, delay, ...args) {
        if (delay>=${PEEK_WAIT.min} && delay<=${PEEK_WAIT.max}) {
          pausePeeks.push({delay,run:()=>callback(...args)});
          return timer(()=>{},delay);
        }
        if (document.querySelector('.pause-art')?.dataset.owlMood==='peek' && delay>=${PEEK_HOLD} && delay<=${PEEK_OPEN + PEEK_HOLD})
          pauseHolds.push(delay);
        return timer(callback,delay,...args);
      };
      })();
    `,
				},
			);
			assert.ok(identifier);
			try {
				await page.open("?state=paused");
				await page.until(
					() => window.pausePeeks.length === 1,
					"The first seeded peek was not scheduled",
				);
				const lines = [];
				const eyes = [];
				for (let index = 0; index < 2; index++) {
					const delay = await page.read((index) => {
						const peek = window.pausePeeks[index];
						peek.run();
						return peek.delay;
					}, index);
					assert.ok(delay >= PEEK_WAIT.min && delay <= PEEK_WAIT.max);
					const hold = await page.read(() => window.pauseHolds.at(-1));
					assert.equal(
						hold,
						PEEK_OPEN + PEEK_HOLD,
						"The peek needs 120 ms to open and 1600 ms fully open",
					);
					const open = await page.until(() => {
						const eye = document.querySelector(".pause-owl .pause-open-eye");
						return (
							eye &&
							Number(getComputedStyle(eye).opacity) === 1 && {
								words: document.querySelector(".pause-bubble").textContent,
								side:
									eye.getBoundingClientRect().left <
									document.querySelector(".pause-owl").getBoundingClientRect()
										.left +
										document.querySelector(".pause-owl").getBoundingClientRect()
											.width /
											2,
							}
						);
					}, "The peek eye never opened");
					lines.push(open.words);
					eyes.push(open.side);
					await page.until(
						() =>
							Number(
								getComputedStyle(
									document.querySelector(".pause-owl .pause-open-eye"),
								).opacity,
							) === 0 && !document.querySelector(".pause-bubble").textContent,
						"The peek eye never closed",
					);
				}
				assert.notEqual(lines[0], lines[1]);
				assert.notEqual(eyes[0], eyes[1]);
			} finally {
				const removed = await browserTab.send(
					"Page.removeScriptToEvaluateOnNewDocument",
					{ identifier },
				);
				assert.equal(removed.message, undefined);
			}
		},
	);

	testAtViews(
		"F03 T.12 the suited debt fits both long draw lines with a portrait and suit",
		TABLE_VIEWPORTS,
		async () => {
			await page.open("?state=king-take");
			const measurements = await page.read((variants) => {
				const plate = document.querySelector(".owl-line");
				const words = plate.querySelector(".owl-words");
				const cue = document.querySelector(
					".top-card .corner .sign, .top-card .follow-mark .sign",
				);
				const suit = cue?.cloneNode(true);
				const portrait = plate.querySelector(".owl-actor");
				if (!portrait || !suit) return [];
				return variants.map((variant) => {
					const [before, after] = variant.split("{mark}");
					words.replaceChildren(before, suit, after);
					const outer = plate.getBoundingClientRect();
					const inner = words.getBoundingClientRect();
					const text = document.createRange();
					text.selectNodeContents(words.firstChild);
					const lines = [...text.getClientRects()].length;
					return {
						width: outer.width,
						inside: inner.left >= outer.left && inner.right <= outer.right,
						lines,
					};
				});
			}, OWL_BOARD_WORDS.draw);
			assert.equal(
				measurements.length,
				OWL_BOARD_WORDS.draw.length,
				"Both long lines need the rendered portrait and suit",
			);
			assert.ok(
				measurements.every(
					({ width, inside, lines }) =>
						width > 0 && width <= OWL_PLATE_WIDTH && inside && lines === 1,
				),
				JSON.stringify(measurements),
			);
		},
	);

	testAtViews(
		"F08 T.24 index.html grows at least three fir groups at 80 ms intervals",
		TABLE_VIEWPORTS,
		async () => {
			await page.open();
			const growth = await page.until(
				(minimum) => {
					const effects = document
						.getAnimations()
						.filter(
							(animation) =>
								animation.animationName === "fir-grow" &&
								animation.effect.target.checkVisibility(),
						)
						.map((animation) => animation.effect.getTiming());
					const delays = [
						...new Set(effects.map((timing) => timing.delay)),
					].sort((a, b) => a - b);
					return delays.length >= minimum
						? {
								delays,
								durations: [
									...new Set(effects.map((timing) => timing.duration)),
								],
							}
						: null;
				},
				"Three distinct fir growth starts must render on index.html",
				TREE_GROWTH.groups,
			);
			assert.deepEqual(growth.durations, [TREE_GROWTH.duration]);
			assert.ok(
				growth.delays.every((delay) => delay % TREE_GROWTH.step === 0),
				JSON.stringify(growth),
			);
			assert.ok(
				growth.delays
					.slice(1)
					.some(
						(delay, index) => delay - growth.delays[index] === TREE_GROWTH.step,
					),
				JSON.stringify(growth),
			);
		},
	);

	test("F07 T.13 ?screen=end&ceremony=1 draws a 900 ms winner’s moment above the phone standings", async () => {
		await page.open("?screen=end&ceremony=1");
		const result = await page.read(
			(times) => {
				const stage = document.querySelector(
					'.end-seat[data-place="1"] .end-figure',
				);
				const who = stage.querySelector(".podium-animal");
				const hop = who
					.getAnimations()
					.find((animation) => animation.animationName === "winner-hop");
				hop.pause();
				return {
					duration: hop.effect.getTiming().duration,
					iterations: hop.effect.getTiming().iterations,
					stump: stage.querySelector(".podium-stump").getBoundingClientRect()
						.width,
					ring: !!stage.querySelector(".end-winner-ring"),
					samples: times.map((time) => {
						hop.currentTime = time;
						const transform = new DOMMatrix(getComputedStyle(who).transform);
						return [transform.f, transform.a];
					}),
					still: [
						...document.querySelectorAll('.end-seat:not([data-place="1"])'),
					].every((seat) => seat.getAnimations({ subtree: true }).length === 0),
				};
			},
			WINNER_SAMPLES.map(([time]) => time),
		);
		assert.ok(result.stump > 0);
		assert.equal(result.samples.length, WINNER_SAMPLES.length);
		assert.equal(result.duration, WINNER_MOMENT);
		assert.equal(result.iterations, 1);
		assert.equal(result.ring, false);
		assert.equal(result.still, true);
		for (const [index, [rise, grow]] of result.samples.entries()) {
			const [, expectedRise, expectedGrow] = WINNER_SAMPLES[index];
			assert.ok(
				Math.abs(rise - expectedRise) < 0.1 &&
					Math.abs(grow - expectedGrow) < 0.001,
				JSON.stringify(result),
			);
		}
	});

	testAtViews(
		"FR.03 the game tile offers a Rules link to its rules page and a setup route",
		TABLE_VIEWPORTS,
		async () => {
			await page.open();
			assert.deepEqual(
				await page.read(() =>
					[...document.querySelectorAll(".game")].map((tile) =>
						[...tile.querySelectorAll(".game-open, .game-rules")].map(
							(control) => control.localName + "." + control.className,
						),
					),
				),
				Array(GAME_TILE_COUNT).fill(["button.game-open", "a.game-rules"]),
			);
			assert.equal(
				await page.read(() =>
					document
						.querySelector(".game[data-game=last-card] .game-rules")
						.getAttribute("href"),
				),
				"rules-last-card.html",
			);
			assert.equal(
				await page.read(
					() => document.querySelectorAll("#rules, [data-rules]").length,
				),
				0,
			);
			await page.click(".game-open[data-game=last-card]");
			await page.until(
				() => document.querySelector('#set[data-page="1"]')?.open === true,
				"The setup did not open on its first setting",
			);
		},
	);

	testAtViews(
		"FR.07 setup ignores swipes and turns by its buttons",
		TABLE_VIEWPORTS,
		async () => {
			await page.open("?step=2");
			await page.read(({ start, end }) => {
				const setup = document.querySelector("#set");
				const touch = (clientX) =>
					new Touch({ identifier: 1, target: setup, clientX });
				setup.dispatchEvent(
					new TouchEvent("touchstart", { touches: [touch(start)] }),
				);
				setup.dispatchEvent(
					new TouchEvent("touchend", { changedTouches: [touch(end)] }),
				);
			}, SWIPE);
			assert.equal((await page.active("#set")).dataset.page, "1");
			await page.click("#set .set-next");
			assert.equal((await page.active("#set")).dataset.page, "2");
			await page.click("#set .set-back");
			await page.active('#set[data-page="1"]');
		},
	);

	testAtViews(
		"FR.09 four-seat setup omits wider-screen advice",
		TABLE_VIEWPORTS,
		async () => {
			await page.open("?step=2&seats=4");
			assert.doesNotMatch(
				await page.words("#set", { step: "1" }),
				/A wider screen/,
			);
			assert.equal(
				await page.read(
					() => document.querySelector("#set input[name=seats]:checked").value,
				),
				"4",
			);
		},
	);

	testAtViews(
		"F032 Back retains the four-seat setting before closing setup",
		TABLE_VIEWPORTS,
		async () => {
			await page.open();
			await page.click(".game-open[data-game=last-card]");
			await page.click('#set input[name=seats][value="4"]');
			await page.click("#set .set-next");
			await page.click("#set .set-back");
			assert.equal(
				await page.read(
					() => document.querySelector("#set input[name=seats]:checked").value,
				),
				"4",
			);
			await page.click("#set .set-back");
			await page.until(
				() => !document.querySelector("#set").open,
				"Back did not close the first setting",
			);
		},
	);

	testAtViews(
		"FR.06 FR.11 F023 a rules page head is the game's name and one green Back, with no masthead",
		TABLE_VIEWPORTS,
		async () => {
			for (const [game, name] of [
				["last-card", "Last card"],
				["ladder", "Ladder"],
				["collect", "Collect"],
				["flash", "Flash cards"],
			]) {
				await page.open("", { file: "rules-" + game + ".html" });
				assert.deepEqual(
					await page.read(() => ({
						head: document.querySelector(".sheet-head h1").textContent.trim(),
						headings: document.querySelectorAll(".sheet-head h1").length,
						masthead: document.querySelectorAll(
							".sheet-head .masthead-block, #main .masthead-block",
						).length,
						links: [...document.querySelectorAll(".sheet-head a")].map(
							(link) => [
								link.getAttribute("href"),
								link.classList.contains("wood"),
							],
						),
						deckBack: document.querySelectorAll('[data-label="deck.back"]')
							.length,
						stockedRanks: document.querySelectorAll("[data-part=kind]").length,
					})),
					{
						head: name,
						headings: 1,
						masthead: 0,
						links: [["index.html", true]],
						deckBack: 0,
						stockedRanks: 0,
					},
					game,
				);
			}
		},
	);

	const failNextPart = async (name) => {
		await page.read((name) => {
			const head = document.head;
			const append = head.appendChild.bind(head);
			head.appendChild = (node) => {
				if (!node.src?.endsWith("/" + name + ".js")) return append(node);
				delete head.appendChild;
				queueMicrotask(() => node.dispatchEvent(new Event("error")));
				return node;
			};
		}, name);
	};

	testAtViews(
		"F020 retrying an area deck clears its warning",
		TABLE_VIEWPORTS,
		async () => {
			await page.open("?step=3&areas=storage");
			await failNextPart("deck-networking");
			const chip = "#set .chip[data-area=networking]";
			await page.read(forestControl, chip, "click");
			await page.expectConsoleError(
				"deck-networking: parts/deck-networking.js did not load",
				"ForestPartError",
			);
			assert.equal(
				await page.read(shown, ".page-notice[data-kind=error]:popover-open"),
				true,
			);
			await page.click("[data-notice-retry]");
			await page.until(
				() => !document.querySelector("#start").disabled,
				"The recovered deck did not enable Start",
			);
			await page.until(
				() => !document.querySelector(".page-notice:popover-open"),
				"A successful Retry dismisses the notice",
			);
		},
	);

	for (const handSize of KING_RECEIVER_HAND_SIZES) {
		testAtViews(
			"F047 a hand of " +
				handSize +
				" takes the king’s two cards on separate presses",
			TABLE_VIEWPORTS,
			async (_, opening) => {
				await restore(page, opening);
				await page.press(move("next"), shown, "#draw-card");
				const owing = await readSaved(page);
				assert.deepEqual(owing.owed[owing.turnSeat], [
					{ reason: "king", count: 2 },
				]);
				const handSelector =
					'.seat[data-seat="' + owing.turnSeat + '"] .hand li[data-card]';
				assert.equal(owing.zones["hand:" + owing.turnSeat].length, handSize);
				const stock = owing.zones.deck.slice(0, 2);
				for (const count of [1, 2]) {
					await page.press(
						"#draw-card",
						(selector, size) =>
							!document.querySelector("#table[data-moving]") &&
							document.querySelectorAll(selector + ":not(.gone,.drawn)")
								.length === size,
						handSelector,
						handSize + count,
					);
					const saved = await readSaved(page);
					assert.equal(
						saved.zones["hand:" + owing.turnSeat].length,
						handSize + count,
					);
					assert.ok(
						saved.zones["hand:" + owing.turnSeat].includes(stock[count - 1]),
					);
					assert.deepEqual(
						saved.owed[owing.turnSeat],
						count === 1 ? [{ reason: "king", count: 1 }] : [],
					);
				}
			},
			{
				prepare: () => {
					const table = frozenTable(
						"last-card",
						new URLSearchParams("state=king"),
					);
					const receiver = lastCardGame.nextSeat(table, table.turnSeat);
					const hand = table.zones["hand:" + receiver];
					for (const id of table.zones.deck.splice(0, handSize - hand.length)) {
						hand.push(id);
						applyQuestionBinding(table, id, () => 0);
					}
					assert.ok(forestEngine("last-card").isCheckpointValid(table));
					return table;
				},
			},
		);
	}

	testAtViews(
		"F108 a missed special loses its effect and retains the penalty",
		TABLE_VIEWPORTS,
		async () => {
			await page.open("?state=special-miss");
			assert.match(await page.words(QUESTION), /The card’s effect is lost/);
			await page.press(move("next"), shown, "#draw-card");
			const before = await page.read(() =>
				Number(document.querySelector(".deck-left").textContent),
			);
			for (const count of [1, 2]) {
				await page.press(
					"#draw-card",
					(target) =>
						!document.querySelector("#table[data-moving]") &&
						Number(document.querySelector(".deck-left").textContent) === target,
					before - count,
				);
				if (count === 1) await page.active("#draw-card:enabled");
			}
			assert.equal(await page.read(shown, "#draw-card"), false);
		},
	);

	testAtViews(
		"FR.02 a verdict links its current ask",
		TABLE_VIEWPORTS,
		async () => {
			const link = () => {
				const anchor = document.querySelector(
					"#question-window a[data-web-search]",
				);
				return {
					href: anchor?.href,
					target: anchor?.target,
					ask: document.querySelector("#question-heading").textContent,
				};
			};
			await page.open("?state=wrong&face=back");
			const first = await page.read(link);
			assert.equal(first.target, "_blank");
			assert.ok(new URL(first.href).searchParams.get("q").includes(first.ask));
			assert.equal(
				await page.read(() => {
					const anchor = document.querySelector(
						"#question-window a[data-web-search]",
					);
					let followed = false;
					anchor.addEventListener(
						"click",
						(event) => {
							followed = !event.defaultPrevented;
							event.preventDefault();
						},
						{ once: true },
					);
					anchor.click();
					return followed;
				}),
				true,
				"the link must reach native activation without game interception",
			);
			await page.open("?state=wrong&face=explanation");
			const second = await page.read(link);
			assert.ok(
				new URL(second.href).searchParams.get("q").includes(second.ask),
			);
			assert.notEqual(second.href, first.href);
		},
	);

	testAtViews(
		"F044 a timed-out question records no answer",
		TABLE_VIEWPORTS,
		async () => {
			await page.open("?game=collect&state=late");
			assert.doesNotMatch(await page.words(QUESTION), /Your answer/);
			assert.match(await page.words(QUESTION), /Time is up: no answer/);
		},
	);

	testAtViews(
		"FR.08 the catalogue logo replays only the star and the table logo has no home link",
		TABLE_VIEWPORTS,
		async () => {
			await page.open();
			// Both entrances start asynchronously; the absence of animations before they start is not a settled entrance.
			await page.until(
				() =>
					Boolean(
						document.querySelector(
							".forest-row.motion-grow,.forest-band.motion-grow,.forest-side.motion-grow",
						),
					),
				"The entrance trees did not begin their growth",
			);
			await page.until(
				() =>
					Boolean(
						document.querySelector(
							".masthead-large .masthead-logo.motion-twinkle",
						),
					),
				"The entrance star did not start",
			);
			await page.until(
				() =>
					!document.querySelector(
						".masthead-large .masthead-logo.motion-twinkle",
					),
				"The entrance star did not settle",
			);
			await page.until(
				() =>
					!document.querySelector(
						".forest-row.motion-grow,.forest-band.motion-grow,.forest-side.motion-grow",
					),
				"The entrance trees did not finish their growth",
			);
			const original = await page.read(() => location.href);
			await page.pointer(".masthead-large .masthead-logo");
			await page.until(
				() =>
					document
						.querySelector(".masthead-large .masthead-twinkle")
						.getAnimations()
						.some((animation) => animation.playState === "running"),
				"The catalogue press did not replay the star",
			);
			assert.equal(await page.read(() => location.href), original);
			const treesMove = await page.read(() =>
				[
					...document.querySelectorAll(
						".forest-row use,.forest-band use,.forest-side use",
					),
				].some((tree) =>
					tree
						.getAnimations()
						.some(
							(animation) =>
								animation.animationName === "fir-grow" &&
								animation.playState === "running",
						),
				),
			);
			assert.equal(treesMove, false, "the logo did not restart a tree");
			await page.open("?state=choose");
			assert.equal(
				await page.read(() =>
					document
						.querySelector(".title .masthead-logo")
						.closest("a,[tabindex]"),
				),
				null,
			);
		},
	);

	for (const [creature, views] of [
		["hedgehog", TABLE_VIEWPORTS],
		["mushroom", [DESKTOP_VIEWPORT]],
		["owl", TABLE_VIEWPORTS],
	]) {
		testAtViews(
			"FR.08 F048 " +
				creature +
				" ignores a press while moving and replays after finishing",
			views,
			async () => {
				await page.open("?state=choose");
				const observed = await page.read(
					async (name, { duration, repeatPressAt }) => {
						const critter = document.querySelector(".creature-" + name);
						if (!critter?.checkVisibility())
							throw new Error(name + " is outside this table");
						// The mushroom is hidden on phones, so give the longer hedgehog curl the same test interval.
						if (name === "hedgehog")
							critter.style.setProperty("--dur-curl", duration + "ms");
						const animations = (drawing) =>
							drawing
								.getAnimations({ subtree: true })
								.filter((animation) => animation instanceof CSSAnimation);
						const otherMoving = () =>
							[...document.querySelectorAll(".critter")].filter(
								(other) => other !== critter && animations(other).length > 0,
							).length;
						critter.click();
						const first = animations(critter);
						if (!first.length)
							throw new Error(name + " did not begin its animation");
						const lengths = [
							...new Set(
								first.map(
									(animation) => animation.effect.getComputedTiming().endTime,
								),
							),
						];
						const finish = Promise.all(
							first.map((animation) =>
								animation.finished.then(
									() => true,
									() => false,
								),
							),
						);
						await Promise.all(first.map((animation) => animation.ready));
						for (const animation of first)
							animation.currentTime = repeatPressAt;
						critter.click();
						const afterRepeat = animations(critter);
						const stillRunning =
							afterRepeat.length === first.length &&
							first.every(
								(animation) =>
									afterRepeat.includes(animation) &&
									animation.playState === "running" &&
									animation.currentTime === repeatPressAt,
							);
						const otherDuring = otherMoving();
						const finished = (await finish).every(Boolean);
						await new Promise(requestAnimationFrame);
						const idle = animations(critter).length === 0;
						critter.click();
						const afterEnd = animations(critter);
						const replayed =
							afterEnd.length === first.length &&
							afterEnd.every(
								(animation) =>
									!first.includes(animation) && animation.currentTime === 0,
							);
						return {
							lengths,
							stillRunning,
							otherDuring,
							finished,
							idle,
							replayed,
							otherAfter: otherMoving(),
						};
					},
					creature,
					{
						duration: CREATURE_ANIMATION_MS,
						repeatPressAt: CREATURE_REPEAT_PRESS_MS,
					},
				);
				assert.deepEqual(observed, {
					lengths: [CREATURE_ANIMATION_MS],
					stillRunning: true,
					otherDuring: 0,
					finished: true,
					idle: true,
					replayed: true,
					otherAfter: 0,
				});
			},
		);
	}

	testAtViews(
		"FR.10 an unreadable save starts a new game before acknowledgment",
		TABLE_VIEWPORTS,
		async () => {
			const key = findCheckpointKey("ladder");
			await page.open("", { storage: { [GAME_KEY]: key, [key]: "{" } });
			await page.active(".page-notice:popover-open .notice-words");
			await page.until(
				() => document.querySelector("main").dataset.screen === "play",
				"The replacement table did not open",
			);
			const before = await readSaved(page);
			assert.equal(before.game, "ladder");
			await page.click("[data-notice-acknowledge]");
			assert.equal((await readSaved(page)).tableId, before.tableId);
		},
	);

	testAtViews(
		"FR.01 F017 an adjacent unregistered Flash seat combination remains at game choice",
		TABLE_VIEWPORTS,
		async () => {
			await page.open("?game=flash&state=question&seats=3");
			assert.equal(
				await page.read(() => document.querySelector("main").dataset.screen),
				"setup",
			);
			await page.open("?game=flash&state=question");
			await page.active(HEADING);
		},
	);

	testAtViews(
		"FR.10 an obsolete timeout does not open a table",
		TABLE_VIEWPORTS,
		async () => {
			await page.open("?state=timeout");
			await page.active("#setup .game-open");
		},
	);

	const visibleStoreNotices = () =>
		[
			...document.querySelectorAll(".page-notice:popover-open .notice-words"),
		].map((notice) => notice.textContent);
	const blockStoreWrites = async (prefix) => {
		await page.read((prefix) => {
			const storage = window.localStorage;
			const limitedStorage = {
				key: storage.key.bind(storage),
				getItem: storage.getItem.bind(storage),
				removeItem: storage.removeItem.bind(storage),
				setItem(key, value) {
					if ([prefix].flat().some((part) => key.startsWith(part)))
						throw new DOMException(
							"This store refused the write",
							"QuotaExceededError",
						);
					storage.setItem(key, value);
				},
			};
			Object.defineProperty(limitedStorage, "length", {
				get: () => storage.length,
				configurable: true,
				enumerable: true,
			});
			Object.defineProperty(window, "localStorage", {
				configurable: true,
				value: limitedStorage,
			});
		}, prefix);
	};

	testAtViews(
		"F022 a refused game write names only the game store",
		TABLE_VIEWPORTS,
		async () => {
			await page.open();
			await blockStoreWrites([
				"cloudforest.table-checkpoint.",
				"cloudforest.current-table-key",
			]);
			await startPublicGame(page, "last-card", 2, { expectSaved: false });
			assert.deepEqual(await page.read(visibleStoreNotices), [
				"This browser won’t keep your game if you leave the page.",
			]);
			assert.ok(
				await page.read((key) => localStorage.getItem(key), SETTINGS_KEY),
			);
		},
	);

	testAtViews(
		"F022 a refused settings write names only the settings store",
		TABLE_VIEWPORTS,
		async () => {
			await page.open();
			await blockStoreWrites(SETTINGS_KEY);
			await startPublicGame(page, "last-card", 2);
			assert.deepEqual(await page.read(visibleStoreNotices), []);
		},
	);

	testAtViews(
		"F022 a refused answer write names only the history store",
		TABLE_VIEWPORTS,
		async () => {
			await page.open();
			await blockStoreWrites("cloudforest.answered.");
			const opening = await startPublicGame(page, "last-card", 2);
			await page.press(
				"#table .seat.is-turn .hand button[data-move]",
				shown,
				QUESTION,
			);
			const saved = await readSaved(page);
			const question = forest.cards.find(
				(card) => card.id === saved.question.id,
			);
			const correct = saved.question.choices.indexOf(question.right[0]);
			await page.click(
				"#board-choice-" +
					correct +
					' ~ button, [aria-labelledby="board-choice-' +
					correct +
					'"]',
			);
			await page.press(move("confirm"), exists, ".verdict-right");
			assert.deepEqual(await page.read(visibleStoreNotices), [
				"This browser won’t keep the cards you answered right, so each visit starts over.",
			]);
			assert.equal((await readSaved(page)).tableId, opening.tableId);
		},
	);

	testAtViews(
		"F043 clearing a live game from another tab explains the change",
		TABLE_VIEWPORTS,
		async () => {
			await page.open();
			await startPublicGame(page, "last-card", 2);
			await page.read((key) => {
				const previous = localStorage.getItem(key);
				localStorage.removeItem(key);
				window.dispatchEvent(
					new StorageEvent("storage", {
						key,
						oldValue: previous,
						storageArea: localStorage,
					}),
				);
			}, GAME_KEY);
			assert.equal(
				(await page.active(".page-notice:popover-open .notice-words")).text,
				"This game went on in another tab. Play on to catch up.",
			);
			assert.equal(
				await page.read(
					(selector) => document.querySelector(selector).disabled,
					PAUSED_END,
				),
				true,
			);
		},
	);

	testAtViews(
		"F045 tab return and screen sleep explain the same Paused heading",
		TABLE_VIEWPORTS,
		async () => {
			await page.open("?state=back");
			assert.match((await page.active("#cover-heading")).text, /Paused/);
			assert.equal(
				(await page.active(".pause-reason")).text,
				"You switched away from this tab.",
			);
			await page.open("?state=slept");
			assert.equal(
				(await page.active(".pause-reason")).text,
				"The screen went to sleep.",
			);
		},
	);

	testAtViews(
		"End game stays disabled until both interruptions clear",
		TABLE_VIEWPORTS,
		async () => {
			const setVisibility = (hidden) =>
				page.read((hide) => {
					if (hide)
						Object.defineProperty(document, "hidden", {
							value: true,
							configurable: true,
						});
					else delete document.hidden;
					document.dispatchEvent(new Event("visibilitychange"));
				}, hidden);
			const setSleep = (asleep) =>
				page.read(
					(value) =>
						document.dispatchEvent(new Event(value ? "freeze" : "resume")),
					asleep,
				);
			const waitForCovers = (covers) =>
				page.until(
					(pointer, reasons) => {
						const saved = JSON.parse(
							localStorage.getItem(localStorage.getItem(pointer)),
						);
						return (
							reasons.length === saved?.covers.length &&
							reasons.every((reason) => saved.covers.includes(reason))
						);
					},
					"The table did not publish its cover reasons",
					GAME_KEY,
					covers,
				);
			for (const [first, second] of [
				[setVisibility, setSleep],
				[setSleep, setVisibility],
			]) {
				await page.open();
				const saved = await startPublicGame(page, "flash", 2);
				await page.press(
					"#pause",
					() => document.querySelector("#table").dataset.cover === "paused",
				);
				await setVisibility(true);
				await waitForCovers(["pause", "away"]);
				await setSleep(true);
				await waitForCovers(["pause", "away", "sleep"]);
				const canEnd = () =>
					page.read(
						(selector) => !document.querySelector(selector).disabled,
						PAUSED_END,
					);
				assert.equal(await canEnd(), false);
				await first(false);
				await waitForCovers([
					"pause",
					first === setVisibility ? "sleep" : "away",
				]);
				assert.equal(await canEnd(), false);
				await second(false);
				await waitForCovers(["pause"]);
				assert.equal(await canEnd(), true);
				assert.equal((await readSaved(page)).tableId, saved.tableId);
				await page.press(
					PLAY_ON,
					() => document.querySelector("#table").dataset.cover === "",
				);
			}
		},
	);

	testAtViews(
		"FR.05 FR.11 F030 a mouse plays at once and touch lifts before the answer clock starts",
		TABLE_VIEWPORTS,
		async () => {
			const pick = "#table .seat.is-turn .hand button[data-move]";
			const activate = async (pointerType) => {
				await page.read(
					(type) =>
						document
							.querySelector("#table .seat.is-turn .hand button[data-move]")
							.dispatchEvent(
								new PointerEvent("click", {
									bubbles: true,
									pointerType: type,
									detail: 1,
								}),
							),
					pointerType,
				);
			};
			await page.open("?state=choose");
			await activate("mouse");
			await page.until(shown, "A mouse click did not play", QUESTION);
			await page.open("?state=choose");
			await activate("touch");
			assert.ok(
				await page.read(() => document.querySelector("#table .hand .picked")),
			);
			assert.equal(await page.read(shown, QUESTION), false);
			await activate("touch");
			await page.until(shown, "A second touch did not play", QUESTION);

			await page.open();
			await startPublicGame(page, "last-card", 2);
			await page.press(pick, shown, QUESTION);
			const saved = await readSaved(page);
			assert.ok(
				saved.answerLeftMs >= saved.answerMs - FLIGHT_CLOCK_TOLERANCE_MS,
				"The flight consumed answer time",
			);
		},
	);

	const inFirstScreen = (selector, inset, rounding = 0) => {
		const element = document.querySelector(selector);
		if (!element?.checkVisibility()) return false;
		const { left, top, right, bottom, width, height } =
			element.getBoundingClientRect();
		const x = [left + inset, left + width / 2, right - inset],
			y = [top + inset, top + height / 2, bottom - inset];
		return (
			width > 0 &&
			height > 0 &&
			top >= 0 &&
			bottom <= innerHeight + rounding &&
			left >= 0 &&
			right <= innerWidth &&
			[
				[x[1], y[1]],
				[x[0], y[0]],
				[x[2], y[0]],
				[x[0], y[2]],
				[x[2], y[2]],
			].every(([px, py]) => element.contains(document.elementFromPoint(px, py)))
		);
	};

	testAtViews(
		"F2 Forest About gives each AWS reference the family inline link",
		TABLE_VIEWPORTS,
		async () => {
			await page.open("?dialog=about");
			const links = await page.read(() =>
				[
					...document.querySelectorAll(
						'#about :is([data-notice="icons"],[data-part="facts"]) .source-link',
					),
				].map((link) => ({
					name: link.textContent.trim(),
					tab: link.target,
					face: getComputedStyle(link).backgroundColor,
					underlined: getComputedStyle(link).textDecorationLine === "underline",
					inline: getComputedStyle(link).display === "inline",
				})),
			);
			assert.deepEqual(
				links,
				[
					"AWS’s documentation",
					"AWS glossary",
					"AWS lifecycle list",
					"AWS Architecture Icons",
					"AWS site terms",
				].map((name) => ({
					name,
					tab: "_blank",
					face: "rgba(0, 0, 0, 0)",
					underlined: true,
					inline: true,
				})),
			);
		},
	);

	testAtViews(
		"F6 Forest’s verdict keeps all three source targets clear",
		TABLE_VIEWPORTS,
		async () => {
			await page.open("?state=right");
			await page.active(".why .source-links a");
			assert.deepEqual(
				await page.read(
					readSourceTargets,
					".why .source-links .source-link",
					SOURCE_EDGE_SAMPLE,
				),
				expectedSourceTargets(
					["Cloud Soup", "AWS page", "Search the web"],
					VERDICT_SOURCE_TARGET,
				),
			);
		},
	);

	for (const viewport of [PHONE_VIEWPORT, DESKTOP_VIEWPORT]) {
		testAtViews(
			"both ending actions stay reachable with four seats at " + viewport.width,
			[viewport],
			async () => {
				await page.open("?screen=end&ceremony=1");
				await page.read(async () => {
					const animations = document
						.querySelector("#end")
						.getAnimations({ subtree: true })
						.filter((animation) =>
							Number.isFinite(animation.effect.getComputedTiming().endTime),
						);
					await Promise.all(
						animations.map((animation) =>
							animation.finished.catch((error) => {
								if (error.name !== "AbortError") throw error;
							}),
						),
					);
				});
				await page.until(
					() =>
						!document.querySelector("#end").classList.contains("end-animated"),
					"the ceremony finishes",
				);
				assert.equal(
					await page.read(
						() => document.querySelectorAll("#end .end-seat").length,
					),
					FOUR_SEATS,
				);
				for (const selector of ["#end-again", "#end-other"]) {
					await page.read(
						(target) =>
							document
								.querySelector(target)
								.scrollIntoView({ block: "center", behavior: "instant" }),
						selector,
					);
					assert.ok(
						await page.read(inFirstScreen, selector, CORNER_INSET),
						selector,
					);
				}
				assert.ok(
					await page.read(
						() => document.documentElement.scrollWidth <= innerWidth,
					),
				);
				if (viewport.mobile) {
					assert.ok(
						await page.read(() =>
							[...document.querySelectorAll(".end-seat")].every((seat) => {
								const outline = seat.getBoundingClientRect();
								const [portrait, details] = [
									".podium-animal",
									".end-seat-details",
								].map((selector) =>
									seat.querySelector(selector).getBoundingClientRect(),
								);
								const fits = (box) =>
									box.width > 0 &&
									box.height > 0 &&
									box.left >= 0 &&
									box.right <= innerWidth &&
									box.left >= outline.left &&
									box.right <= outline.right &&
									box.top >= outline.top &&
									box.bottom <= outline.bottom;
								const winner = seat.querySelector(".end-figure");
								const figure = winner.getBoundingClientRect();
								const stump = winner
									.querySelector(".podium-stump")
									.getBoundingClientRect();
								const portraitFits =
									seat.dataset.place === "1"
										? fits(stump) && figure.bottom <= details.top
										: fits(portrait) && portrait.right <= details.left;
								return (
									portraitFits &&
									fits(details) &&
									[
										...seat.querySelectorAll(
											".end-seat-details > :not(.visually-hidden,.end-tied-badge)",
										),
									].every((label) => fits(label.getBoundingClientRect()))
								);
							}),
						),
						"every portrait and label fits its seat row",
					);
					const footer = ".foot [data-opens=about]";
					await page.read(
						(selector) =>
							document.querySelector(selector).scrollIntoView({ block: "end" }),
						footer,
					);
					assert.ok(
						await page.read(inFirstScreen, footer, CORNER_INSET, WHOLE_PIXEL),
						footer,
					);
				}
				assert.deepEqual(
					await page.read(() =>
						[...document.querySelectorAll("#end-again,#end-other")].map(
							(action) => {
								action.focus();
								return getComputedStyle(action).textDecorationLine;
							},
						),
					),
					["none", "none"],
				);
			},
		);

		testAtViews(
			"setup, About and play each fit one window at " + viewport.width,
			[viewport],
			async () => {
				for (const [address, selectors] of [
					["?step=3&seats=4", ["#set-heading", "#start", "#set .set-back"]],
					["?dialog=about", ["#about-heading", "#about [data-do=close]"]],
					["?state=played", [HEADING, QUESTION + " .question-actions button"]],
					["?state=paused", ["#cover-heading", PLAY_ON]],
				]) {
					await page.open(address);
					if (TABLE_STATE_ADDRESSES.includes(address)) {
						assert.equal(
							await page.read(
								() => document.querySelectorAll("dialog:modal").length,
							),
							0,
							address + " lies on the table, not over it",
						);
						for (const selector of selectors)
							assert.ok(
								await page.read(inFirstScreen, selector, CORNER_INSET),
								selector,
							);
						continue;
					}
					assert.equal(
						await page.read(
							() => document.querySelectorAll("dialog:modal").length,
						),
						1,
					);
					assert.ok(
						await page.read(() => {
							const sheet = document.querySelector("dialog:modal");
							const swatch = document.createElement("span");
							swatch.style.backgroundColor = "var(--sheet-veil)";
							sheet.append(swatch);
							const shared = getComputedStyle(swatch).backgroundColor;
							swatch.remove();
							return (
								getComputedStyle(sheet, "::backdrop").backgroundColor ===
									shared && shared !== "rgba(0, 0, 0, 0)"
							);
						}),
						address + " family veil",
					);
					for (const selector of selectors)
						assert.ok(
							await page.read(inFirstScreen, selector, CORNER_INSET),
							selector,
						);
				}
			},
		);
	}

	testAtViews(
		"End game holds the question under its confirmation at 320",
		[NARROW_PHONE_VIEWPORT],
		async () => {
			await page.open("?state=played");
			await page.press("#over", () => document.querySelector("#leave").open);
			assert.deepEqual(
				await page.read(() => [
					document.activeElement.matches("#leave [data-go=resume]"),
					Boolean(document.querySelector("dialog:modal")),
					document.querySelector("#question-window").hidden,
				]),
				[true, true, true],
			);
			await page.press(
				"#leave [data-go=resume]",
				() =>
					!document.querySelector("#table").dataset.cover &&
					document.querySelector("#question-window").open,
			);
			assert.ok(await page.read(inFirstScreen, HEADING, CORNER_INSET));
		},
	);

	testAtViews(
		"the four ending fireflies rise at distinct times inside the ceremony",
		[DESKTOP_VIEWPORT],
		async () => {
			await page.open("?screen=end&ceremony=1");
			await page.until(
				() =>
					document
						.querySelector(".end-animated .podium-firefly")
						?.getAnimations().length,
				"The firefly ceremony did not start",
			);
			const result = await page.read(() => {
				const ending = document.querySelector(".end-animated");
				const flies = [
					...ending
						.querySelector(".end-figure .podium-fireflies")
						.querySelectorAll(".podium-firefly"),
				];
				const flights = flies.map((fly) => fly.getAnimations()[0].effect);
				return {
					delays: flights.map((flight) => flight.getTiming().delay),
					rising: flights.every(
						(flight) =>
							flight.getKeyframes()[0].transform.includes("translateY(") &&
							!flight.getKeyframes()[0].transform.includes("translateY(-"),
					),
					finishes: Math.max(
						...ending
							.getAnimations({ subtree: true })
							.map((animation) => animation.effect.getComputedTiming().endTime),
					),
				};
			});
			assert.equal(new Set(result.delays).size, FOUR_SEATS);
			assert.ok(result.rising);
			assert.equal(
				Math.round(result.finishes),
				CEREMONY_DURATION,
				JSON.stringify(result),
			);
		},
	);

	test("the catalogue, About and deck remain readable with scripts disabled", async () => {
		await page.setScripts(false);
		try {
			await page.open("", { storage: null });
			assert.ok(
				await page.read(() =>
					["main .setup", "noscript", "#about"].every((selector) =>
						document
							.querySelector(selector)
							?.checkVisibility({ visibilityProperty: true }),
					),
				),
			);
			for (const file of ["rules-last-card.html", "rules-flash.html"]) {
				await page.open("", { file, storage: null });
				assert.ok(
					await page.read(() =>
						document
							.querySelector("main h1")
							?.checkVisibility({ visibilityProperty: true }),
					),
					file,
				);
			}
		} finally {
			await page.setScripts(true);
		}
	});

	test("Keep playing after End game restores the question to the saved table", async () => {
		await page.open();
		await startPublicGame(page, "ladder", FOUR_SEATS);
		await page.press(".hand button[data-move]", shown, QUESTION);
		const held = await readSaved(page);
		await page.press("#over", () => document.querySelector("#leave").open);
		assert.ok(
			await page.read(() =>
				document.activeElement.matches("#leave [data-go=resume]"),
			),
		);
		await page.press(
			"#leave [data-go=resume]",
			() =>
				!document.querySelector("#table").dataset.cover &&
				document.querySelector("#question-window").open,
		);
		const restored = await readSaved(page);
		assert.equal(restored.question.id, held.question.id);
		assert.deepEqual(restored.covers, []);
	});

	test("Flash Next gives focus to the first live slot", async () => {
		await page.open("?game=flash&state=marked&seats=1");
		const card = ".flash-board button";
		await page.press(move("next"), exists, card);
		await assertFocus(page, card);
	});

	const playableHand =
		"#table .seat[aria-current=true] .pick:has([data-playable])";
	testAtViews(
		"3.01, 3.02, 3.03, 3.16, 3.17, D.A1 and D.A2 show Ladder’s setup and clamped miss at both widths",
		TABLE_VIEWPORTS,
		async ({ width }) => {
			await page.open("?step=3&game=ladder&seats=4");
			await page.active("#set input[name=length]:checked");
			const setup = await page.read(() => ({
				heights: [...document.querySelectorAll("#set input[name=length]")].map(
					(input) => Number(input.value),
				),
				selected: Number(
					document.querySelector("#set input[name=length]:checked").value,
				),
				captions: document.querySelector("#set input[name=captions][value=on]")
					.checked,
				ready: !document.querySelector("#start").disabled,
			}));
			assert.deepEqual(
				setup,
				{
					heights: LADDER_HEIGHTS,
					selected: LADDER_DEFAULT_HEIGHT,
					captions: true,
					ready: true,
				},
				String(width),
			);
			await page.open("?game=ladder&state=choose");
			const opening = await page.read(() => ({
				rungs: [
					...document.querySelectorAll(".seat:not([hidden]) progress"),
				].map((bar) => bar.value),
				hands: [...document.querySelectorAll(".seat .hand")].map(
					(hand) => hand.children.length,
				),
				medals: document.querySelectorAll(".rung-bar .place-mark").length,
				board: document.querySelector(".card-figure").textContent,
			}));
			assert.deepEqual(
				opening,
				{
					rungs: [0, 0, 0, 0],
					hands: Array(FOUR_SEATS).fill(LADDER_HAND),
					medals: 0,
					board: "",
				},
				String(width),
			);
			await page.focus(playableHand);
			assert.match(
				(await page.active(".owl-prompt")).text,
				/This card moves you [123] rungs?\. Rung 0\./,
			);
			await page.open("?game=ladder&state=down");
			await page.active("#question-window .verdict-wrong");
			const affected = await page.read(
				() => document.querySelector(".seat.is-turn").dataset.seat,
			);
			assert.match(
				await page.read(
					(seat) =>
						document.querySelector('.seat[data-seat="' + seat + '"] .score')
							.textContent,
					affected,
				),
				/Rung 0 of 10/,
			);
			await page.press(
				move("next"),
				() => !document.querySelector("#question-window").open,
			);
			const rung = await page.read(
				(id) =>
					document.querySelector('.seat[data-seat="' + id + '"] progress')
						.value,
				affected,
			);
			assert.equal(rung, 0);

			await page.open();
			const solo = await startPublicGame(page, "ladder", 1, {
				hideCaptions: true,
			});
			assert.equal(solo.height, LADDER_DEFAULT_HEIGHT);
			assert.equal(
				await page.read(
					() =>
						document.querySelectorAll(".seat[aria-current=true] .hand .caption")
							.length,
				),
				0,
			);
			const settings = await page.read(
				(key) => JSON.parse(localStorage.getItem(key)),
				SETTINGS_KEY,
			);
			assert.equal(settings.tableId, solo.tableId);
			assert.equal(settings.table.captionShown, false);
			await page.open("", {
				storage: { ...savedTableStorage(solo), [SETTINGS_KEY]: settings },
			});
			assert.equal((await page.active(TABLE)).dataset.cover, "paused");
			await page.press(PLAY_ON, exists, playableHand);
			assert.equal(
				await page.read(
					() =>
						document.querySelectorAll(".seat[aria-current=true] .hand .caption")
							.length,
				),
				0,
			);
			await page.press(playableHand, shown, QUESTION);
			assert.equal((await readSaved(page)).question.seats[0], solo.starter);
		},
	);

	testAtViews(
		"LR-04 keeps the refill receipt when the new Ladder hand receives focus",
		TABLE_VIEWPORTS,
		async ({ mobile }) => {
			for (const [seats, seed] of LADDER_REFILL_DEALS) {
				await page.open();
				await page.read((seed) => {
					crypto.getRandomValues = (values) => values.fill(seed);
				}, seed);
				await page.click(".game-open[data-game=ladder]");
				await page.click('#set input[name=seats][value="' + seats + '"]');
				await page.click('#set[data-page="1"] .set-next');
				await page.click("#set input[name=answers][value=aloud]");
				await page.click(
					'#set input[name=length][value="' + LADDER_HEIGHTS.at(-1) + '"]',
				);
				if (await page.read(pressed, "#set .chip[data-area=all]"))
					await page.click("#set .chip[data-area=all]");
				if (!(await page.read(pressed, "#set .chip[data-area=cost]")))
					await page.click("#set .chip[data-area=cost]");
				await page.press("#start", exists, playableHand);
				assert.deepEqual(
					await page.read(() =>
						[...document.querySelectorAll(".seat:not([hidden]) progress")].map(
							(bar) => ({
								rung: bar.value,
								target: bar.max,
							}),
						),
					),
					Array(seats).fill({ rung: 0, target: LADDER_HEIGHTS.at(-1) }),
				);
				for (let turn = 0; turn < seats * LADDER_HAND; turn++) {
					await page.press(playableHand, shown, QUESTION);
					await page.press(
						move("show"),
						exists,
						QUESTION + " [data-verdict-pick=wrong]",
					);
					await page.press(
						QUESTION + " [data-verdict-pick=wrong]",
						exists,
						move("next"),
					);
					await page.press(
						move("next"),
						nextHandOrDeck,
						playableHand,
						GAME_KEY,
					);
				}
				await page.press("#draw-card", exists, playableHand);
				const refilled = await readSaved(page);
				assert.equal(refilled.takenThisTurn, 1);
				const card = await page.until(
					(selector) =>
						document.activeElement === document.querySelector(selector),
					"Continue did not focus the only drawn card",
					playableHand,
				);
				assert.equal(card, true);
				const expectsReceipt = /drew 1 card to find a play/;
				const expectsStakes = /This card moves you [123] rungs?\. Rung 0\./;
				const owl = async () => (await page.active(".owl-prompt")).text;
				assert.match(await owl(), expectsReceipt);
				assert.match(await owl(), expectsStakes);
				await page.key("Tab");
				assert.match(await owl(), expectsReceipt);
				await restore(page, refilled);
				await page.focus(playableHand);
				assert.match(await owl(), expectsReceipt);
				assert.match(await owl(), expectsStakes);
				await page.pointer(playableHand, { touch: mobile });
				if (mobile) {
					await page.until(
						exists,
						"The drawn card did not lift on the first tap",
						".hand li.picked",
					);
					assert.match(await owl(), expectsReceipt);
					await page.pointer(playableHand, { touch: mobile });
				}
				await page.until(
					shown,
					"The drawn card did not open its question",
					QUESTION,
				);
				assert.match(
					await page.read(
						() => document.querySelector(".owl-prompt").textContent,
					),
					expectsStakes,
				);
			}
		},
	);

	testAtViews(
		"LR-05 presents the complete Ladder turn on its rules page, reached from the catalogue and the live table",
		TABLE_VIEWPORTS,
		async ({ width }) => {
			await page.open();
			assert.equal(
				await page.read(() =>
					document
						.querySelector(".game[data-game=ladder] .game-rules")
						.getAttribute("href"),
				),
				"rules-ladder.html",
			);
			await page.open("?game=ladder&state=choose");
			assert.equal(
				await page.read(() =>
					document.querySelector("#rules-open").getAttribute("href"),
				),
				"rules-ladder.html",
			);
			await page.open("", { file: "rules-ladder.html" });
			const rules = await page.words("main");
			for (const line of [
				/Reach the top to win/,
				/Each seat starts at the base with 6 cards/,
				/Choose 5, 10 or 15 rungs/,
				/right moves you up its rungs, wrong or late moves you down, never below the base/,
				/With an empty hand, draw a card/,
				/A number card moves you 1 rung and asks a simple question/,
				/It still moves you 1 rung/,
				/A court card moves you 2 rungs and asks a middle question/,
				/An ace moves you 3 rungs and asks a hard question/,
			])
				assert.match(rules, line, "at " + width);
		},
	);

	testAtViews(
		"CS.02 and CS.06 Cost allows Start only when the selection can deal the game",
		TABLE_VIEWPORTS,
		async () => {
			for (const [game, rule] of Object.entries(ruleBook.games)) {
				for (const seats of rule.seats) {
					const offer = resolveSelectedOffer({
						rule,
						cards: forest.cards,
						seats,
						areas: ["cost"],
						services: rule.defaultListEntries,
					});
					await page.open(
						"?step=3&game=" + game + "&seats=" + seats + "&areas=cost",
					);
					const setup = await page.read(() => ({
						start: !document.querySelector("#start").disabled,
						counts: [
							...document.querySelectorAll(
								".length-choices input:not(:disabled)",
							),
						].map((input) => Number(input.value)),
						reason: document.querySelector(".start-reason").checkVisibility(),
					}));
					assert.equal(
						setup.start,
						isOfferReady(rule, offer),
						game + " " + seats,
					);
					if (game === "collect") {
						assert.deepEqual(setup.counts, offer.menu);
						if (!setup.start) {
							assert.equal(setup.reason, true);
							await page.click(".area-chips .chip[data-area=all]");
							await page.press(
								"#start",
								() => document.querySelector("#main").dataset.screen === "play",
							);
							await page.until(
								() => !document.querySelector("#table[data-moving]"),
								"Collect completes its six-card deal",
							);
							assert.ok(
								await page.read(
									(size) =>
										[
											...document.querySelectorAll(".seat:not([hidden]) .hand"),
										].every(
											(hand) =>
												hand.querySelectorAll("li[data-card]").length === size,
										),
									COLLECT_OPENING_HAND,
								),
							);
						}
					}
				}
			}
		},
	);

	test("Last card keeps the actor with the question and Continue", async () => {
		await page.open("?state=played");
		const ring = ".seat[aria-current=true]";
		const responder = await page.read(
			(selector) => document.querySelector(selector)?.dataset.seat,
			ring,
		);
		assert.ok(responder, "The question keeps the seat in turn marked");
		const portrait = await page.read(
			(ring) => document.querySelector(ring + " .portrait").outerHTML,
			ring,
		);
		await page.press(move("pick"), enabled, move("confirm"));
		await page.press(move("confirm"), exists, move("next"));
		const actor = JSON.parse(
			(await page.active(move("next"))).dataset.move,
		).seat;
		assert.equal(actor, responder);
		// the signs of the turn (outline, open hand, pool) stay on the seat whose question it is until the answer's window has closed; the window's
		// line still names the owner of Next
		assert.equal(
			await page.read(
				(selector) => document.querySelector(selector)?.dataset.seat,
				ring,
			),
			responder,
		);
		assert.ok(
			await page.read(
				(actor) =>
					document
						.querySelector(".question-turn")
						.textContent.includes(
							document.querySelector('.seat[data-seat="' + actor + '"] .who b')
								.textContent,
						),
				actor,
			),
		);
		assert.equal(
			await page.read(
				() => document.querySelector(".question-portraits .portrait").outerHTML,
			),
			portrait,
		);
	});

	for (const game of ["ladder", "flash"])
		test(
			game +
				" keeps the named actor and pins Right and Missed below the reading",
			async () => {
				const missed = QUESTION + " [data-verdict-pick=wrong]";
				await page.open(
					"?game=" +
						game +
						"&state=shown" +
						(game === "ladder" ? "&answers=aloud" : ""),
				);
				await page.active(".question-content .answer-line");
				const marks = await page.read(() => {
					const footer = document.querySelector(".question-actions");
					const body = document.querySelector(".question-body");
					const buttons = [...footer.querySelectorAll("button")];
					const actor = document.querySelector(".seat[aria-current=true]");
					if (body.scrollHeight === body.clientHeight)
						body.style.maxBlockSize = body.clientHeight / 2 + "px";
					const reading = document.querySelector(".question-content");
					const top = reading.getBoundingClientRect().top;
					const before = buttons.map(
						(button) => button.getBoundingClientRect().top,
					);
					body.scrollTop = body.scrollHeight;
					return {
						before,
						after: buttons.map((button) => button.getBoundingClientRect().top),
						distance: body.scrollTop,
						moved: top - reading.getBoundingClientRect().top,
						labels: buttons.map((button) => button.textContent),
						actor: actor.dataset.seat,
						verdictSeat: JSON.parse(buttons[0].dataset.move).seat,
					};
				});
				assert.deepEqual(marks.labels, ["Missed", "Right"]);
				assert.equal(marks.actor, marks.verdictSeat);
				assert.deepEqual(marks.after, marks.before);
				assert.ok(Math.abs(marks.moved - marks.distance) <= WHOLE_PIXEL);
				assert.ok(
					marks.distance > 0,
					"The question body scrolls when the answer exceeds the available height",
				);
				await page.press(missed, exists, move("next"));
				assert.equal(
					(await page.active(".question-verdict")).text.trim(),
					"Missed",
				);
			},
		);

	for (const game of ["last-card", "collect", "ladder", "flash"]) {
		const flashSeeds = game === "flash" ? FLASH_PLATE_DEAL_SEEDS : {};
		for (const seats of MULTIPLAYER_SEATS) {
			const name = `FM3.02 ${Object.hasOwn(flashSeeds, seats) ? "LM.03 " : ""}${game} has disjoint slots and fully reachable controls with ${seats} seats`;
			const prepare = async () => {
				await page.open();
				const flashSeed = flashSeeds[seats];
				const seeds = {
					"last-card": LAST_CARD_PLATE_SEEDS,
					ladder: LADDER_PLATE_SEEDS,
					flash: flashSeeds,
				};
				const seed = seeds[game]?.[seats] ?? 1;
				await page.read((seed) => {
					crypto.getRandomValues = (values) => values.fill(seed);
				}, seed);
				const firstSeatName =
					flashSeed === undefined ? undefined : WRAPPING_FLASH_SEAT_NAME;
				const position = await startPublicGame(page, game, seats, {
					firstSeatName,
				});
				assert.equal(position.seats.length, seats);
				const hand = position.zones["hand:" + position.turnSeat];
				if (game === "last-card") {
					for (const id of position.zones.deck.splice(
						0,
						CROWDED_HAND_SIZE - hand.length,
					)) {
						hand.push(id);
						applyQuestionBinding(position, id, () => 0);
					}
					assert.equal(hand.length, CROWDED_HAND_SIZE);
					assert.ok(
						forestEngine(game).isCheckpointValid(position),
						"the full hand must be a valid checkpoint",
					);
					await restore(page, position);
				}
				await page.until(
					() => !document.querySelector("#table .dealing-card"),
					"The opening deal did not settle",
				);
				const saved = await readSaved(page);
				const playable = forestEngine(game)
					.listLegalActions(saved)
					.filter((action) => hand?.includes(action.id));
				return { playable, hand, position };
			};
			for (const view of TABLE_VIEWPORTS)
				testAtViews(
					name,
					[view],
					async ({ width, mobile }, { playable, hand, position }) => {
						await page.until(
							(wide) =>
								document
									.querySelector(".seat:not([hidden])")
									.hasAttribute("data-place") === wide,
							"The hands did not settle at the new width",
							!mobile,
						);
						await page.read(() =>
							window.scrollTo({ top: 0, behavior: "instant" }),
						);
						// a focused card lifts above its neighbour, so the hands at rest are measured with the focus off the cards
						await page.read(() => document.activeElement?.blur());
						await page.read(settledHands);
						const exposed = mobile ? PHONE_HAND_STEP : COMPACT_CARD_TARGET;
						const result = await page.read(
							measureTableSlots,
							CARD_TARGET,
							exposed,
							CORNER_INSET,
							WHOLE_PIXEL,
							!mobile,
							game === "flash" && mobile,
							readForestEllipsis,
						);
						assert.deepEqual(
							result,
							{
								clipped: [],
								overlaps: [],
								misses: [],
								blocked: [],
								cut: [],
								cardsCut: [],
								seeThrough: [],
								cards: playable.length,
								faces: hand?.length ?? 0,
								plates: seats,
								centre: true,
								current: 1,
								flights: 0,
								horizontal: 0,
							},
							width +
								" wide, deal " +
								position.seed +
								": " +
								JSON.stringify(result),
						);
					},
					{ prepare },
				);
		}
	}

	testAtViews(
		"G1 Last card brings a focused overlapping card wholly into reach at a desktop",
		[DESKTOP_VIEWPORT],
		async () => {
			for (const address of [
				"?game=last-card&state=choose",
				"?state=choose&seats=2",
			]) {
				await page.open(address);
				const last = await page.read((selector) => {
					const buttons = [...document.querySelectorAll(selector)];
					return buttons.at(-1)?.closest("li")?.dataset.card;
				}, ".seat.is-turn .hand button[data-move]");
				assert.ok(last);
				const target =
					'.seat.is-turn .hand li[data-card="' + last + '"] button';
				await page.focus(target);
				await page.until(
					(selector, inset) => {
						const button = document.querySelector(selector);
						const { left, top, right, bottom } = button.getBoundingClientRect();
						return [
							[(left + right) / 2, (top + bottom) / 2],
							[left + inset, top + inset],
							[right - inset, top + inset],
							[left + inset, bottom - inset],
							[right - inset, bottom - inset],
						].every(([x, y]) =>
							button.contains(document.elementFromPoint(x, y)),
						);
					},
					address + ": all five points on the focused card must be reachable",
					target,
					CORNER_INSET,
				);
			}
		},
	);

	test("G1 Last card offers the suit buttons and suspends hand controls during a suit choice", async () => {
		await page.open("?state=suit");
		assert.equal(
			await page.read(
				() => document.querySelector("#table .seat.is-turn .hand").inert,
			),
			true,
		);
		assert.equal(
			await page.read(
				() =>
					[...document.querySelectorAll(".suits button")].filter(
						(button) => !button.disabled,
					).length,
			),
			SUITS,
		);
		await page.pointer('.suits button[data-suit="leaf"]');
		await page.until(
			() => document.querySelector("#table").dataset.state === "choose",
			"The suit choice did not finish",
		);
		assert.equal(
			await page.read(
				() => document.querySelector("#table .seat.is-turn .hand").inert,
			),
			false,
		);
	});

	test("each opening deal shows its first mover, animates all cards and leaves the dealt faces in place", async () => {
		for (const game of ["last-card", "collect", "ladder", "flash"]) {
			await page.open();
			const position = await startPublicGame(page, game, FOUR_SEATS);
			const cards =
				game === "flash"
					? position.zones.laid.length
					: position.seats.reduce(
							(sum, { id }) => sum + position.zones["hand:" + id].length,
							0,
						);
			assert.ok(cards > 0, game + " opening receipts");
			const first = await page.read(
				() =>
					document.querySelector("#table .seat[aria-current=true]").dataset
						.seat,
			);
			assert.equal(first, position.starter, game);
			await page.until(
				(count) =>
					document.querySelectorAll("#table .dealing-card").length === count,
				"The opening did not animate all " + cards + " cards for " + game,
				cards,
			);
			await page.until(
				() => !document.querySelector("#table .dealing-card"),
				"The opening deal did not finish for " + game,
			);
			const board = game === "flash";
			const visible = board
				? ".flash-board .card"
				: ".seat[aria-current=true] .hand .card";
			const settled = await page.read((selector) => {
				const faces = [...document.querySelectorAll(selector)];
				return {
					count: faces.length,
					visible: faces.every((face) =>
						face.checkVisibility({
							opacityProperty: true,
							visibilityProperty: true,
						}),
					),
				};
			}, visible);
			assert.deepEqual(
				settled,
				{
					count: board ? cards : position.zones["hand:" + first].length,
					visible: true,
				},
				game,
			);
		}
	});

	test("waiting hand discloses its cards on a phone and the acting hand stays in its slot", async () => {
		await page.open("?state=choose");
		const waiting = "#table .seat:not(.is-turn):not([hidden])";
		const toggle = waiting + " .hand-toggle";
		assert.equal(
			await page.read(
				(selector) => document.querySelector(selector).checkVisibility(),
				waiting + " .hand",
			),
			false,
		);
		const before = await page.read(
			() =>
				document.querySelector(".seat.is-turn .hand").getBoundingClientRect()
					.top + scrollY,
		);
		await page.press(toggle, shownWaitingHand, waiting);
		assert.ok(
			await page.read(
				(selector) =>
					Boolean(document.querySelector(selector + " .hand .card")),
				waiting,
			),
		);
		assert.equal(
			await page.read(
				() =>
					document.querySelector(".seat.is-turn .hand").getBoundingClientRect()
						.top + scrollY,
			),
			before,
		);
		await page.press(
			toggle,
			(selector) =>
				document.querySelector(selector).getAttribute("aria-expanded") ===
				"false",
			toggle,
		);
	});

	testAtViews(
		"Ladder keeps the four rung bars at rest, during a question, after a verdict and through Pause",
		TABLE_VIEWPORTS,
		async ({ width }) => {
			for (const state of [
				"choose",
				"question",
				"up",
				"down",
				"stay",
				"late",
				"paused",
			]) {
				await page.open("?game=ladder&state=" + state);
				const reading = await page.read(() => {
					const slots = [
						...document.querySelectorAll(".seat:not([hidden]) .rung-bar"),
					];
					return {
						all: slots.length,
						visible: slots.every((slot) => {
							const progress = slot.querySelector("progress"),
								rect = progress.getBoundingClientRect();
							return (
								slot.checkVisibility() &&
								rect.width > 0 &&
								rect.height > 0 &&
								progress.value <= progress.max &&
								slot.closest(".plate").querySelector(".score").textContent ===
									"Rung " + progress.value + " of " + progress.max
							);
						}),
						board: !!document.querySelector(".ladders"),
						source: document
							.querySelector(".deck")
							.checkVisibility({ visibilityProperty: true }),
					};
				});
				assert.deepEqual(
					reading,
					{ all: FOUR_SEATS, visible: true, board: false, source: true },
					state + " " + width,
				);
			}
		},
	);

	test("Last card draws a place only after seats differ and keeps the joker controls clear", async () => {
		await page.open("?state=choose&seats=2");
		// the deck and the clock's plate carry count badges of the same class, which are no seat's place
		assert.equal(
			await page.read(
				() =>
					document.querySelectorAll("#table .plate .place-mark:not([hidden])")
						.length,
			),
			0,
		);
		await page.open("?state=suit");
		const result = await page.read(() => {
			const suits = [...document.querySelectorAll(".suits button")].filter(
				(button) => !button.disabled,
			);
			return {
				count: suits.length,
				hits: suits.every((button) => {
					const { left, right, top, bottom } = button.getBoundingClientRect();
					return button.contains(
						document.elementFromPoint((left + right) / 2, (top + bottom) / 2),
					);
				}),
			};
		});
		assert.ok(result.count >= 2);
		assert.equal(result.hits, true);
	});

	testAtViews(
		"RM.03 Pause and Play on and Escape each return focus to the same card",
		TABLE_VIEWPORTS,
		async () => {
			for (const game of ["last-card", "collect", "ladder", "flash"]) {
				const state =
					game === "flash" ? "pick" : game === "collect" ? "ready" : "choose";
				await page.open("?game=" + game + "&state=" + state);
				const card =
					game === "flash"
						? ".flash-board button[data-move]"
						: ".seat.is-turn .pick:has([data-playable])";
				await page.focus(card);
				const id = await page.read(
					() =>
						document.activeElement.closest("li")?.dataset.card ??
						document.activeElement.className,
				);
				await page.click("#pause");
				await page.until(
					() => Boolean(document.querySelector("#table").dataset.cover),
					"Expected table to pause",
				);
				await page.press(
					PLAY_ON,
					() => !document.querySelector("#table").dataset.cover,
				);
				assert.equal(
					await page.read(
						() =>
							document.activeElement.closest("li")?.dataset.card ??
							document.activeElement.className,
					),
					id,
					game,
				);
			}
			await page.open("?game=ladder&state=choose");
			const second = await page.read(() => {
				const card = document.querySelectorAll(
					".seat.is-turn .pick:has([data-playable])",
				)[1];
				card?.focus();
				return card?.closest("li").dataset.card;
			});
			assert.ok(second, "Expected a second playable Ladder card");
			await page.key("Escape");
			await page.until(
				() => Boolean(document.querySelector("#table").dataset.cover),
				"Escape did not pause the table",
			);
			await page.key("Escape");
			await page.until(
				() => !document.querySelector("#table").dataset.cover,
				"Escape did not resume the table",
			);
			assert.equal(
				await page.read(
					() => document.activeElement.closest("li")?.dataset.card,
				),
				second,
			);
		},
	);

	testAtViews(
		"the twenty cards of the Flash board stand whole in the window at 1440 by 900 and reach by scrolling the page at 360 by 740",
		TABLE_VIEWPORTS,
		async ({ width, mobile }) => {
			await page.open("?game=flash&state=pick&seats=4");
			await page.until(
				exists,
				"Expected the complete Flash board",
				".flash-board button",
			);
			const result = await page.read(
				(target, rounding) => {
					const board = document.querySelector(".flash-board");
					const seats = [...document.querySelectorAll(".seat .plate")];
					const controls = [
						...document.querySelectorAll(".table .tools :is(button,a[href])"),
					];
					const bounds = (element) => element.getBoundingClientRect();
					const fits = (element) => {
						const box = bounds(element);
						return (
							box.top >= 0 &&
							box.left >= 0 &&
							box.right <= innerWidth &&
							box.bottom <= innerHeight &&
							box.width > 0 &&
							box.height > 0
						);
					};
					const root = document.documentElement;
					return {
						slots: board.children.length,
						seats: seats.length,
						seatsInWindow: seats.filter(fits).length,
						controls: controls.length,
						fit: [...board.children].every(fits),
						controlsFit: controls.every(fits),
						targets: [...board.querySelectorAll("button")].every(
							(button) => bounds(button).height >= target,
						),
						scrollDown: root.scrollHeight - innerHeight,
						scrollAcross: root.scrollWidth - innerWidth,
						scrollBelowTable:
							root.scrollHeight -
							Math.max(
								innerHeight,
								bounds(document.querySelector("#table")).bottom,
							),
						footHeight: bounds(document.querySelector(".foot")).height,
						names: seats.every((plate) =>
							[...plate.querySelectorAll(".who .name-word")].every((word) => {
								const range = document.createRange();
								range.selectNodeContents(word);
								const [box, ...rest] = range.getClientRects(),
									slot = plate.getBoundingClientRect();
								return (
									box &&
									!rest.length &&
									box.left >= slot.left &&
									box.right <= slot.right
								);
							}),
						),
						cards: [...board.querySelectorAll("li .card")].map((card) => ({
							area: card.querySelector(".caption").textContent,
							field: card
								.querySelector(".caption")
								.dataset.field.match(/id=([^\]]+)/)[1],
							fit:
								card.querySelector(".caption").scrollWidth <=
								card.querySelector(".caption").clientWidth + rounding,
						})),
						records: new Set(
							[...board.children].map((tile) => tile.dataset.recordId),
						).size,
						worths: [...board.querySelectorAll(".rank.worth")].every((points) =>
							/^\d+$/.test(points.textContent),
						),
						loose: document.querySelector(".flash-unit"),
					};
				},
				CARD_TARGET,
				WHOLE_PIXEL,
			);
			assert.equal(result.slots, FLASH_BOARD_BY_SEATS[FOUR_SEATS - 1]);
			assert.equal(result.seats, FOUR_SEATS, width + " seats");
			if (!mobile)
				assert.equal(
					result.seatsInWindow,
					FOUR_SEATS,
					width + " seats in the window",
				);
			assert.equal(result.controls, TABLE_CONTROLS, width + " controls");
			assert.equal(result.controlsFit, true, width + " controls");
			assert.equal(result.targets, true, width + " card targets");
			assert.equal(result.scrollAcross, 0, width + " page overflow sideways");
			assert.equal(result.cards.length, FLASH_BOARD_BY_SEATS[FOUR_SEATS - 1]);
			assert.ok(
				result.cards.every(
					(card) => card.fit && card.area === forest.areaNames[card.field],
				),
				JSON.stringify(result.cards),
			);
			assert.ok(result.names, width + " full seat names");
			assert.equal(result.worths, true);
			assert.equal(result.loose, null, "no loose word over the board");
			assert.equal(result.records, FLASH_BOARD_BY_SEATS[FOUR_SEATS - 1]);
			if (mobile) {
				assert.ok(result.scrollDown > 0, "the board scrolls as the page");
			} else {
				assert.equal(result.fit, true, "the whole board stands in the window");
				assert.ok(
					Math.abs(result.scrollDown - result.footHeight) <= WHOLE_PIXEL &&
						result.scrollBelowTable >= result.footHeight - WHOLE_PIXEL,
					"only the footer lies below the playing window",
				);
			}
		},
	);

	testAtViews(
		"each Ladder hand uses equal full faces and keeps every card's area on its caption visible",
		TABLE_VIEWPORTS,
		async ({ width, mobile }) => {
			await page.open("?game=ladder&state=choose&seats=4");
			await page.active(".hand button[data-move]");
			await page.until(
				(wide) =>
					document
						.querySelector(".seat:not([hidden])")
						.hasAttribute("data-place") === wide,
				"The caption lanes did not settle at the requested width",
				!mobile,
			);
			if (mobile) {
				const waiting = await page.read(() =>
					[
						...document.querySelectorAll(".seat:not(.is-turn) .hand-toggle"),
					].map((button) => button.closest(".seat").dataset.seat),
				);
				for (const seat of waiting)
					await page.click('.seat[data-seat="' + seat + '"] .hand-toggle');
			}
			await page.read(() => window.scrollTo({ top: 0, behavior: "instant" }));
			await page.read(settledHands);
			const hands = await page.read(
				(sampleShares) =>
					[...document.querySelectorAll(".seat .hand")].map((hand) =>
						[...hand.querySelectorAll(".card")].map((face) => {
							face.scrollIntoView({
								block: "center",
								inline: "center",
								behavior: "instant",
							});
							const label = face.querySelector(".caption");
							const bounds = label?.getBoundingClientRect();
							const hasClearCaption =
								!hand.checkVisibility() ||
								(Boolean(bounds) &&
									sampleShares.every((share) =>
										face.contains(
											document.elementFromPoint(
												bounds.left + bounds.width * share,
												bounds.top + bounds.height / 2,
											),
										),
									));
							return {
								width: face.offsetWidth,
								height: face.offsetHeight,
								turn: face.closest(".seat").classList.contains("is-turn"),
								suit: !!face.querySelector(".corner .sign use"),
								rank: !!face.querySelector(".corner .rank")?.textContent,
								label:
									!hand.checkVisibility() ||
									(!!bounds &&
										bounds.width > 0 &&
										bounds.height > 0 &&
										getComputedStyle(label).clipPath === "none"),
								visible:
									hasClearCaption &&
									(!hand.checkVisibility() ||
										(bounds && bounds.left >= 0 && bounds.right <= innerWidth)),
								fullName:
									!face.closest("button") ||
									face
										.closest("button")
										.getAttribute("aria-label")
										?.includes(label.textContent),
								wholeWords: getComputedStyle(label).overflowWrap === "normal",
								concealed: !face.querySelector(
									".service-name,.long-name,.caption img,.caption .letter-tile",
								),
							};
						}),
					),
				LADDER_CAPTION_SAMPLE_SHARES,
			);
			assert.deepEqual(
				hands.map((hand) => hand.length),
				Array(FOUR_SEATS).fill(LADDER_HAND),
			);
			const faces = hands.flat();
			const seen = faces.filter((face) => face.width > 0);
			assert.ok(seen.length >= LADDER_HAND);
			const sizes = (turn) =>
				new Set(
					seen.filter((face) => face.turn === turn).map((face) => face.width),
				);
			assert.equal(sizes(true).size, 1);
			assert.equal(sizes(false).size, 1);
			const [[acting], [waiting]] = [sizes(true), sizes(false)];
			assert.ok(
				mobile ? acting === waiting : acting > waiting,
				JSON.stringify({ acting, waiting }),
			);
			assert.ok(
				seen.every(
					(face) =>
						face.width >= CARD_TARGET &&
						face.suit &&
						face.rank &&
						face.label &&
						face.visible &&
						face.concealed &&
						face.fullName &&
						face.wholeWords,
				),
				JSON.stringify({ width, seen }),
			);
		},
	);

	for (const [game, length, card] of [
		["ladder", SHORTEST_LADDER_HEIGHT, ".hand button[data-move]"],
		["flash", null, ".flash-board button"],
	]) {
		const isFlash = game === "flash";
		for (const seats of isFlash ? FLASH_SEAT_COUNTS : BOARD_CASE_SEATS) {
			const name = isFlash
				? "F10 Flash plays and resumes a durable game for " + seats + " seats"
				: game +
					" plays and resumes the shortest durable game for " +
					seats +
					" seats";
			testAtViews(
				name,
				isFlash ? TABLE_VIEWPORTS : [PHONE_VIEWPORT],
				async () => {
					await page.open();
					assert.equal(await readSaved(page), null);
					if (isFlash)
						await page.read((seed) => {
							crypto.getRandomValues = (values) => values.fill(seed);
						}, FLASH_RELOAD_SEED);
					await page.click(".game-open[data-game=" + game + "]");
					await page.click('#set input[name=seats][value="' + seats + '"]');
					await page.click('#set[data-page="1"] .set-next');
					await page.click("#set input[name=answers][value=aloud]");
					if (isFlash) {
						assert.equal(
							await page.read(
								() =>
									document
										.querySelector("#set input[name=length]:checked")
										?.checkVisibility() ?? false,
							),
							false,
						);
					} else {
						await page.click('#set input[name=length][value="' + length + '"]');
					}
					await page.press("#start", forestControl, card, "read");
					const boardSize = FLASH_BOARD_BY_SEATS[seats - 1];
					const boards =
						ruleBook.games.flash.boardCountBySeats["forSeats" + seats];
					const turns = isFlash
						? boardSize * boards
						: length * seats * LADDER_TURN_ALLOWANCE;
					if (isFlash) {
						assert.equal((await readSaved(page)).zones.laid.length, boardSize);
						const marker = await page.read(
							() => document.querySelector(".card-figure").textContent,
						);
						// the figure counts the boards left, as the deck games count their decks
						assert.equal(marker, boards === 2 ? "Board 2 of 2" : "");
					}
					const starter = JSON.parse(
						(await page.active(card)).dataset.move,
					).seat;
					const names = await readNames(page, await readSaved(page));
					let last, lastAction;
					for (let turn = 0; turn < turns; turn++) {
						if (!isFlash && (await page.read(shown, "#draw-card")))
							await page.press("#draw-card", enabled, card);
						const selected = await page.active(card);
						const { id, seat } = JSON.parse(selected.dataset.move);
						await page.press(card, forestControl, move("show"), "read");
						if (turn === 0 || (isFlash && boards === 2 && turn === boardSize)) {
							const saved = await readSaved(page);
							assert.equal(saved.game, game);
							assert.equal(saved.question.placeId ?? saved.question.slotId, id);
							assert.ok(saved.revision > 0);
							if (isFlash && turn === boardSize) {
								assert.equal(
									await page.read(
										() => document.querySelector(".card-figure").textContent,
									),
									"Board 1 of 2",
								);
								assert.ok(
									await page.read(() =>
										document
											.querySelector(".card-figure")
											.hasAttribute("data-last-deck"),
									),
								);
								assert.equal(saved.zones.laid.length, boardSize);
							}
							if (isFlash) {
								assert.equal(saved.seed, FLASH_RELOAD_SEED);
								assert.equal(
									await page.read((key) => localStorage.getItem(key), GAME_KEY),
									FLASH_GAME_KEY,
								);
							}
							await page.reload();
							await waitForRestoredQuestion(page, saved);
							assert.equal((await page.active(TABLE)).dataset.cover, "paused");
							const paused = await readSaved(page);
							assert.equal(paused.tableId, saved.tableId);
							assert.deepEqual(paused.question, saved.question);
							await page.press(PLAY_ON, exists, move("show"));
							assert.equal(
								(await page.active(".question-panel")).dataset.card,
								saved.question.id,
							);
						}
						await page.press(move("show"), exists, move("mark"));
						await page.press(
							QUESTION +
								" [data-verdict-pick=" +
								(seat === starter ? "right" : "wrong") +
								"]",
							exists,
							move("next"),
						);
						last = await readSaved(page);
						if (isFlash && turn === (boards - 1) * boardSize) {
							assert.equal(last?.phase, "judged");
							await page.reload();
							await waitForRestoredQuestion(page, last);
							assert.deepEqual((await readSaved(page)).question, last.question);
							await page.press(PLAY_ON, exists, move("next"));
						}
						lastAction = JSON.parse(
							(await page.active(move("next"))).dataset.move,
						);
						const terminal = isFlash
							? turn === turns - 1
							: Boolean(
									forestEngine(game).applyTableAction(last, {
										...lastAction,
										tableId: last.tableId,
										revision: last.revision,
										now: last.runningSince ?? 0,
									}).table.endReason,
								);
						await page.press(
							move("next"),
							terminal
								? () => document.querySelector("main").dataset.screen === "end"
								: hidden,
							QUESTION,
						);
						if (terminal) break;
					}
					await page.active("#end-again");
					await assertEnding(page, last, lastAction, names);
					assert.equal(await readSaved(page), null);
				},
			);
		}
	}

	test("an ordinary Last card miss gives the explanation and owes one deck press after Continue", async () => {
		await page.open("?state=wrong");
		assert.equal(
			await page.read(
				() => document.querySelectorAll(".question-content .effect").length,
			),
			0,
		);
		await page.active(".question-content .why .from");
		await page.active(".question-content .verdict-wrong");
		await page.press(move("next"), shown, "#draw-card");
		const before = await page.read(() =>
			Number(document.querySelector(".deck-left").textContent),
		);
		await page.press(
			"#draw-card",
			(target) =>
				!document.querySelector("#table[data-moving]") &&
				Number(document.querySelector(".deck-left").textContent) === target,
			before - 1,
		);
		assert.equal(await page.read(shown, "#draw-card"), false);
	});

	test("a spoken Last card judgement focuses the ask again", async () => {
		await page.open("?state=shown&answers=aloud");
		await page.press("[data-verdict-pick=right]", exists, move("next"));
		await page.until(
			(selector) => document.activeElement === document.querySelector(selector),
			"The verdict did not return focus to the ask",
			HEADING,
		);
	});

	for (const [game, query] of [
		["last-card", "?state=signal30"],
		["collect", "?game=collect&state=signal30"],
		["ladder", "?game=ladder&state=signal30"],
		["flash", "?game=flash&state=signal30"],
	]) {
		test(
			"the first warning offers no control that changes the time, and Pause and Play on leave none, in " +
				game,
			async () => {
				await page.open(query);
				const timeControls =
					QUESTION + " [data-extend], " + QUESTION + " .timer-bar button";
				assert.equal(await page.read(exists, timeControls), false);
				await page.pointer("#pause");
				await page.until(hidden, "Question did not pause", QUESTION);
				await page.pointer(PLAY_ON);
				await page.until(
					() => !document.querySelector("#question-window").hidden,
					"Question did not return",
					QUESTION,
				);
				assert.equal(await page.read(exists, timeControls), false);
			},
		);
	}

	test("Flash keeps its chosen answer time through a reload and records active time and a verdict", async () => {
		await page.open();
		await page.click(".game-open[data-game=flash]");
		await page.click('#set[data-page="1"] .set-next');
		await page.click(
			'#set input[name=timer][value="' + SHORTEST_FLASH_ANSWER_SECONDS + '"]',
		);
		await page.press("#start", forestControl, ".flash-board button", "read");
		await page.press(".flash-board button", shown, QUESTION);
		const before = await readSaved(page);
		assert.equal(before.answerMs, SHORTEST_FLASH_ANSWER_MS);
		assert.ok(
			before.answerLeftMs > 0 &&
				before.answerLeftMs <= SHORTEST_FLASH_ANSWER_MS,
		);
		await page.reload();
		await waitForRestoredQuestion(page, before);
		await page.press(PLAY_ON, shown, QUESTION);
		const resumed = await readSaved(page);
		assert.equal(resumed.question.id, before.question.id);
		assert.ok(
			resumed.answerLeftMs > 0 && resumed.answerLeftMs <= before.answerLeftMs,
		);
		assert.equal(
			await page.read(exists, QUESTION + " .question-timer .timer-figure"),
			true,
		);
		assert.equal(await page.read(exists, QUESTION + " [data-extend]"), false);
		await page.until(
			(key) =>
				JSON.parse(localStorage.getItem(localStorage.getItem(key))).activeMs >
				0,
			"Active time did not advance",
			GAME_KEY,
		);
		const question = forest.cards.find(
			(card) => card.id === resumed.question.id,
		);
		for (const [index, choice] of resumed.question.choices.entries())
			if (question.right.includes(choice))
				await page.click(`[aria-labelledby="board-choice-${index}"]`);
		await page.press(move("confirm"), exists, move("next"));
		const judged = await readSaved(page);
		assert.equal(judged.results.at(-1).outcome, "right");
		assert.equal(judged.answerLeftMs, null);
		assert.ok(judged.activeMs > before.activeMs);
	});

	test("the Last card table shows the played rank, printed suit and no follow disc during the first question", async () => {
		await page.open("?state=played");
		const shown = await page.read(() => {
			const window = document.querySelector("#question-window");
			const face = document.querySelector("#table .pile .last-card-face");
			const marker = document.querySelector("#table .pile .sp-suit");
			return {
				rank: face?.querySelector(".rank").textContent,
				suit: face?.querySelector(".corner .sign").dataset.suit,
				followVisible: Boolean(
					marker?.checkVisibility({ visibilityProperty: true }),
				),
				deckMarker: Boolean(document.querySelector(".deck .sp-suit")),
				hasKind: Boolean(window.querySelector('[data-label^="kind."]')),
				repeatedFace: Boolean(window.querySelector(".card")),
			};
		});
		assert.match(shown.rank, /^(?:[2-9]|10|J|Q|K|A)$/);
		assert.match(shown.suit, /^(cone|leaf|acorn|mushroom)$/);
		assert.equal(shown.followVisible, false);
		assert.equal(shown.deckMarker, false);
		assert.equal(shown.hasKind, false);
		assert.equal(shown.repeatedFace, false);
	});

	test("Ladder opens the chosen hand card through its delegated control", async () => {
		await page.open("?game=ladder&state=choose");
		await page.press(
			".seat[aria-current=true] .hand button[data-move]",
			shown,
			QUESTION,
		);
		assert.ok((await page.active(HEADING)).text.trim());
		await page.active(QUESTION + " .confirm");
		await assertFocus(page, HEADING);
	});

	testAtViews(
		"C.A1 shows Captions on cards in the other three game settings",
		TABLE_VIEWPORTS,
		async () => {
			for (const game of ["last-card", "collect", "ladder", "flash"]) {
				await page.open("?step=3&game=" + game);
				const caption = await page.read(() =>
					document.querySelector(".caption-setting").checkVisibility(),
				);
				assert.equal(caption, game !== "collect", game);
			}
		},
	);

	testAtViews(
		"C.A2 and C.A4 Collect keeps the lower-left service icon whole in a seven-card hand",
		TABLE_VIEWPORTS,
		async ({ mobile }) => {
			await page.open("?game=collect&state=ready");
			const opening = await page.read(() => {
				const hand = document.querySelector(".seat.is-turn .hand");
				const second = document.querySelector(
					".seat:not(.is-turn) .hand li[data-card]",
				);
				const extra = second.cloneNode(true);
				extra.style.setProperty("--index", hand.children.length);
				const old = hand.children.length;
				hand.append(extra);
				window.dispatchEvent(new Event("resize"));
				return old;
			});
			assert.equal(
				opening,
				COLLECT_OPENING_HAND,
				"the game opens with six cards before the rail is stressed",
			);
			await page.read(() =>
				Promise.all(
					document
						.getAnimations()
						.filter((animation) => animation.effect?.target?.closest?.(".hand"))
						.map((animation) => animation.finished.catch(() => {})),
				),
			);
			const result = await page.read(() => {
				const hand = document.querySelector(".seat.is-turn .hand");
				const faces = [...hand.querySelectorAll(".collect-face")];
				const cards = faces.map((face) => face.getBoundingClientRect());
				const frames = faces.map((face) =>
					face.querySelector(".caption .icon-backing").getBoundingClientRect(),
				);
				const boxes = frames.every((icon, index) => {
					const card = cards[index];
					return (
						icon.left > card.left &&
						icon.right < card.left + card.width / 2 &&
						icon.top > card.top + card.height / 2 &&
						icon.bottom < card.bottom &&
						(!cards[index + 1] || icon.right <= cards[index + 1].left)
					);
				});
				return {
					count: cards.length,
					card: cards[0]?.width,
					step: cards[1]?.left - cards[0]?.left,
					boxes,
					oneRow: cards.every((card) => Math.abs(card.top - cards[0].top) <= 1),
					rails: hand.clientWidth,
					icons: faces.map(
						(face) => face.querySelectorAll(".icon-backing").length,
					),
				};
			});
			assert.equal(result.count, COLLECT_HAND);
			assert.deepEqual(result.icons, Array(COLLECT_HAND).fill(1));
			assert.ok(
				result.boxes,
				"every icon sits inside the lower-left corner, clear of the next card",
			);
			if (mobile)
				assert.deepEqual(
					[result.card, result.step, result.rails, result.oneRow],
					[COLLECT_PHONE_CARD, PHONE_HAND_STEP, COLLECT_PHONE_LANE, true],
				);
		},
	);

	for (const viewport of [DESKTOP_VIEWPORT, PHONE_VIEWPORT])
		testAtViews(
			"setup keeps Start pinned and puts the first area row with its heading at " +
				viewport.width,
			[viewport],
			async () => {
				const heights = [];
				for (const step of viewport.mobile
					? [GAME_STEP]
					: [TABLE_STEP, GAME_STEP]) {
					await page.open("?step=" + step + "&game=collect&seats=4");
					if (step === GAME_STEP)
						await page.until(
							() =>
								document
									.querySelector("#start")
									.getAttribute("aria-disabled") !== "true",
							"The length offer did not settle",
						);
					const layout = await page.read((step) => {
						const region = document.querySelector(".set-pages");
						const heading = region.querySelector(
							'[data-page-of="' + (step - 1) + '"] h3',
						);
						const foot = document
							.querySelector(".set-foot")
							.getBoundingClientRect();
						const chips = [
							...region.querySelectorAll(".area-chips .chip"),
						].filter((chip) => chip.checkVisibility());
						const areas = region.querySelector("#areas-head");
						const limit = region.getBoundingClientRect().bottom;
						const first = chips[0]?.getBoundingClientRect();
						const orphan =
							first &&
							areas.getBoundingClientRect().bottom <= limit &&
							first.bottom > limit;
						const after = heading.nextElementSibling;
						region.scrollTop = region.scrollHeight;
						// the window pads by the family inset and parts its footer by a gap and a rule, which the page's room gives up
						const probe = document.createElement("span");
						probe.style.cssText =
							"padding:var(--window-row-gap) var(--panel-padding);border-top:var(--line) solid";
						document.body.append(probe);
						const style = getComputedStyle(probe);
						const footerRoom =
							2 * parseFloat(style.paddingTop) +
							2 * parseFloat(style.paddingLeft) +
							parseFloat(style.borderTopWidth);
						probe.remove();
						return {
							gap:
								after.getBoundingClientRect().top -
								heading.getBoundingClientRect().bottom,
							footerRoom,
							orphan,
							lastArea:
								!chips.length ||
								chips.at(-1).getBoundingClientRect().bottom <= limit,
							foot: foot.top,
							footAfter: document
								.querySelector(".set-foot")
								.getBoundingClientRect().top,
						};
					}, step);
					heights.push(layout.gap);
					assert.ok(!layout.orphan && layout.lastArea, JSON.stringify(layout));
					assert.equal(layout.footAfter, layout.foot);
				}
				if (!viewport.mobile) assert.equal(heights[0], heights[1]);
				assert.ok(await page.read(inFirstScreen, "#start", CORNER_INSET));
				const chip = "#set .chip[data-area=storage]";
				const picked = await page.read(
					(selector) =>
						document.querySelector(selector).getAttribute("aria-pressed"),
					chip,
				);
				await page.click(chip);
				assert.notEqual(
					await page.read(
						(selector) =>
							document.querySelector(selector).getAttribute("aria-pressed"),
						chip,
					),
					picked,
				);
			},
		);

	test("the suit picker names its suit shapes accessibly", async () => {
		await page.open("?state=suit");
		const shapes = await page.read(() =>
			[...document.querySelectorAll(".suits button")].map((element) => {
				const suit = element.querySelector("svg[role=img]");
				return {
					name:
						suit?.getAttribute("aria-label") ||
						suit?.querySelector("title")?.textContent.trim(),
					text: element.innerText,
				};
			}),
		);
		assert.equal(shapes.length, SUITS);
		assert.ok(
			shapes.every((shape) => /^(Cone|Leaf|Acorn|Mushroom)$/.test(shape.name)),
		);
		for (const { text } of shapes)
			assert.doesNotMatch(
				text,
				/What it is|How it works|When to take it|Which to pick/,
			);
	});

	test("the actual ask is the focused question heading", async () => {
		await page.open("?state=played");
		assert.equal((await page.active(HEADING)).text, "Name the service.");
		await assertFocus(page, HEADING);
	});

	test("the answer retains its explanation and source without the repeated quote", async () => {
		await page.open("?state=wrong&face=back");
		assert.ok((await page.active(".why .from")).text.trim());
		await page.active(".why .source-links a");
		assert.equal(
			await page.read(exists, ".question-content blockquote"),
			false,
		);
	});

	for (const [query, selector] of [
		["?state=choose", ".seat.is-turn .hand .caption"],
		["?state=late", '[data-label="verdict.noAnswer"]'],
	])
		test("displays the word at " + query + " " + selector, async () => {
			await page.open(query);
			assert.ok((await page.active(selector)).text.trim());
		});

	const sceneStates = ["?state=signal60", "?state=picked"];
	const scenes = ["presses", "motion"]
		.flatMap((kind) => {
			const file = "cloudforest.json";
			const current = join(
				root,
				"tests",
				"browser",
				"cloudforest",
				kind,
				"scenes.json",
			);
			const path = existsSync(current)
				? current
				: join(root, "tests", kind, file);
			return JSON.parse(readFileSync(path, "utf8"));
		})
		.filter((scene) => sceneStates.includes(scene.state));
	for (const scene of scenes)
		test(scene.name, async () => {
			await page.open(scene.state);
			for (const { press: selector } of scene.steps) {
				await page.click(selector);
				await sleep(SCENE_WAIT);
				page.clean();
			}
		});

	test("FR.04 starts and restores a live table with unrelated address parameters", async () => {
		const query = "?game=unknown&sound=off&keep=reading";
		await page.open(query);
		assert.equal(
			await page.read(() => location.search),
			"?sound=off&keep=reading",
		);
		assert.equal(
			await readSaved(page),
			null,
			"The visit starts without a table",
		);
		const table = await startPublicGame(page, "ladder", 2);
		await page.until(
			() => document.querySelector("main").dataset.screen === "play",
			"Ladder did not start",
		);
		await page.active("#pause");
		assert.equal(
			await page.read(() => location.search),
			"?sound=off&keep=reading",
		);
		assert.equal(table.game, "ladder");
		await page.reload();
		assert.equal(
			(await readSaved(page))?.tableId,
			table.tableId,
			"The reload restores the same table",
		);
		assert.equal((await page.active(TABLE)).dataset.cover, "paused");
		await page.press(
			PLAY_ON,
			() => !document.querySelector("#table").dataset.cover,
		);
		assert.equal(
			(await readSaved(page))?.tableId,
			table.tableId,
			"Resume keeps the restored table",
		);
	});

	test("an unknown address starts in memory when browser storage cannot keep the table", async () => {
		await page.open("?game=unknown");
		await page.read((key) => {
			const write = Storage.prototype.setItem;
			Storage.prototype.setItem = {
				setItem(name, value) {
					if (name === key)
						throw new DOMException(
							"The checkpoint was refused",
							"QuotaExceededError",
						);
					return write.call(this, name, value);
				},
			}.setItem;
		}, GAME_KEY);
		await page.click(".game-open[data-game=ladder]");
		await page.click("#set .set-next");
		await page.click("#start");
		await page.until(
			() =>
				document.querySelector("#set").hidden &&
				document.querySelector(".page-notice:popover-open"),
			"Start did not show the storage notice",
		);
		assert.equal(
			await page.read(() => document.querySelector("main").dataset.screen),
			"play",
		);
		assert.equal(await readSaved(page), null);
	});

	test("catalogue, setup and deck omit visible remaining counts", async () => {
		await page.open();
		assert.deepEqual(
			await page.read(() =>
				[...document.querySelectorAll(".games .game-open")].map(
					(button) => button.dataset.game,
				),
			),
			["last-card", "ladder", "collect", "flash"],
		);
		assert.doesNotMatch(await page.words("#setup"), REMAINING);
		await page.click(".game-open[data-game=ladder]");
		for (const step of ["1", "2"]) {
			await page.until(
				forestControl,
				"Ladder did not open setup page " + step,
				'#set[data-page="' + step + '"]',
				"read",
			);
			assert.doesNotMatch(await page.words("#set", { step }), REMAINING);
			if (step !== "2") await page.click("#set .set-next");
		}
		await page.active("#start");
		for (const file of ["rules-last-card.html", "rules-flash.html"]) {
			await page.open("", { file });
			assert.doesNotMatch(await page.words("main"), REMAINING);
		}
	});

	test("the remaining instructions still lead to choices, the spoken ask and Next", async () => {
		for (const [query, control] of [
			["?state=played", ".confirm"],
			["?game=ladder&state=question", ".confirm"],
			["?game=collect&state=question", ".confirm"],
			["?state=played&answers=aloud", ".show-ans"],
			["?game=collect&state=right", "[data-game-go=next]"],
		]) {
			await page.open(query);
			await page.active(QUESTION + " " + control);
			const { gameState: phase } = (await page.active(TABLE)).dataset;
			const words = await page.words(QUESTION, { phase });
			assert.ok(words.trim(), query);
			assert.doesNotMatch(words, REMOVED_INSTRUCTIONS, query);
			if (query.includes("aloud")) assert.match(words, /Say your answer aloud/);
			if (query.includes("result")) assert.match(words, /Correct answer:/);
		}
	});

	test("picked and spoken answers keep the labels in the question window", async () => {
		await page.open("?state=played&seats=2");
		assert.equal((await page.active(TABLE)).dataset.seats, "2");
		await page.read(() => {
			window.questionBeforeConfirm = document.querySelector("#question-window");
		});
		await page.press(
			QUESTION + " .choices button",
			enabled,
			QUESTION + " .confirm",
		);
		assert.doesNotMatch(await page.words(QUESTION), /Change until you confirm/);
		const answer = () =>
			document.querySelector("#table").dataset.questionFace === "answer";
		await page.press(QUESTION + " .confirm", answer);
		assert.ok(
			await page.read(
				() =>
					window.questionBeforeConfirm ===
					document.querySelector("#question-window"),
			),
		);
		await page.until(
			(selector) => document.activeElement === document.querySelector(selector),
			"The picked verdict did not return focus to the ask",
			HEADING,
		);
		const words = await page.words(QUESTION);
		assert.match(words, /Your answer:/);
		assert.match(words, /Correct answer:/);
		await page.active(move("next"));

		await page.open("?state=played&answers=aloud");
		await page.press(QUESTION + " .show-ans", answer);
		assert.match(await page.words(QUESTION), /Correct answer:/);
		await page.active(QUESTION + " [data-verdict-pick=right]");
	});

	forestWindowCases({ test, testAtViews, page, tab, built });
	return cases;
};

const _pageAddress = (built) => {
	return pathToFileURL(join(built, "index.html")).href;
};
