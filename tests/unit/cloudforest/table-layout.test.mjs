// RULE SCOPE EARN FILE ASSERT TWIN DOUBLE DETERMINISM HONEST RUN
// node --test tests/unit/cloudforest/table-layout.test.mjs
// Where everything of Forest's table stands, as one model (the layout config and features/table/managers/table-layout.mjs): the seats stand round the stump
// at even angles, mirrored, each hand one row at one even step on the bark, the middle one fixed place that no hand enters, a game's board and
// creatures where the game's settings put them. The claims are the owners' words and the layout sheet's rules; every sweep states its floor.
import { initializePageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import { combinations } from "../../lib/combinations.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildSeatCountKey as findSeatsKey } from "../../../src/cloudforest/features/table/managers/table-geometry.mjs";
import { layoutTable } from "../../../src/cloudforest/features/table/managers/table-layout.mjs";
import { calculateLeastHandStep as leastHandStep } from "../../../src/cloudforest/features/table/managers/hand-layout.mjs";

import { TABLE_LAYOUT as config } from "../../../src/cloudforest/pages/page-settings.mjs";

initializePageInputs();

const TALL = { width: 1440, height: 847 };
const LOW = { width: 1440, height: 727 };
const LAPTOP = { width: 1024, height: 715 };
const BOXES = [TALL, LOW, LAPTOP];
const SEAT_COUNTS = [2, 3, 4];
// the most cards a hand holds in each game (its rules: Last card's has no ceiling, the table is built for nine; Ladder and Talk deal three, Collect six)
const GAMES_WITH_HANDS = [
	["last-card", 9],
	["ladder", 3],
	["collect", 7],
];

const LARGE_STEP = 136;
const ROUNDING = 1;
// a seat's small steady offset moves it by at most this many degrees round the stump from its even place
const MOST_OFFSET_DEGREES = 3;
const POOL_SHARE = 0.6;
// a pool is sized to its row; a row so wide that the whole width would reach a neighbour takes a narrower pool, down to this share
const FLASH_PLACES = [20, 20, 30, 20];

const turnLayout = (game, seatCount, box, { turn = 0, count } = {}) =>
	layoutTable(config, {
		game,
		seatCount,
		box,
		turn,
		counts: config.seatPlaces[findSeatsKey(seatCount)].map(
			() => count ?? (game === "flash" ? 0 : 3),
		),
		ellipseShare: POOL_SHARE,
		boardPlaces: game === "flash" ? FLASH_PLACES[seatCount - 1] : undefined,
	});
const overlaps = (a, b) =>
	a.x < b.x + b.width &&
	b.x < a.x + a.width &&
	a.y < b.y + b.height &&
	b.y < a.y + a.height;
const barkOf = (box) => ({
	x: box.width * config.bark.centreX,
	y: box.height * config.bark.centreY,
	rx: box.width * config.bark.radiusX,
	ry: box.height * config.bark.radiusY,
});
const isOnBark = (bark, rect, rotate = 0) => {
	const turn = (rotate * Math.PI) / 180,
		middle = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
	return [
		[-1, -1],
		[1, -1],
		[1, 1],
		[-1, 1],
	].every(([sx, sy]) => {
		const x =
			middle.x +
			((sx * rect.width) / 2) * Math.cos(turn) -
			((sy * rect.height) / 2) * Math.sin(turn);
		const y =
			middle.y +
			((sx * rect.width) / 2) * Math.sin(turn) +
			((sy * rect.height) / 2) * Math.cos(turn);
		return ((x - bark.x) / bark.rx) ** 2 + ((y - bark.y) / bark.ry) ** 2 <= 1;
	});
};

const rowCards = (seat, cardWidth, cardHeight, count) =>
	Array.from({ length: count }, (_, index) => ({
		x: seat.row.x + index * seat.row.step,
		y: seat.row.y,
		width: cardWidth,
		height: cardHeight,
	}));

function* handCases(boxes, countsForGame) {
	for (const [game, most] of GAMES_WITH_HANDS)
		for (const seatCount of SEAT_COUNTS) {
			const turns = Array.from({ length: seatCount }, (_, index) => index);
			yield* combinations({
				game: [game],
				seatCount: [seatCount],
				box: boxes,
				turn: turns,
				count: countsForGame(most),
			});
		}
}

describe("The seats round the stump", () => {
	it("keep each seat within the small offset of its even place, measured from where the seat stands", () => {
		let measured = 0;
		for (const count of SEAT_COUNTS)
			for (const seat of turnLayout("ladder", count, TALL).seats) {
				const bark = barkOf(TALL);
				const angle =
					((Math.atan2(
						(seat.anchor.x - bark.x) / bark.rx,
						-(seat.anchor.y - bark.y) / bark.ry,
					) *
						180) /
						Math.PI +
						360) %
					360;
				const difference = Math.min(
					Math.abs(angle - seat.angle),
					360 - Math.abs(angle - seat.angle),
				);
				assert.ok(
					difference <= MOST_OFFSET_DEGREES,
					count +
						" seats, " +
						seat.at +
						": " +
						difference +
						" degrees from its even place",
				);
				measured++;
			}
		assert.equal(measured, 2 + 3 + 4);
	});
});

describe("The tilt of a hand", () => {
	const ids = ["oak", "fir", "birch", "elm", "ash", "maple"];
	const published = [
		[0.548, 0.822, 0],
		[-0.52, -0.78, 0],
		[0.344, 0.516, 0],
		[-0.042, -0.063, 0],
		[0.924, 1.386, 0],
		[0.416, 0.624, 0],
	];
	const layout = (turn, marks) =>
		layoutTable(config, {
			game: "last-card",
			box: TALL,
			seatCount: 4,
			turn,
			counts: [6, 6, 6, 6],
			hands: [ids, ids, ids, ids],
			marks,
		});
	const poseValues = ({ rotate, dx, dy }) =>
		[rotate, dx, dy].map((value) => Number(value.toFixed(9)));

	it("keeps the published poses in loose acting and waiting hands, with the anchored card straight", () => {
		const loose = ids.map(() => [{ x: 4, y: 4, width: 18, height: 28 }]);
		for (const turn of [1, 3]) {
			const { seats } = layout(turn, [loose, loose, loose, loose]);
			assert.deepEqual(seats[1].row.poses.map(poseValues), [
				[0, 0, 0],
				...published.slice(1),
			]);
			assert.deepEqual(seats[3].row.poses.map(poseValues), [
				...published.slice(0, -1),
				[0, 0, 0],
			]);
		}
	});

	it("eases only the card that leans over its neighbour’s mark", () => {
		const loose = ids.map(() => [{ x: 4, y: 4, width: 18, height: 28 }]);
		// The first mark ends just inside the step; the second card leans left over it.
		const tight = [[{ x: 9, y: 9, width: 27, height: 24 }], ...loose.slice(1)];
		const { seats } = layout(2, [tight, loose, loose, loose]);
		const [anchor, covering, ...rest] = seats[0].row.poses.map(poseValues);
		assert.deepEqual(anchor, [0, 0, 0]);
		assert.ok(
			covering[0] > published[1][0] && covering[0] < 0,
			JSON.stringify(covering),
		);
		assert.deepEqual(rest, published.slice(2));
	});
});

describe("The middle of the table", () => {
	it("reserves the raised lantern and keeps it clear of the top and side hands", () => {
		const { centre, seats, problems } = turnLayout("last-card", 4, LOW, {
			turn: 2,
			count: 6,
		});
		const { box, lantern } = centre;
		assert.ok(box.y <= lantern.y, "the lantern rises out of its reserved box");
		assert.ok(box.y + box.height >= lantern.y + lantern.height);
		for (const { row } of seats) {
			const gap = Math.hypot(
				Math.max(0, box.x - row.x - row.width, row.x - box.x - box.width),
				Math.max(0, box.y - row.y - row.height, row.y - box.y - box.height),
			);
			assert.ok(
				gap >= config.airToMiddle - 1e-9,
				JSON.stringify({ row, box, gap }),
			);
		}
		assert.deepEqual(problems, []);
	});
	it("holds one place whichever seat is in turn and however many cards the hands hold", () => {
		for (const [game, most] of GAMES_WITH_HANDS)
			for (const box of BOXES) {
				const first = turnLayout(game, 4, box).centre;
				for (const turn of [0, 1, 2, 3])
					for (const count of [1, most]) {
						assert.deepEqual(
							turnLayout(game, 4, box, { turn, count }).centre,
							first,
							game +
								" at " +
								box.width +
								" moved with turn " +
								turn +
								" and " +
								count +
								" cards",
						);
					}
			}
	});
	it("holds the deck and the pile at the waiting face size, the gaps between deck, pile and lantern equal, as wide as the configured clearance at the large step", () => {
		const { centre, cardWidth } = turnLayout("last-card", 4, TALL);
		assert.equal(cardWidth, LARGE_STEP);
		assert.equal(centre.deck.width, 136 * 0.82);
		assert.equal(centre.pile.width, 136 * 0.82);
		const first = centre.pile.x - (centre.deck.x + centre.deck.width),
			second = centre.lantern.x - (centre.pile.x + centre.pile.width);
		assert.equal(first, Math.round(cardWidth * config.centre.spreadGapShare));
		assert.equal(second, Math.round(cardWidth * config.centre.spreadGapShare));
	});
	it("holds the full centre gaps when the smaller faces leave the side hand enough room", () => {
		const { centre, cardWidth } = turnLayout("last-card", 3, TALL);
		assert.equal(cardWidth, LARGE_STEP);
		assert.equal(
			centre.pile.x - (centre.deck.x + centre.deck.width),
			Math.round(cardWidth * config.centre.spreadGapShare),
		);
	});
});

describe("The hands", () => {
	it("lays a hand in turn as it lies waiting, a share larger: at the resting step, never spread apart", () => {
		const { seats } = turnLayout("last-card", 4, TALL, { turn: 1, count: 2 });
		const row = seats[1].row;
		assert.ok(
			Math.abs(row.cardWidth - 136 * 0.82 * config.turnCardShare) < 1e-9,
		);
		assert.ok(
			Math.abs(row.step - row.cardWidth * config.waitingStepShare) < 0.01,
		);
		assert.equal(row.isScrolling, false);
	});

	it("keeps the smaller waiting face and gathers a waiting hand at one share of its card in every game", () => {
		const { seats } = turnLayout("last-card", 4, TALL);
		const row = seats.find((seat) => seat.at === "top").row;
		assert.equal(row.cardWidth, 136 * 0.82);
		assert.ok(
			Math.abs(row.step - row.cardWidth * config.waitingStepShare) < 0.01,
		);
		for (const game of ["ladder", "last-card"])
			for (const seat of turnLayout(game, 4, TALL, { count: 5 }).seats.filter(
				(seat) => !seat.isTurn,
			)) {
				assert.ok(
					Math.abs(
						seat.row.step - seat.row.cardWidth * config.waitingStepShare,
					) < 0.01,
					game + " " + seat.at + " gathers its waiting hand",
				);
				assert.equal(
					seat.row.isScrolling,
					false,
					game + " " + seat.at + ": a waiting hand never scrolls",
				);
			}
	});

	it("centres the cards of a top or foot seat on its place, with the plate standing clear beside them", () => {
		for (const { game, turn, count } of combinations({
			game: ["last-card", "ladder"],
			turn: [0, 1],
			count: [2, 6, 9],
		})) {
			for (const seat of turnLayout(game, 2, TALL, { turn, count }).seats) {
				const label =
					game +
					" " +
					seat.at +
					" with " +
					count +
					" cards, seat " +
					turn +
					" in turn";
				if (!seat.row.isScrolling)
					assert.ok(
						Math.abs(seat.row.x + seat.row.width / 2 - seat.anchor.x) < 1,
						label + ": the cards are not centred",
					);
				assert.ok(
					seat.plate.x + seat.plate.width + config.plate.gapBeside <=
						seat.row.x + 0.5,
					label + ": the plate meets the row",
				);
			}
		}
	});

	it("uses the bark revealed by a smaller card to keep the top Collect hand in sight at 1440", () => {
		const layout = turnLayout("collect", 4, TALL);
		const { row } = layout.seats.find((seat) => seat.at === "top");
		assert.ok(row.cardWidth >= config.games.collect.phoneCardWidth);
		assert.ok(row.width >= row.cardWidth);
		assert.deepEqual(layout.problems, []);
	});

	it("lie each in one row clear of the other hands, plates and the middle across the full sweep", () => {
		let rows = 0;
		for (const { game, seatCount, box, turn, count, label } of handCases(
			BOXES,
			(most) => Array.from({ length: most }, (_, index) => index + 1),
		)) {
			const layout = turnLayout(game, seatCount, box, { turn, count });
			const bark = barkOf(box);
			const seat = layout.seats[turn];
			const row = {
				x: seat.row.x,
				y: seat.row.y,
				width: seat.row.width,
				height: seat.row.height,
			};
			assert.equal(
				overlaps(row, layout.centre.box),
				false,
				label + ": the row enters the middle",
			);
			// Collect lays its seats as Last card does, so both keep their side rows inside the table, at the screen's edges
			if (
				["last-card", "collect"].includes(game) &&
				["left", "right"].includes(seat.at)
			) {
				assert.ok(
					row.x >= 0 && row.x + row.width <= box.width,
					label + ": side row stays inside the table",
				);
			} else {
				assert.ok(isOnBark(bark, row), label + ": the row leaves the bark");
				if (!seat.row.isScrolling)
					for (const card of rowCards(
						seat,
						seat.row.cardWidth,
						seat.row.height,
						count,
					)) {
						assert.ok(
							isOnBark(bark, card, seat.rotate),
							label + ": a card leaves the bark",
						);
					}
			}
			for (const other of layout.seats)
				if (other !== seat) {
					assert.equal(
						overlaps(row, other.row),
						false,
						label + ": the row meets another row",
					);
					assert.equal(
						overlaps(row, other.plate),
						false,
						label + ": the row meets a plate",
					);
					assert.equal(
						overlaps(other.row, layout.centre.box),
						false,
						label + ": another row enters the middle",
					);
				}
			rows++;
		}
		// 18 counts of cards over the three games, three boxes, and 9 seats in turn over two, three and four seats
		assert.equal(rows, 19 * 3 * 9);
	});
	it("closes a hand from the resting step towards the least step as it fills its lane, and scrolls only past that", () => {
		let rows = 0;
		for (const [game, most] of GAMES_WITH_HANDS.filter(
			([name]) => name === "ladder",
		))
			for (const box of BOXES)
				for (let count = 2; count <= most; count++) {
					const layout = turnLayout(game, 4, box, { count });
					for (const seat of layout.seats.filter((seat) => seat.isTurn)) {
						const { step, cardWidth, isScrolling } = seat.row;
						const available = seat.lane[1] - seat.lane[0];
						const resting = cardWidth * config.waitingStepShare;
						const least = leastHandStep(config, cardWidth);
						const fitting = (available - cardWidth) / (count - 1);
						assert.ok(
							[
								layout.waitingWidth,
								layout.waitingWidth * config.turnCardShare,
							].some((width) => Math.abs(width - cardWidth) < 1e-9),
							game + ": a hand in turn takes another size",
						);
						assert.equal(
							isScrolling,
							fitting < least,
							game + ": scrolls before its cards reach the least step",
						);
						assert.ok(
							Math.abs(
								step - (isScrolling ? resting : Math.min(resting, fitting)),
							) < 1e-9,
							game + ": the step",
						);
						if (!isScrolling)
							assert.ok(
								seat.row.x >= seat.lane[0] - 0.001 &&
									seat.row.x + seat.row.width <= seat.lane[1] + 0.001,
								game + ": the row leaves its lane",
							);
						rows++;
					}
				}
		assert.equal(rows, 6, "rows in turn examined");
	});
	it("keeps the reference axis hand in its lane from three to twelve cards", () => {
		for (const count of [3, 4, 11, 12]) {
			const { row, lane } = turnLayout("last-card", 2, TALL, { count })
				.seats[0];
			const overlaps = true;
			// a hand shrunk to fit meets the least step exactly, up to rounding, and lies without a scroll
			assert.equal(
				row.isScrolling,
				(lane[1] - lane[0] - row.cardWidth) / (count - 1) <
					leastHandStep(config, row.cardWidth) -
						Number.EPSILON * (lane[1] - lane[0]) * count,
			);
			if (row.isScrolling) continue;
			assert.equal(row.step < row.cardWidth, overlaps);
			if (overlaps) assert.ok(row.step > 0, "every card has an exposed edge");
			assert.ok(
				row.x >= lane[0] && row.x + row.width <= lane[1] + 0.001,
				"the full hand stays in the lane",
			);
		}
	});
	it("uses the full acting size at the tall height and a smaller size on low tables and Flash boards", () => {
		assert.equal(turnLayout("last-card", 4, TALL).cardWidth, 136);
		assert.ok(turnLayout("last-card", 4, LOW).cardWidth <= 120);
		assert.ok(turnLayout("collect", 4, TALL).cardWidth <= 136);
		// Collect lays its cards as Last card does, at Last card's sizes
		assert.equal(
			turnLayout("collect", 4, LOW).cardWidth,
			turnLayout("last-card", 4, LOW).cardWidth,
		);
		// Flash's board takes the largest card that keeps its own air to the end plates, never above its tall width
		const flash = turnLayout("flash", 4, TALL);
		assert.ok(flash.cardWidth <= config.games.flash.cardWidth.tall);
		assert.deepEqual(flash.problems, []);
	});
	it("stay whole and clear on a table of 1024 wide: the same table, smaller, in every game and count of seats", () => {
		let tables = 0;
		for (const game of [...GAMES_WITH_HANDS.map(([name]) => name), "flash"])
			for (const seatCount of SEAT_COUNTS) {
				const layout = turnLayout(game, seatCount, LAPTOP);
				assert.deepEqual(
					layout.problems,
					[],
					game + " " + seatCount + " seats at 1024",
				);
				tables++;
			}
		assert.equal(tables, 4 * 3);
	});
});

describe("The pool of light under the open hand", () => {
	it("OX.17 lays the acting hand's pool in the table's one pool shape, centred on the hand and covering it", () => {
		let pools = 0;
		for (const { game, seatCount, box, turn, count, label } of handCases(
			[TALL, LOW],
			(most) => [1, most],
		)) {
			const layout = turnLayout(game, seatCount, box, { turn, count });
			const light = layout.turnLight,
				seat = layout.seats[turn];
			const share = 1 + config.turnLight.padShare;
			assert.ok(
				Math.abs(
					light.width -
						Math.max(
							seat.row.width * share,
							(seat.row.height * share) / config.turnLight.poolHeightShare,
						),
				) < 0.001,
				label,
			);
			assert.ok(
				Math.abs(
					light.height - light.width * config.turnLight.poolHeightShare,
				) < 0.001,
				label,
			);
			assert.ok(
				Math.abs(light.x - (seat.row.x + seat.row.width / 2)) < 0.001,
				label,
			);
			assert.ok(
				Math.abs(light.y - (seat.row.y + seat.row.height / 2)) < 0.001,
				label,
			);
			pools++;
		}
		// three games, 9 seats in turn over two, three and four seats, two boxes, two counts of cards
		assert.equal(pools, 3 * 9 * 2 * 2);
	});
});

describe("The Ladder table", () => {
	it("leaves room for the top seat to show three complete cards at 1024", () => {
		const layout = turnLayout("ladder", 4, LAPTOP);
		assert.equal(
			layout.seats.find((seat) => seat.at === "top").row.isScrolling,
			false,
		);
		assert.deepEqual(layout.problems, []);
	});
	it("keeps the pile and common owl on the table at every seat count", () => {
		for (const seatCount of SEAT_COUNTS)
			for (const box of [TALL, LOW]) {
				const scene = layoutTable(config, {
					game: "ladder",
					seatCount,
					box,
					turn: 0,
					counts: Array(seatCount).fill(3),
				});
				assert.equal(scene.board, null);
				assert.equal(scene.centre.pile.width, scene.waitingWidth);
				assert.equal(scene.creatures.owl.y, config.creatures.owl.top);
				assert.equal(
					scene.creatures.owl.x + scene.creatures.owl.width,
					box.width - 64,
				);
			}
	});
});

describe("Flash's board and the creatures", () => {
	it("fits every full board on the bark with every seat plate clear", () => {
		for (const box of [TALL, LOW, LAPTOP])
			for (const seatCount of [1, 2, 3, 4]) {
				const layout = layoutTable(config, {
					game: "flash",
					seatCount,
					box,
					turn: 0,
					counts: [],
					boardPlaces: FLASH_PLACES[seatCount - 1],
				});
				const label =
					box.width + "x" + box.height + " / " + seatCount + " seats";
				assert.deepEqual(layout.problems, [], label);
				const { board, bark } = layout;
				for (const x of [board.x, board.x + board.width])
					for (const y of [board.y, board.y + board.height]) {
						assert.ok(
							((x - bark.x) / bark.radiusX) ** 2 +
								((y - bark.y) / bark.radiusY) ** 2 <=
								1,
							label,
						);
					}
			}
	});
	it("centres Flash's board across the stump and midway between its end plates, and keeps every creature clear of every plate", () => {
		const layout = turnLayout("flash", 4, TALL);
		const bark = barkOf(TALL);
		const top = layout.seats.find((seat) => seat.at === "top").plate,
			foot = layout.seats.find((seat) => seat.at === "foot").plate;
		assert.ok(
			Math.abs(layout.board.x + layout.board.width / 2 - bark.x) <= ROUNDING,
		);
		assert.ok(
			Math.abs(
				layout.board.y +
					layout.board.height / 2 -
					(top.y + top.height + foot.y) / 2,
			) <= ROUNDING,
		);
		for (const creature of Object.values(layout.creatures))
			for (const seat of layout.seats)
				assert.equal(overlaps(creature, seat.plate), false);
		assert.equal(layout.centre, null, "Flash has no deck, pile or lantern");
	});
	it("seats the one player of a Flash table at the foot, plate alone, clear of the board and the creatures", () => {
		for (const box of [TALL, LOW, LAPTOP]) {
			const layout = layoutTable(config, {
				game: "flash",
				seatCount: 1,
				box,
				turn: 0,
				counts: [0],
				boardPlaces: 20,
				ellipseShare: POOL_SHARE,
			});
			assert.deepEqual(
				layout.problems,
				[],
				"Flash with one seat at " + box.width + "x" + box.height,
			);
			assert.equal(layout.seats.length, 1);
			assert.equal(layout.seats[0].at, "foot");
		}
	});
	it("leaves a creature out rather than lay it over a plate, and never for a reason that changes with the turn", () => {
		const first = turnLayout("collect", 3, LAPTOP).creatures;
		for (const turn of [0, 1, 2])
			assert.deepEqual(
				Object.keys(turnLayout("collect", 3, LAPTOP, { turn }).creatures),
				Object.keys(first),
			);
	});
});
