// Exercise the table as it is presented to a player.

import assert from "node:assert/strict";
import {
	CURRENT_GAME_KEY,
	findCheckpointKey,
} from "../../../../src/cloudforest/adapters/checkpoint-keys.mjs";
import {
	forest,
	ruleBook,
} from "../../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { lastCardGame } from "../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { buildReviewPosition as reviewPosition } from "../../../../src/cloudforest/build/review-states/review-position.mjs";
import { CHECKPOINT_INTERVAL_MS } from "../../../../src/cloudforest/config/checkpoint.mjs";
import { buildSeatsForTable } from "../../../../src/cloudforest/engine/table-seats.mjs";
import { buildTableEngine as tableEngine } from "../../../../src/cloudforest/features/table/engine/table.mjs";
import { buildSeededRandom } from "../../../../src/shared/adapters/build-seeded-random.mjs";
import { sleep } from "../../shared/support/browser-session.mjs";
import { test } from "../../shared/support/register-case.mjs";
import { forestIndex, openTable } from "../support/table-page.mjs";
import { openTablePreview } from "../support/table-preview.mjs";
import { registerDealAndPileMotionCases } from "./register-deal-and-pile-motion-cases.mjs";
import { registerLanternShuffleAndSavedMotionCases } from "./register-lantern-shuffle-and-saved-motion-cases.mjs";
import { registerLastCardFlightCases } from "./register-last-card-flight-cases.mjs";

const FOLLOW_CONE_PATTERN = /Follow Cone$/;

readPageInputs();

const openingFor = (rank) => {
	const area = "storage";
	const engine = tableEngine({
		checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
		game: lastCardGame,
		rule: ruleBook.games["last-card"],
		shared: ruleBook.shared,
		seeded: buildSeededRandom,
		areaOrder: [area],
		cards: forest.cards.filter((card) => card.area === area),
		fingerprint: forest.fingerprint,
	});
	const seats = buildSeatsForTable(3, ["fox", "owl", "hare"]);
	const draft = {
		game: "last-card",
		way: "aloud",
		seats,
		areas: [area],
		answerSeconds: 120,
	};
	for (let seed = 0; seed < 256; seed++) {
		const { table } = engine.start(draft, {
			now: 0,
			seed,
			tableId: "landing-test",
		});
		const play = engine
			.listLegalActions(table)
			.find(
				({ id }) =>
					table.cardPlaces[id]?.rank === rank &&
					table.cardPlaces[id].suit === "leaf",
			);
		if (!play) continue;
		const next =
			seats[
				(seats.findIndex((seat) => seat.id === table.turnSeat) + 1) %
					seats.length
			].id;
		if (
			!table.zones[`hand:${next}`].some(
				(id) => table.cardPlaces[id].suit === "leaf",
			)
		)
			continue;
		if (rank === "K") {
			const recyclable = table.zones.deck.splice(1);
			const follow = recyclable.find(
				(id) => table.cardPlaces[id].suit === "leaf",
			);
			if (!follow) continue;
			table.zones.pile.push(
				...recyclable.filter((id) => id !== follow),
				follow,
			);
			table.lastCard.followSuit = "leaf";
			table.lastCard.followCard = follow;
		}
		assert.ok(engine.isCheckpointValid(table));
		return { table, id: play.id, next };
	}
	assert.fail(`Expected a legal opening with the ${rank} of leaf`);
};

// Keep the two printed suits distinct so taking the top card's suit fails on a miss.
const judgedFollowCard = (kind) => {
	const cards = forest.cards.filter((card) => card.area === "storage");
	const params = new URLSearchParams({ seats: "2", answers: "aloud" });
	for (let seed = 0; seed < 256; seed++) {
		const position = reviewPosition(lastCardGame, params, { cards, seed });
		const { table } = position;
		const play = position
			.actions("play")
			.find(
				({ id }) =>
					table.cardPlaces[id].kind === kind &&
					(kind === "joker" || table.cardPlaces[id].suit === "leaf"),
			);
		const pile = table.zones.deck.find(
			(id) =>
				table.cardPlaces[id].kind === "king" &&
				table.cardPlaces[id].suit === "cone",
		);
		if (!(play && pile)) continue;
		table.zones.deck.splice(table.zones.deck.indexOf(pile), 1);
		table.zones.pile.push(pile);
		table.lastCard.followCard = pile;
		table.lastCard.followSuit = "cone";
		if (kind === "joker") {
			const hand = table.zones[`hand:${table.turnSeat}`];
			for (const id of hand.filter((targetId) => targetId !== play.id)) {
				hand.splice(hand.indexOf(id), 1);
				table.zones.deck.push(id);
				delete table.cardQuestions[id];
			}
		}
		assert.ok(position.canRestore());
		position.move("play", play);
		position.answer(kind === "king" ? "wrong" : "right");
		assert.ok(position.canRestore());
		return position.table;
	}
	assert.fail(`Expected a ${kind} playable over a king of Cone`);
};

const until = async (activePage, expression, { navigating = false } = {}) => {
	for (let poll = 0; poll < 200; poll++) {
		if (await activePage.js(expression, { navigating })) return;
		await sleep(30);
	}
	assert.fail(expression);
};

const savedOpening = async ({ activePage, table, width = 1440, height }) => {
	const key = findCheckpointKey(table.game);
	const injection = await activePage.send(
		"Page.addScriptToEvaluateOnNewDocument",
		{
			source:
				"if(location.pathname===" +
				JSON.stringify(forestIndex.pathname) +
				"){localStorage.setItem(" +
				JSON.stringify(key) +
				"," +
				JSON.stringify(JSON.stringify({ ...table, savedAt: Date.now() })) +
				");" +
				"localStorage.setItem(" +
				JSON.stringify(CURRENT_GAME_KEY) +
				"," +
				JSON.stringify(key) +
				");}",
		},
	);
	try {
		await openTable({ page: activePage, query: "", width, height });
	} finally {
		await activePage.send(
			"Page.removeScriptToEvaluateOnNewDocument",
			injection,
		);
	}
};

const focusKeyboard = async (activePage, selector) => {
	const button = `document.querySelector(${JSON.stringify(selector)})`;
	await until(
		activePage,
		button +
			"?.checkVisibility({visibilityProperty:true}) && !" +
			button +
			".disabled && !" +
			button +
			'.closest("[inert]")',
	);
	await activePage.key("Shift");
	assert.ok(
		await activePage.js(
			`(${button}.focus(), document.activeElement===${button})`,
		),
		selector,
	);
};

const pressKeyboard = async (activePage, selector) => {
	await focusKeyboard(activePage, selector);
	await activePage.key("Enter");
};

const resumeSaved = async (activePage) => {
	await pressKeyboard(activePage, "#cover [data-go=resume]");
	await until(
		activePage,
		"document.querySelector('#table').dataset.cover==='' && !document.querySelector('#cover').checkVisibility()",
	);
};

const resumeButton = "document.querySelector('#cover [data-go=resume]')";

const drawButton = "document.querySelector('#draw-card')";

const snapshot =
	"JSON.parse(localStorage.getItem(localStorage.getItem('cloudforest.current-table-key')))";

test.describe("The Forest table in motion", () => {
	const previewSession = { page: undefined };
	openTablePreview((preview) => {
		previewSession.page = preview;
	});
	registerDealAndPileMotionCases({
		until,
		savedOpening,
		judgedFollowCard,
		resumeSaved,
		pressKeyboard,
		followConePattern: FOLLOW_CONE_PATTERN,
		liveBindings: previewSession,
	});
	registerLastCardFlightCases({
		openingFor,
		savedOpening,
		resumeSaved,
		focusKeyboard,
		until,
		snapshot,
		pressKeyboard,
		drawButton,
		resumeButton,
		liveBindings: previewSession,
	});

	registerLanternShuffleAndSavedMotionCases({
		pressKeyboard,
		until,
		focusKeyboard,
		resumeSaved,
		savedOpening,
		snapshot,
		resumeButton,
		liveBindings: previewSession,
	});
});

// Usage:
// The deck on the table is a picture of the stock, not a control: a press on it shows nothing and changes nothing.
const DESKTOP_WIDTH = 1440;

const PHONE_WIDTH = 360;

const FLIGHT_WAIT = 150;

const LAST_CARD_TABLE = "?screen=table&game=last-card&state=your-turn";

const HANDS =
	"[...document.querySelectorAll('.seat')].map(seat=>[...seat.querySelectorAll('.hand > li')].map(li=>li.dataset.card))";

const LADDER_SETUP =
	"?screen=setup&step=game&game=ladder&seats=2&areas=storage";

const FLIGHT_TRIES = 100;

const FLIGHT_STEP = 30;

const FLIGHT_CENTRES =
	"[...document.querySelectorAll('.dealing-card')].map(flight=>{const box=flight.getBoundingClientRect();return [box.left+box.width/2,box.top+box.height/2];})";

const FLIGHTS = "document.querySelectorAll('.dealing-card').length";

let page;

test.describe("The deck on the table", () => {
	openTablePreview((preview) => {
		page = preview;
	});
	const createStartsNoFlightDealingCardsLeavesCase =
		({ query, width }) =>
		async () => {
			await openTable({ page, query, width });
			const before = await page.js(HANDS);
			assert.ok(before.flat().length > 0, "hands to compare");
			assert.equal(
				await page.js("document.querySelector('.deck').checkVisibility()"),
				true,
				"the deck is on the table",
			);
			assert.ok(
				await page.press("document.querySelector('.deck .stack')"),
				"the deck is pressed",
			);
			assert.equal(
				await page.js(FLIGHTS),
				0,
				"no dealing card right after the press",
			);
			await sleep(FLIGHT_WAIT);
			assert.equal(
				await page.js(FLIGHTS),
				0,
				"no dealing card a moment after the press",
			);
			assert.deepEqual(await page.js(HANDS), before);
		};
	for (const [width, query] of [
		[DESKTOP_WIDTH, LAST_CARD_TABLE],
		[PHONE_WIDTH, LAST_CARD_TABLE],
	]) {
		test(
			"starts no flight of dealing cards and leaves every hand as it was when pressed at " +
				width +
				" " +
				query,
			createStartsNoFlightDealingCardsLeavesCase({ query, width }),
		);
	}
	const createStandsLadderSMiddleOpeningDealCase =
		({ width }) =>
		async () => {
			await openTable({ page, query: LADDER_SETUP, width });
			assert.ok(
				await page.press("document.querySelector('#start')"),
				"the game is started",
			);
			let flights = [];
			for (let tries = 0; tries < FLIGHT_TRIES && !flights.length; tries++) {
				await sleep(FLIGHT_STEP);
				flights = await page.js(FLIGHT_CENTRES);
			}
			assert.ok(flights.length > 0, "the opening deal flies");
			const deck = await page.js(
				"document.querySelector('.deck .stack').getBoundingClientRect().toJSON()",
			);
			assert.ok(deck.width > 0, "the deck is drawn in Ladder");
			// the cards fly one after another: those not yet launched still wait at their start, the first may already have left it
			assert.ok(
				flights.some(
					([x, y]) =>
						x >= deck.left &&
						x <= deck.right &&
						y >= deck.top &&
						y <= deck.bottom,
				),
				`no flight starts inside the deck ${JSON.stringify([deck, flights])}`,
			);
		};
	for (const width of [DESKTOP_WIDTH, PHONE_WIDTH]) {
		test(
			"stands in Ladder's middle, and the opening deal's first cards fly from inside it at " +
				width,
			createStandsLadderSMiddleOpeningDealCase({ width }),
		);
	}
	test("gives the deck no pointer cursor", async () => {
		await openTable({ page, query: LAST_CARD_TABLE, width: DESKTOP_WIDTH });
		assert.notEqual(
			await page.js(
				"getComputedStyle(document.querySelector('.deck .stack')).cursor",
			),
			"pointer",
		);
	});
});
