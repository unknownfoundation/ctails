import assert from "node:assert/strict";
import { tableLayoutSettings as tableLayout } from "../../../../src/cloudforest/build/content/page-settings.mjs";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { test } from "../../shared/support/register-case.mjs";
import {
	openTable,
	SEAT_NUMBERS,
	setHandCount,
	setSeatInTurn,
	tableWithSeats,
} from "../support/table-page.mjs";
import { openTablePreview } from "../support/table-preview.mjs";

import {
	checkGamesHandsIncludesGameAssert,
	checkLayoutCentreDeckPileLantern,
	prepareOpenTablePageLiveBindingsPageQuery,
} from "./seat-layout-measurements.mjs";

const prepareMeasureTable = ({ rounding }) => {
	const measureTable = () => {
		const currentTable = document
			.querySelector("#table")
			.getBoundingClientRect();
		const rect = (element) => {
			const box = element.getBoundingClientRect();
			return {
				x: box.left - currentTable.left,
				y: box.top - currentTable.top,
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
			box: { width: currentTable.width, height: currentTable.height },
			screenClass: document.documentElement.dataset.screenClass,
			boardPlaces: document.querySelectorAll(".flash-board > li").length,
			seats: shown(".seat").map((seat) => {
				const hand = seat.querySelector(".hand");
				const slots = [
					...hand.querySelectorAll(":scope > li:not(.gone,.drawn)"),
				];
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
					id: seat.dataset.seat,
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
			critters: Object.fromEntries(
				shown(".critter").map((item) => [
					item.className.match(/critter-(\w+)/)[1],
					rect(item),
				]),
			),
		};
	};
	const near = ({ a, b, label, tolerance = rounding }) =>
		assert.ok(Math.abs(a - b) <= tolerance, `${label}: ${a} against ${b}`);
	const sidePlate = (place) => ["left", "right"].includes(place);
	const plateLine = (plate, atBottom) =>
		plate.y + (atBottom ? plate.height : 0);
	return { measureTable, near, sidePlate, plateLine };
};

const registerSeatsAboutSideHandHoldsCases = ({
	liveBindings,
	measureTable,
	near,
	sidePlate,
	plateLine,
	games,
	gamesWithHands,
	mirroredWindows,
}) => {
	test.describe("The seats mirrored about the table's axis", () => {
		openTablePreview((preview) => {
			liveBindings.page = preview;
		});
		const createSeatsAboutSideHandHoldsPlateCase =
			({ targetAddress, width, height, seatCount }) =>
			async () => {
				// the top seat stands where four seats put it at every count of seats
				await openTable({
					page: liveBindings.page,
					query: tableWithSeats(targetAddress, 4),
					width,
					height,
				});
				const fourSeats = await liveBindings.page.js(`(${measureTable})()`);
				const fourTop = fourSeats.seats.find(
					(seat) => seat.place === "top",
				).hand;
				await openTable({
					page: liveBindings.page,
					query: tableWithSeats(targetAddress, seatCount),
					width,
					height,
				});
				for (const seatNumber of SEAT_NUMBERS[seatCount]) {
					await setSeatInTurn(liveBindings.page, seatNumber);
					const currentTable = await liveBindings.page.js(
						`(${measureTable})()`,
					);
					const left = currentTable.seats.find((seat) => seat.place === "left");
					const right = currentTable.seats.find(
						(seat) => seat.place === "right",
					);
					const label = `seat ${seatNumber} in turn`;
					if (seatCount === 3) {
						assert.deepEqual(
							currentTable.seats.map((s) => s.place),
							["foot", "left", "top"],
						);
						near({
							a: left.hand.x,
							b: left.plate.x,
							label: `${label} left hand and plate share the outer edge`,
						});
						const foot = currentTable.seats.find(
							(seat) => seat.place === "foot",
						);
						near({
							a: foot.hand.x + foot.hand.width / 2,
							b: currentTable.box.width / 2,
							label: `${label} the foot hand on the axis`,
						});
						const top = currentTable.seats.find((seat) => seat.place === "top");
						near({
							a: top.hand.x + top.hand.width / 2,
							b: fourTop.x + fourTop.width / 2,
							label: `${label} the top hand where four seats put it`,
						});
						continue;
					}
					near({
						a: left.plate.x,
						b: currentTable.box.width - right.plate.x - right.plate.width,
						label: `${label}: the plates`,
					});
					const atBottom = sidePlate(left.place);
					near({
						a: plateLine(left.plate, atBottom),
						b: plateLine(right.plate, atBottom),
						label: `${label}: the plates' alignment`,
					});
					if (left.hand && right.hand)
						near({
							a: left.hand.x,
							b: currentTable.box.width - right.hand.x - right.hand.width,
							label: `${label}: the hands`,
						});
				}
			};
		for (const [game, targetAddress] of games.filter(([name]) =>
			gamesWithHands.includes(name),
		))
			for (const seatCount of [3, 4])
				for (const { width, height } of mirroredWindows) {
					test(
						game +
							" with " +
							seatCount +
							" seats at about " +
							width +
							": the side hand holds its plate edge and occupied twins mirror each other through each turn",
						createSeatsAboutSideHandHoldsPlateCase({
							targetAddress,
							width,
							height,
							seatCount,
						}),
					);
				}
	});
};

const registerScrollsOneRowInsideLaneCases = ({
	liveBindings,
	moreCardsThanDealt,
	rounding,
}) => {
	test.describe("A hand of far more cards than the game deals", () => {
		openTablePreview((preview) => {
			liveBindings.page = preview;
		});
		test("scrolls in one row inside its lane at the right seat, its first card whole inside the lane at rest", async () => {
			await openTable({
				page: liveBindings.page,
				query: "?screen=table&game=last-card&state=your-turn",
				width: 1440,
				height: 900,
			});
			await setSeatInTurn(liveBindings.page, 4);
			await setHandCount(liveBindings.page, {
				seat: 4,
				count: moreCardsThanDealt,
			});
			const first = await liveBindings.page.js(`(() => {
      const hand = document.querySelector('.seat[data-seat="4"] .hand');
      const card = hand.querySelector('li .card').getBoundingClientRect();
      const room = hand.getBoundingClientRect();
      return {cardLeft:card.left,roomLeft:room.left,roomWidth:room.width,scrollWidth:hand.scrollWidth,scrolls:hand.hasAttribute('data-hand-scroll')};
    })()`);
			assert.equal(first.scrolls, true, "the hand scrolls");
			assert.ok(
				first.cardLeft >= first.roomLeft - rounding,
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
};

export const registerSeatLayoutCases = ({ liveBindings }) => {
	// Usage:
	// The seats stand round the stump where the one layout model puts them (features/table/engine/layout/table-layout.mjs and config/table-layout/table.mjs): the page is read
	// against the module's result for the same game, count of seats, table box, seat in turn and hands. A plate stands beside its hand at the top and
	// the foot, above it at the sides, mirrored with every seat in turn; each hand has one row; the middle, a game's board and
	// the critters stand in their own places.
	readPageInputs();

	const { comments, ...tableConfig } = tableLayout;

	const GAMES = [
		["last-card", "?screen=table&game=last-card&state=your-turn"],
		["collect", "?screen=table&game=collect&state=your-turn"],
		["ladder", "?screen=table&game=ladder&state=your-turn"],
		["flash", "?screen=table&game=flash&state=your-turn"],
	];
	const GAMES_WITH_HANDS = ["last-card", "collect", "ladder"];
	const SEAT_COUNTS = [2, 3, 4];
	const WINDOWS = [
		{ width: 1440, height: 900 },
		{ width: 1440, height: 780 },
		{ width: 1024, height: 768 },
	];
	const MIRRORED_WINDOWS = [
		{ width: 1024, height: 800 },
		{ width: 1440, height: 900 },
	];
	const ROUNDING = 1;
	// the page paints a card's tilt about its foot: its box leans off its place by the sine of the tilt times half a card
	const TILT_LEAN = 6;
	const MORE_CARDS_THAN_DEALT = 40;

	// run in the page: the table's box, the seats' plates, lanes and cards, the middle's objects, the board and the critters, from the table's top left
	const { measureTable, near, sidePlate, plateLine } = prepareMeasureTable({
		rounding: ROUNDING,
	});

	test.describe("The seats round the stump", () => {
		openTablePreview((preview) => {
			liveBindings.page = preview;
		});
		const createSeatsXPlateHandCentreObjectCase =
			({ targetAddress, seatCount, width, height, game }) =>
			async () => {
				const { currentTable, turn, layout } =
					await prepareOpenTablePageLiveBindingsPageQuery({
						liveBindings,
						targetAddress,
						seatCount,
						width,
						height,
						measureTable,
						tableConfig,
						game,
						sidePlate,
						near,
						rounding: ROUNDING,
						plateLine,
					});
				await checkLayoutCentreDeckPileLantern({
					layout,
					tableConfig,
					currentTable,
					near,
					game,
					liveBindings,
				});
				checkGamesHandsIncludesGameAssert({
					gamesWithHands: GAMES_WITH_HANDS,
					game,
					currentTable,
					turn,
					layout,
					near,
					tiltLean: TILT_LEAN,
				});
			};
		for (const [game, targetAddress] of GAMES)
			for (const seatCount of SEAT_COUNTS)
				for (const { width, height } of WINDOWS) {
					test(
						game +
							" with " +
							seatCount +
							" seats at " +
							width +
							"x" +
							height +
							": every plate, hand, centre object and critter stands where the model puts it",
						createSeatsXPlateHandCentreObjectCase({
							targetAddress,
							seatCount,
							width,
							height,
							game,
						}),
					);
				}
	});

	registerSeatsAboutSideHandHoldsCases({
		liveBindings,
		measureTable,
		near,
		sidePlate,
		plateLine,
		games: GAMES,
		gamesWithHands: GAMES_WITH_HANDS,
		mirroredWindows: MIRRORED_WINDOWS,
	});

	registerScrollsOneRowInsideLaneCases({
		liveBindings,
		moreCardsThanDealt: MORE_CARDS_THAN_DEALT,
		rounding: ROUNDING,
	});
};
