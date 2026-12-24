// Replays the frozen desktop matrix and supplies independent geometry for its comparisons.
import { combinations } from "../../support/cloudforest/combinations.mjs";
import { startPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import { tableLayout as config } from "../../../src/cloudforest/build/content/page-settings.mjs";
import { buildSeatCountKey } from "../../../src/cloudforest/features/table/engine/layout/table-geometry.mjs";
import { calculateTableLayout as calculateLayout } from "../../../src/cloudforest/features/table/engine/layout/table-layout.mjs";

import { findScreenClass } from "../../../src/cloudforest/features/layout/screen-class.mjs";

startPageInputs();

const calculateTableLayout = (settings, input) =>
	calculateLayout(settings, {
		...input,
		screenClass:
			input.screenClass ??
			findScreenClass(input.box.width, settings.screenBounds),
	});

const TALL = { width: 1440, height: 847 };
const LOW = { width: 1440, height: 727 };
const LAPTOP = { width: 1024, height: 715 };
const BOXES = [TALL, LOW, LAPTOP];
const SEAT_COUNTS = [2, 3, 4];
const GAMES_WITH_HANDS = [
	["last-card", 9],
	["ladder", 3],
	["collect", 7],
];

const LARGE_STEP = 136;
const LAYOUT_PIXEL_ROUNDING = 1;
const MOST_OFFSET_DEGREES = 3;
const POOL_SHARE = 0.6;
const FLASH_PLACES = [20, 20, 30, 20];

const turnLayout = ({
	game,
	seatCount,
	box,
	options: { turn = 0, count } = {},
}) =>
	calculateTableLayout(config, {
		game,
		seatCount,
		box,
		turn,
		counts: config.seats.seatPlaces[buildSeatCountKey(seatCount)].map(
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
	x: box.width * config.surface.centreX,
	y: box.height * config.surface.centreY,
	rx: box.width * config.surface.radiusX,
	ry: box.height * config.surface.radiusY,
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

const rowCards = ({ seat, cardWidth, cardHeight, count }) =>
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

const SEATED_GAMES = ["last-card", "collect", "ladder"];
const DESKTOP_SWEEP_BOXES = [...config.proofBoxes];
for (let width = 1024; width <= 1440; width += 26)
	for (let height = 600; height <= 860; height += 26)
		DESKTOP_SWEEP_BOXES.push({ width, height });
const gap = (a, b) =>
	Math.hypot(
		Math.max(0, b.x - a.x - a.width, a.x - b.x - b.width),
		Math.max(0, b.y - a.y - a.height, a.y - b.y - b.height),
	);
// The owners' rule for one hand: its cards never change size as it grows; it closes towards the least step that keeps every
// corner tab whole, and past that it scrolls. The hand in turn is a share larger than every other hand.
function expectedHand(lane, count, cardWidth) {
	const available = lane[1] - lane[0],
		gaps = Math.max(0, count - 1);
	const fitted = gaps
		? available / (1 + gaps * config.leastStepShare)
		: cardWidth;
	return { cardWidth, isScrolling: fitted < cardWidth };
}
function expectedRow(scene, seat, count) {
	return expectedHand(
		seat.lane,
		count,
		scene.waitingWidth * (seat.isTurn ? config.turnCardShare : 1),
	);
}
function plateBlock(seat) {
	return { ...seat.plate, height: seat.plate.height + (seat.bar ?? 0) };
}

const HAND_SIZES = [1, 6, 12, 20];
const AXIS_PLACES = ["foot", "top"];
// an edge the rules align is equal to the pixel; a clearance the model keeps is config.slack
const EDGE_ROUNDING = 0.5;
const near = (a, b) => Math.abs(a - b) <= EDGE_ROUNDING;
const lay = ({ game, seatCount, box, turn, count }) =>
	calculateTableLayout(config, {
		game,
		seatCount,
		box,
		turn,
		counts: Array.from({ length: seatCount }, () => count),
	});
// the stump's edge at a height, on the seat's side
const stumpEdgeAt = (bark, y, isLeft) => {
	const across = (y - bark.y) / bark.radiusY;
	const half = bark.radiusX * Math.sqrt(Math.max(0, 1 - across * across));
	return isLeft ? bark.x - half : bark.x + half;
};

// every table of one game, count of seats and box: each seat in turn with each hand size
function tablesOf(game, seatCount, box) {
	const turns = Array.from({ length: seatCount + 1 }, (_, i) => i - 1);
	return Array.from(
		combinations({ turn: turns, count: HAND_SIZES }),
		({ turn, count }) => ({
			turn,
			count,
			layout: lay({ game, seatCount, box, turn, count }),
		}),
	);
}

function eachTable(check) {
	for (const row of combinations({
		box: config.proofBoxes,
		game: SEATED_GAMES,
		seatCount: [1, 2, 3, 4],
	})) {
		check({ ...row, tables: tablesOf(row.game, row.seatCount, row.box) });
	}
}
export {
	calculateTableLayout,
	AXIS_PLACES,
	BOXES,
	DESKTOP_SWEEP_BOXES,
	FLASH_PLACES,
	GAMES_WITH_HANDS,
	LAPTOP,
	LARGE_STEP,
	LAYOUT_PIXEL_ROUNDING,
	LOW,
	MOST_OFFSET_DEGREES,
	POOL_SHARE,
	SEATED_GAMES,
	SEAT_COUNTS,
	TALL,
	barkOf,
	eachTable,
	expectedRow,
	gap,
	handCases,
	isOnBark,
	lay,
	near,
	overlaps,
	plateBlock,
	rowCards,
	stumpEdgeAt,
	turnLayout,
};
