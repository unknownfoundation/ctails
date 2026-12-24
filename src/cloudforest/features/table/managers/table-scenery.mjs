// Scenery projects the fitted table into CSS coordinates.
import { readBoardViews } from "../adapters/board-script.mjs";
import { handsOnPhone, positionHands, mover } from "./seats.mjs";
import { $$, pageDocument, $, table, root } from "../../../board-page.mjs";
import {
	gameData,
	narrow,
	readPageViewportClass,
	seats,
} from "../../../game-tables.mjs";
import { readToken } from "../../../adapters/token-reads.mjs";
import { playing, playSeat, reviewing } from "./table-opening.mjs";
import {
	paintCloudTransform,
	readCloudBox,
	readRearCloudBounds,
	readStumpClouds,
	readStumpMatrix,
	showCloud,
} from "../views/stump-cloud.mjs";
import {
	applyCreatures,
	applyHandPoses,
	applySeatPlace,
	applyTableCentre,
	clearTableLayout,
	paintFlashSpacing,
	paintHandScroll,
	paintHandWidth,
	paintTitleBottom,
	roundedLayoutLength,
} from "../views/table-layout.mjs";
import { readSeatId } from "../views/acting-seat.mjs";
import {
	isOpeningDeal,
	measureCloudClearance,
	observeTableBox,
	readHandWidths,
	readLayoutCardId,
	readLayoutCards,
	readTableBox,
	readTableStump,
	readTableTitleBottom,
	readVisibleHands,
} from "../adapters/table-box.mjs";
import {
	bindHandRailEvents,
	captureHandDrag,
	isHandDragCaptured,
	isHandScrollable,
	readHandDragFontSize,
	readHandOffset,
	scrollHandTo,
} from "../adapters/hand-rail.mjs";
import { schedulePageFrame } from "../../../adapters/page-lifecycle.mjs";

let light;
let orderSeatLights;
let isSetupReview;

export function connectTableScenery({
	light: lightInput,
	orderSeatLights: orderSeatLightsInput,
	isSetupReview: readSetupReview,
}) {
	light = lightInput;
	orderSeatLights = orderSeatLightsInput;
	isSetupReview = readSetupReview;
}

export let tableLayout;
export function measureStackedHand(hand) {
	const { width, scroll } = readHandWidths(hand);
	paintHandScroll(hand, width > 0 && scroll > width);
}
export function bindHandRail(hand) {
	let pointer, pressX, pressLeft;
	const press = (event) => {
		if (
			event.pointerType !== "mouse" ||
			event.button !== 0 ||
			!isHandScrollable(hand)
		)
			return;
		pointer = event.pointerId;
		pressX = event.clientX;
		pressLeft = readHandOffset(hand);
	};
	const move = (event) => {
		if (pointer !== event.pointerId || !event.buttons) return;
		const distance = event.clientX - pressX;
		if (!isHandDragCaptured(hand, pointer)) {
			const threshold =
				readHandDragFontSize(root) * parseFloat(readToken("--s-2"));
			if (Math.abs(distance) < threshold) return;
			captureHandDrag(hand, pointer);
		}
		scrollHandTo(hand, pressLeft - distance);
	};
	const release = () => {
		pointer = undefined;
	};
	bindHandRailEvents(hand, { press, move, release });
}
// the table's box also changes where its content grows (a phone), so the places follow the box and not the window alone
let tableObserver;
let measuredWidth;
let measuredHeight;
export function layOutTable() {
	const t = playing?.table;
	const box = readTableBox(table);
	if (!t || !box.width) return;
	const screenClass = readPageViewportClass();
	const layout = readBoardViews().layout;
	const settings = layout.resolveLayoutSettings(
		gameData.layout,
		screenClass,
		t.game,
	);
	const hasBoard = settings.middle === "board";
	if (!t.rules.game.handSize && !hasBoard) return;
	measuredWidth = box.width;
	measuredHeight = box.height;
	const stump = readTableStump(table, $);
	if (!tableObserver) {
		tableObserver = observeTableBox(table, stump, () => {
			const current = readTableBox(table);
			if (current.width !== measuredWidth || current.height !== measuredHeight)
				layOutTable();
			else fitStumpClouds(stump);
		});
	}
	if (handsOnPhone !== narrow.matches) positionHands(t, narrow.matches);
	const active = t.seats.map((row) => row.id);
	const arrangement =
		settings.arrangement === "stacked" ||
		!settings.seats.seatPlaces[layout.buildSeatCountKey(active.length)]
			? "stacked"
			: settings.arrangement;
	const isStacked = arrangement === "stacked";
	if (isStacked) {
		tableLayout = null;
		clearTableLayout({ table, seats, $, $$ });
	}
	// the seats' lengths below change the stump's size, so its clouds are fitted once the page has laid it out again
	schedulePageFrame(() => fitStumpClouds(stump));
	if (hasBoard) {
		const { stackedColumns, columns, stackedGap, gap } = settings.board;
		paintFlashSpacing(
			table,
			isStacked ? stackedColumns : columns,
			isStacked ? stackedGap : gap,
		);
	}
	arrangements[arrangement]({
		t,
		box,
		screenClass,
		settings,
		active,
		layout,
		hasBoard,
	});
	light();
}

const arrangements = {
	stacked: ({ settings }) => applyStackedArrangement(settings),
	unfitted: (context) => applyModelArrangement(context, false),
	placed: (context) => applyModelArrangement(context, true),
};

function applyStackedArrangement(settings) {
	paintTitleBottom(table, readTableTitleBottom(table, $));
	const width =
		settings.board?.stackedCardWidth ?? settings.hand.stackedCardWidth;
	paintHandWidth(table, width);
	readVisibleHands(seats, $).forEach(measureStackedHand);
}

function applyModelArrangement(
	{ t, box, screenClass, settings, active, layout, hasBoard },
	shouldMeasureSeats,
) {
	const { calculateTableLayout, seatMeasurements } = layout;
	const hands = active.map((id) => readLayoutCards(playSeat(id), $$));
	orderSeatLights(active);
	const options = {
		game: t.game,
		seatCount: active.length,
		box: { width: box.width, height: box.height },
		// the opening deal lays every hand at the waiting size; the hand in turn grows when the lights come up after it
		turn: isOpeningDeal(table) ? -1 : active.indexOf(readSeatId(mover())),
		counts: hands.map((hand) => hand.length),
		hands: hands.map((hand) => hand.map(readLayoutCardId)),
		screenClass,
		boardPlaces: hasBoard ? t.zones.laid.length : undefined,
	};
	tableLayout = calculateTableLayout(gameData.layout, options);
	paintHandWidth(table, tableLayout.cardWidth);
	const placeSeats = () =>
		active.forEach((id, index) => {
			applySeatPlace(playSeat(id), tableLayout.seats[index], $);
		});
	placeSeats();
	if (!hasBoard && shouldMeasureSeats) {
		tableLayout = calculateTableLayout(gameData.layout, {
			...options,
			...seatMeasurements(active.map(playSeat), hands),
		});
		placeSeats();
	}
	if ((reviewing || isSetupReview()) && tableLayout.problems.length)
		console.warn("Table layout", tableLayout.problems);
	applyHandPoses(hands, tableLayout.seats);
	applyTableCentre(
		{ table, $ },
		{
			centre: tableLayout.centre,
			board: tableLayout.board,
			labelHeight: settings.centre.labelHeight,
			boardWidth: findBoardWidth(tableLayout),
		},
	);
	applyCreatures(table, $, tableLayout.creatures);
}

export function initializeTableScenery() {
	tableLayout = null;
	tableObserver = null;
}

// Keep the cloud drawings at their own proportions as the stump stretches.
function fitStumpClouds(stump) {
	const matrix = readStumpMatrix(stump);
	if (!matrix) return;
	const horizontal = Math.hypot(matrix.a, matrix.b),
		vertical = Math.hypot(matrix.c, matrix.d);
	if (horizontal <= 0 || vertical <= 0) return;
	const scale = horizontal / vertical;
	// Keep the correction outside the use element so its authored placement and the shadow move with it.
	for (const cloud of readStumpClouds(stump, $$)) {
		const { y, height } = readCloudBox(cloud);
		const centre = y + height / 2;
		const lift =
			"translate(0 " + centre * (1 - scale) + ") scale(1 " + scale + ")";
		paintCloudTransform(cloud, lift);
		showCloud(cloud, true);
		const bounds = readRearCloudBounds(cloud);
		if (!bounds) continue;
		const { words, plate } = measureCloudClearance({
			page: pageDocument,
			table,
			$,
		});
		const across = findCloudShift(bounds, words, plate, gameData.layout.air);
		if (across === null) showCloud(cloud, false);
		else if (across)
			paintCloudTransform(
				cloud,
				"translate(" + across / horizontal + " 0) " + lift,
			);
	}
}

// A cloud that cannot fit between the title and the top plate is left out.
function findCloudShift(cloud, words, plate, air) {
	const meets = (box) => box.top < cloud.bottom && box.bottom > cloud.top;
	const start = Math.max(
		-Infinity,
		...words.filter(meets).map((box) => box.right + air),
	);
	const end = plate && meets(plate) ? plate.left - air : Infinity;
	if (cloud.left >= start && cloud.right <= end) return 0;
	if (!Number.isFinite(start + end) || end - start < cloud.width) return null;
	return (start + end - cloud.left - cloud.right) / 2;
}

// Summing rounded cards and gaps keeps the last card from wrapping.
function findBoardWidth({ board, cardWidth }) {
	if (!board) return undefined;
	return (
		roundedLayoutLength(cardWidth) * board.columns +
		roundedLayoutLength(board.gap) * (board.columns - 1)
	);
}
