// Scenery projects the fitted table into CSS coordinates.
import { readBoardViews } from "../adapters/board-script.mjs";
import {
	isHandArrangementStacked,
	applyHandPositions,
	readTableTurnSeat,
} from "./seats.mjs";
import {
	selectElements,
	pageDocument,
	findElement,
	table,
	root,
} from "../../../board-page.mjs";
import {
	gameData,
	stackedArrangement,
	readScreenClass,
	tableSeats,
} from "../../../game-tables.mjs";
import { readToken } from "../../../adapters/token-reads.mjs";
import { playing, findPlaySeat, reviewing } from "./table-opening.mjs";
import {
	paintCloudTransform,
	readCloudBox,
	readRearCloudBounds,
	readStumpClouds,
	readStumpMatrix,
	paintCloudVisibility,
} from "../views/stump-cloud.mjs";
import {
	paintCreaturePlacement,
	paintHandPoses,
	paintSeatPlacement,
	paintCentrePlacement,
	paintClearedTableLayout,
	paintFlashSpacing,
	paintHandScroll,
	paintHandWidth,
	paintTitleBottom,
	calculateRoundedLayoutLength,
} from "../views/table-layout.mjs";
import { readSeatId } from "../views/acting-seat.mjs";
import {
	isOpeningDeal,
	readCloudClearance,
	bindTableBox,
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
	writeHandDragCapture,
	isHandDragCaptured,
	isHandScrollable,
	readHandDragFontSize,
	readHandOffset,
	scrollHandTo,
} from "../adapters/hand-rail.mjs";
import { schedulePageFrame } from "../../../adapters/page-lifecycle.mjs";

let applySeatLights;
let applySeatLightOrder;
let isSetupReview;
// the table's box also changes where its content grows (a phone), so the places follow the box and not the window alone
let tableObserver;
let measuredWidth;
let measuredHeight;
export let tableLayout;

export function bindTableScenery({
	applySeatLights: applySeatLightsInput,
	applySeatLightOrder: orderSeatLightsInput,
	isSetupReview: readSetupReview,
}) {
	applySeatLights = applySeatLightsInput;
	applySeatLightOrder = orderSeatLightsInput;
	isSetupReview = readSetupReview;
}

export function measureStackedHand(hand) {
	const { width, scroll } = readHandWidths(hand);
	paintHandScroll(hand, width > 0 && scroll > width);
}
export function bindHandRail(hand) {
	let pointer, pressX, pressLeft;
	const onHandPress = (event) => {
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
	const onHandMove = (event) => {
		if (pointer !== event.pointerId || !event.buttons) return;
		const distance = event.clientX - pressX;
		if (!isHandDragCaptured(hand, pointer)) {
			const threshold =
				readHandDragFontSize(root) * parseFloat(readToken("--space-2"));
			if (Math.abs(distance) < threshold) return;
			writeHandDragCapture(hand, pointer);
		}
		scrollHandTo(hand, pressLeft - distance);
	};
	const clearHandPointer = () => {
		pointer = undefined;
	};
	bindHandRailEvents(hand, {
		press: onHandPress,
		move: onHandMove,
		release: clearHandPointer,
	});
}
export function applyTableLayout() {
	const tablePosition = playing?.table;
	const box = readTableBox(table);
	if (!tablePosition || !box.width) return;
	const screenClass = readScreenClass();
	const layout = readBoardViews().layout;
	const settings = layout.resolveLayoutSettings(
		gameData.layout,
		screenClass,
		tablePosition.game,
	);
	const hasBoard = settings.middle === "board";
	if (!tablePosition.rules.game.handSize && !hasBoard) return;
	measuredWidth = box.width;
	measuredHeight = box.height;
	const stump = readTableStump(table, findElement);
	if (!tableObserver) {
		tableObserver = bindTableBox(table, stump, () => {
			const current = readTableBox(table);
			if (current.width !== measuredWidth || current.height !== measuredHeight)
				applyTableLayout();
			else paintFittedStumpClouds(stump);
		});
	}
	if (isHandArrangementStacked !== stackedArrangement.matches)
		applyHandPositions(tablePosition, stackedArrangement.matches);
	const active = tablePosition.seats.map((row) => row.id);
	const arrangement =
		settings.arrangement === "stacked" ||
		!settings.seats.seatPlaces[layout.buildSeatCountKey(active.length)]
			? "stacked"
			: settings.arrangement;
	const isStacked = arrangement === "stacked";
	if (isStacked) {
		tableLayout = null;
		paintClearedTableLayout({
			table,
			seats: tableSeats,
			findElement,
			selectElements,
		});
	}
	// the seats' lengths below change the stump's size, so its clouds are fitted once the page has laid it out again
	schedulePageFrame(() => paintFittedStumpClouds(stump));
	if (hasBoard) {
		const { stackedColumns, columns, stackedGap, gap } = settings.board;
		paintFlashSpacing(
			table,
			isStacked ? stackedColumns : columns,
			isStacked ? stackedGap : gap,
		);
	}
	arrangements[arrangement]({
		tablePosition,
		box,
		screenClass,
		settings,
		active,
		layout,
		hasBoard,
	});
	applySeatLights();
}

const arrangements = {
	stacked: ({ settings }) => applyStackedArrangement(settings),
	unfitted: (context) => applyModelArrangement(context, false),
	placed: (context) => applyModelArrangement(context, true),
};

function applyStackedArrangement(settings) {
	paintTitleBottom(table, readTableTitleBottom(table, findElement));
	const width =
		settings.board?.stackedCardWidth ?? settings.hand.stackedCardWidth;
	paintHandWidth(table, width);
	readVisibleHands(tableSeats, findElement).forEach(measureStackedHand);
}

function applyModelArrangement(
	{ tablePosition, box, screenClass, settings, active, layout, hasBoard },
	shouldMeasureSeats,
) {
	const { calculateTableLayout, seatMeasurements } = layout;
	const hands = active.map((id) =>
		readLayoutCards(findPlaySeat(id), selectElements),
	);
	applySeatLightOrder(active);
	const options = {
		game: tablePosition.game,
		seatCount: active.length,
		box: { width: box.width, height: box.height },
		// the opening deal lays every hand at the waiting size; the hand in turn grows when the lights come up after it
		turn: isOpeningDeal(table)
			? -1
			: active.indexOf(readSeatId(readTableTurnSeat())),
		counts: hands.map((hand) => hand.length),
		hands: hands.map((hand) => hand.map(readLayoutCardId)),
		screenClass,
		boardPlaces: hasBoard ? tablePosition.zones.laid.length : undefined,
	};
	tableLayout = calculateTableLayout(gameData.layout, options);
	paintHandWidth(table, tableLayout.cardWidth);
	const paintSeats = () =>
		active.forEach((id, index) => {
			paintSeatPlacement(
				findPlaySeat(id),
				tableLayout.seats[index],
				findElement,
			);
		});
	paintSeats();
	if (!hasBoard && shouldMeasureSeats) {
		tableLayout = calculateTableLayout(gameData.layout, {
			...options,
			...seatMeasurements(active.map(findPlaySeat), hands),
		});
		paintSeats();
	}
	if ((reviewing || isSetupReview()) && tableLayout.problems.length)
		console.warn("Table layout", tableLayout.problems);
	paintHandPoses(hands, tableLayout.seats);
	paintCentrePlacement(
		{ table, findElement },
		{
			centre: tableLayout.centre,
			board: tableLayout.board,
			labelHeight: settings.centre.labelHeight,
			boardWidth: findBoardWidth(tableLayout),
		},
	);
	paintCreaturePlacement(table, findElement, tableLayout.creatures);
}

export function startTableScenery() {
	tableLayout = null;
	tableObserver = null;
}

// Keep the cloud drawings at their own proportions as the stump stretches.
function paintFittedStumpClouds(stump) {
	const matrix = readStumpMatrix(stump);
	if (!matrix) return;
	const horizontal = Math.hypot(matrix.a, matrix.b),
		vertical = Math.hypot(matrix.c, matrix.d);
	if (horizontal <= 0 || vertical <= 0) return;
	const scale = horizontal / vertical;
	// Keep the correction outside the use element so its authored placement and the shadow move with it.
	for (const cloud of readStumpClouds(stump, selectElements)) {
		const { y, height } = readCloudBox(cloud);
		const centre = y + height / 2;
		const lift =
			"translate(0 " + centre * (1 - scale) + ") scale(1 " + scale + ")";
		paintCloudTransform(cloud, lift);
		paintCloudVisibility(cloud, true);
		const bounds = readRearCloudBounds(cloud);
		if (!bounds) continue;
		const { words, plate } = readCloudClearance({
			page: pageDocument,
			table,
			findElement,
		});
		const across = resolveCloudShift(bounds, words, plate, gameData.layout.air);
		if (across === null) paintCloudVisibility(cloud, false);
		else if (across)
			paintCloudTransform(
				cloud,
				"translate(" + across / horizontal + " 0) " + lift,
			);
	}
}

// A cloud that cannot fit between the title and the top plate is left out.
function resolveCloudShift(cloud, words, plate, air) {
	const isIntersectingCloud = (box) =>
		box.top < cloud.bottom && box.bottom > cloud.top;
	const start = Math.max(
		-Infinity,
		...words.filter(isIntersectingCloud).map((box) => box.right + air),
	);
	const end = plate && isIntersectingCloud(plate) ? plate.left - air : Infinity;
	if (cloud.left >= start && cloud.right <= end) return 0;
	if (!Number.isFinite(start + end) || end - start < cloud.width) return null;
	return (start + end - cloud.left - cloud.right) / 2;
}

// Summing rounded cards and gaps keeps the last card from wrapping.
function findBoardWidth({ board, cardWidth }) {
	if (!board) return undefined;
	return (
		calculateRoundedLayoutLength(cardWidth) * board.columns +
		calculateRoundedLayoutLength(board.gap) * (board.columns - 1)
	);
}
