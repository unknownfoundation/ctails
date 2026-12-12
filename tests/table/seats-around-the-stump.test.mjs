// node --test tests/table/seats-around-the-stump.test.mjs
// The seats stand round the stump where the one layout model puts them (features/table/managers/table-layout.mjs and config/table-layout.json): the page is read
// against the module's result for the same game, count of seats, table box, seat in turn and hands. A plate stands beside its hand at the top and
// the foot, above it at the sides, mirrored with every seat in turn; each hand has one row; the middle, a game's board and
// the creatures stand in their own places.
import { initializePageInputs } from "../../src/cloudforest/pages/page-inputs.mjs";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { openPage } from "../../scripts/look/page.mjs";
import { layoutTable } from "../../src/cloudforest/features/table/managers/table-layout.mjs";
import {
	openTable,
	setHandCount,
	setSeatInTurn,
	tableWithSeats,
	SEAT_NUMBERS,
} from "./table-page.mjs";

import { TABLE_LAYOUT } from "../../src/cloudforest/pages/page-settings.mjs";

initializePageInputs();

const { comments, ...tableConfig } = TABLE_LAYOUT;

const GAMES = [
	["last-card", "?state=choose"],
	["collect", "?game=collect&state=ready"],
	["ladder", "?game=ladder&state=choose"],
	["flash", "?game=flash&state=pick"],
];
const GAMES_WITH_HANDS = ["last-card", "collect", "ladder"];
const SEAT_COUNTS = [2, 3, 4];
const WINDOWS = [
	{ width: 1440, height: 900 },
	{ width: 1440, height: 780 },
	{ width: 1024, height: 768 },
];
const MIRRORED_WINDOWS = [
	{ width: 1000, height: 800 },
	{ width: 1440, height: 900 },
];
const ROUNDING = 1;
// the page paints a card's tilt about its foot: its box leans off its place by the sine of the tilt times half a card
const TILT_LEAN = 6;
const MORE_CARDS_THAN_DEALT = 40;

// run in the page: the table's box, the seats' plates, lanes and cards, the middle's objects, the board and the creatures, from the table's top left
function measureTable() {
	const table = document.querySelector("#table").getBoundingClientRect();
	const rect = (element) => {
		const box = element.getBoundingClientRect();
		return {
			x: box.left - table.left,
			y: box.top - table.top,
			width: box.width,
			height: box.height,
		};
	};
	const flatCard = (card) => {
		const row = card.closest("li");
		const before = [row.style.rotate, row.style.transition];
		row.style.transition = "none";
		row.style.rotate = "none";
		const bounds = rect(card);
		[row.style.rotate, row.style.transition] = before;
		return bounds;
	};
	const shown = (selector) =>
		[...document.querySelectorAll(selector)].filter((element) =>
			element.checkVisibility({ visibilityProperty: true }),
		);
	return {
		box: { width: table.width, height: table.height },
		screenClass: document.documentElement.dataset.screenClass,
		boardPlaces: document.querySelectorAll(".flash-board > li").length,
		seats: shown(".seat").map((seat) => {
			const hand = seat.querySelector(".hand");
			const slots = [...hand.querySelectorAll(":scope > li:not(.gone,.drawn)")];
			const marks = slots.map((slot) =>
				[...slot.querySelectorAll('.corner,[data-caption="service"]')]
					.filter((mark) => mark.offsetWidth)
					.map((mark) => ({
						x: mark.offsetLeft,
						y: mark.offsetTop,
						width: mark.offsetWidth + 1,
						height: mark.offsetHeight,
						isCaption: mark.dataset.caption === "service",
					})),
			);
			return {
				id: seat.dataset.p,
				place: seat.dataset.place,
				turn: seat.classList.contains("is-turn"),
				plate: rect(seat.querySelector(".plate")),
				hand: hand.checkVisibility() ? rect(hand) : null,
				count: slots.length,
				marks,
				ids: slots.map((slot) => slot.dataset.card),
				cards: hand.checkVisibility()
					? [...hand.querySelectorAll("li:not(.gone,.drawn) .card")].map(
							flatCard,
						)
					: [],
			};
		}),
		centre: {
			deck: rect(document.querySelector(".heap .stack")),
			pile: rect(document.querySelector(".heap .pile-stack")),
			lantern: rect(document.querySelector(".heap .lantern")),
			pool: rect(document.querySelector(".heap .glow")),
		},
		creatures: Object.fromEntries(
			shown(".critter").map((item) => [
				item.className.match(/c-(\w+)/)[1],
				rect(item),
			]),
		),
	};
}
const near = (a, b, label, tolerance = ROUNDING) =>
	assert.ok(Math.abs(a - b) <= tolerance, label + ": " + a + " against " + b);
const sidePlate = (place) => ["left", "right"].includes(place);
const plateLine = (plate, atBottom) => plate.y + (atBottom ? plate.height : 0);

let page;
describe("The seats round the stump", () => {
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});
	for (const [game, address] of GAMES)
		for (const seatCount of SEAT_COUNTS)
			for (const { width, height } of WINDOWS) {
				it(
					game +
						" with " +
						seatCount +
						" seats at " +
						width +
						"x" +
						height +
						": every plate, hand, centre object and creature stands where the model puts it",
					async () => {
						await openTable(
							page,
							tableWithSeats(address, seatCount),
							width,
							height,
						);
						const table = await page.js(`(${measureTable})()`);
						assert.equal(
							table.seats.length,
							seatCount,
							"one seat for each player",
						);
						const turn = table.seats.findIndex((seat) => seat.turn);
						const config = await page.js(
							"JSON.parse(document.querySelector('#game-data').textContent).layout",
						);
						assert.deepEqual(
							config,
							tableConfig,
							"the embedded layout matches the source config",
						);
						const layout = layoutTable(tableConfig, {
							game,
							seatCount,
							box: table.box,
							screenClass: table.screenClass,
							turn,
							counts: table.seats.map((seat) => seat.count),
							boardPlaces: table.boardPlaces || undefined,
							hands: table.seats.map((seat) => seat.ids),
							marks: table.seats.map((seat) => seat.marks),
							plateHeights: table.seats.map((seat) => seat.plate.height),
						});
						table.seats.forEach((seat, index) => {
							const label = game + " seat " + seat.id + " (" + seat.place + ")";
							assert.equal(
								seat.place,
								layout.seats[index].at,
								label + ": the place",
							);
							const placed = layout.seats[index].plate;
							const atBottom = sidePlate(seat.place);
							if (
								table.screenClass === "small-desktop" &&
								seat.place !== "right"
							) {
								near(
									seat.plate.x + seat.plate.width,
									placed.x + placed.width,
									label + " plate edge beside the hand",
								);
								assert.ok(
									seat.plate.width >= placed.width - ROUNDING,
									label + " fits at least the model width",
								);
							} else {
								near(seat.plate.x, placed.x, label + " plate start");
								near(seat.plate.width, placed.width, label + " plate width");
							}
							near(
								plateLine(seat.plate, atBottom),
								plateLine(placed, atBottom),
								label + " plate baseline",
							);
						});
						if (layout.centre) {
							const { deck, pile, lantern, gap } = layout.centre;
							const cardHeight = deck.height - tableConfig.centre.labelHeight;
							for (const [name, model] of Object.entries({
								deck,
								pile,
								lantern,
							})) {
								const painted = table.centre[name];
								near(painted.x, model.x, name + " x");
								near(painted.y, model.y, name + " y");
								near(painted.width, model.width, name + " width");
								near(
									painted.height,
									name === "lantern" ? lantern.height : cardHeight,
									name + " height",
								);
							}
							const pool = table.centre.pool;
							near(
								pool.y + pool.height / 2,
								deck.y + deck.height / 2,
								"lantern pool and deck at the same level",
							);
							near(
								table.centre.pile.x -
									table.centre.deck.x -
									table.centre.deck.width,
								gap,
								"deck to pile air",
							);
							near(
								table.centre.lantern.x -
									table.centre.pile.x -
									table.centre.pile.width,
								gap,
								"pile to lantern air",
							);
						}
						const creatures = layout.creatures;
						if (game === "ladder") {
							assert.ok(table.creatures.owl, "OW.12 the Ladder owl is drawn");
							const placement = await page.js(`(() => {
          const speech = document.querySelector('.table-speech').getBoundingClientRect();
          const owl = document.querySelector('.c-owl').getBoundingClientRect();
          const tools = document.querySelector('.tools').getBoundingClientRect();
          return { beside:speech.width>0 && speech.right<=owl.left && speech.bottom>owl.top && speech.top<owl.bottom,
            clearOfTools:speech.right<=tools.left || speech.left>=tools.right ||
              speech.bottom<=tools.top || speech.top>=tools.bottom };
        })()`);
							assert.deepEqual(
								placement,
								{ beside: true, clearOfTools: true },
								"OW.12 the speech stands at the owl’s left",
							);
						}
						for (const [name, place] of Object.entries(creatures).filter(
							([, place]) => place,
						)) {
							assert.ok(table.creatures[name], "the " + name + " is drawn");
							near(table.creatures[name].x, place.x, "the " + name + " x");
							near(table.creatures[name].y, place.y, "the " + name + " y");
						}
						for (const name of Object.keys(table.creatures))
							assert.ok(
								creatures[name],
								"the " + name + " is drawn where the model leaves it out",
							);
						if (GAMES_WITH_HANDS.includes(game)) {
							assert.ok(
								table.seats[turn].cards.length > 1,
								"cards in the hand in turn",
							);
							for (const [index, seat] of table.seats.entries()) {
								const plate = seat.plate,
									hand = seat.hand;
								if (!hand) continue;
								const { row } = layout.seats[index];
								near(hand.x, row.x, "the row starts at its model position");
								near(hand.width, row.width, "the row is as wide as its model");
								for (const [cardIndex, card] of seat.cards.entries()) {
									near(
										card.x + card.width / 2,
										row.x + row.cardWidth / 2 + cardIndex * row.step,
										"the card is centred on its step",
										TILT_LEAN,
									);
								}
								if (
									seat.place === "left" ||
									seat.place === "right" ||
									seat.place === "upperLeft" ||
									seat.place === "upperRight"
								)
									assert.ok(
										plate.y + plate.height <= hand.y + hand.height,
										seat.place + ": the plate is not above its hand",
									);
								else
									assert.ok(
										plate.x + plate.width <= hand.x + hand.width &&
											Math.min(plate.y + plate.height, hand.y + hand.height) >
												Math.max(plate.y, hand.y),
										seat.place + ": the plate is not beside its hand",
									);
							}
						}
					},
				);
			}
});

describe("The seats mirrored about the table's axis", () => {
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});
	for (const [game, address] of GAMES.filter(([name]) =>
		GAMES_WITH_HANDS.includes(name),
	))
		for (const seatCount of [3, 4])
			for (const { width, height } of MIRRORED_WINDOWS) {
				it(
					game +
						" with " +
						seatCount +
						" seats at about " +
						width +
						": the side hand holds its plate edge and occupied twins mirror each other through each turn",
					async () => {
						// the top seat stands where four seats put it at every count of seats
						await openTable(page, tableWithSeats(address, 4), width, height);
						const fourSeats = await page.js(`(${measureTable})()`);
						const fourTop = fourSeats.seats.find(
							(seat) => seat.place === "top",
						).hand;
						await openTable(
							page,
							tableWithSeats(address, seatCount),
							width,
							height,
						);
						for (const seatNumber of SEAT_NUMBERS[seatCount]) {
							await setSeatInTurn(page, seatNumber);
							const table = await page.js(`(${measureTable})()`);
							const left = table.seats.find((seat) => seat.place === "left");
							const right = table.seats.find((seat) => seat.place === "right");
							const label = "seat " + seatNumber + " in turn";
							if (seatCount === 3) {
								assert.deepEqual(
									table.seats.map((s) => s.place),
									["foot", "left", "top"],
								);
								near(
									left.hand.x,
									left.plate.x,
									label + " left hand and plate share the outer edge",
								);
								const foot = table.seats.find((seat) => seat.place === "foot");
								near(
									foot.hand.x + foot.hand.width / 2,
									table.box.width / 2,
									label + " the foot hand on the axis",
								);
								const top = table.seats.find((seat) => seat.place === "top");
								near(
									top.hand.x + top.hand.width / 2,
									fourTop.x + fourTop.width / 2,
									label + " the top hand where four seats put it",
								);
								continue;
							}
							near(
								left.plate.x,
								table.box.width - right.plate.x - right.plate.width,
								label + ": the plates",
							);
							const atBottom = sidePlate(left.place);
							near(
								plateLine(left.plate, atBottom),
								plateLine(right.plate, atBottom),
								label + ": the plates' alignment",
							);
							if (left.hand && right.hand)
								near(
									left.hand.x,
									table.box.width - right.hand.x - right.hand.width,
									label + ": the hands",
								);
						}
					},
				);
			}
});

describe("A hand of far more cards than the game deals", () => {
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});
	it("scrolls in one row inside its lane at the right seat, its first card whole inside the lane at rest", async () => {
		await openTable(page, "?state=choose", 1440, 900);
		await setSeatInTurn(page, 4);
		await setHandCount(page, { seat: 4, count: MORE_CARDS_THAN_DEALT });
		const first = await page.js(`(() => {
      const hand = document.querySelector('.seat[data-p="4"] .hand');
      const card = hand.querySelector('li .card').getBoundingClientRect();
      const room = hand.getBoundingClientRect();
      return {cardLeft:card.left,roomLeft:room.left,roomWidth:room.width,scrollWidth:hand.scrollWidth,scrolls:hand.hasAttribute('data-hand-scroll')};
    })()`);
		assert.equal(first.scrolls, true, "the hand scrolls");
		assert.ok(
			first.cardLeft >= first.roomLeft - ROUNDING,
			"the first card starts " +
				(first.roomLeft - first.cardLeft) +
				" left of its lane, where no scroll reaches it",
		);
		assert.ok(
			first.scrollWidth > first.roomWidth,
			"the cards scroll inside their lane",
		);
	});
});
