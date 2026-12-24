// Scenery projects the fitted table into CSS coordinates.
import {
	ARRANGEMENT_PLACED,
	ARRANGEMENT_STACKED,
	ARRANGEMENT_UNFITTED,
	ZONE_LAID,
} from "../../../consts/game-vocabulary.mjs";

import {
	findElement,
	pageDocument,
	selectElements,
	table,
} from "../../../adapters/board-page.mjs";
import { readBoardViews } from "../../../adapters/board-script.mjs";
import { gameData, tableSeats } from "../../../adapters/game-tables.mjs";
import { schedulePageFrame } from "../../../adapters/page-lifecycle.mjs";
import { readPixels } from "../../../adapters/token-reads.mjs";
import {
	bindHandRailEvents,
	isHandDragCaptured,
	isHandScrollable,
	readHandOffset,
	scrollHandTo,
	writeHandDragCapture,
} from "../adapters/hand-rail.mjs";
import {
	bindTableBox,
	isOpeningDeal,
	readCloudBox,
	readCloudClearance,
	readHandWidths,
	readLayoutCardId,
	readLayoutCards,
	readRearCloudBounds,
	readStumpClouds,
	readStumpMatrix,
	readTableBox,
	readTableContentWidth,
	readTableStump,
	readTableTitleBottom,
	readVisibleHands,
} from "../adapters/table-box.mjs";
import { readSeatId } from "../adapters/table-elements.mjs";
import {
	paintCloudTransform,
	paintCloudVisibility,
} from "../views/stump-cloud.mjs";
import {
	paintCentrePlacement,
	paintClearedTableLayout,
	paintCritterPlacement,
	paintHandPoses,
	paintHandScroll,
	paintHandWidth,
	paintSeatPlacement,
	paintTitleBottom,
} from "../views/table-layout.mjs";
import {
	applyHandPositions,
	isHandArrangementStacked,
	readTableTurnSeat,
} from "./seats.mjs";
import { findPlaySeat, playing } from "./table-opening.mjs";

let resolveTableArrangement;

let applySeatLights;

let applySeatLightOrder;

// the table's box also changes where its content grows (a phone), so the places follow the box and not the window alone
let tableObserver;

let measuredWidth;

let measuredHeight;

export let tableLayout;

const applyModelArrangement = (
	{ tablePosition, box, screenClass, settings, active, layout, hasBoard },
	shouldMeasureSeats,
) => {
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
		boardPlaces: hasBoard ? tablePosition.zones[ZONE_LAID].length : undefined,
	};
	tableLayout = calculateTableLayout(gameData.layout, options);
	paintHandWidth(table, tableLayout.cardWidth);
	const applySeats = () =>
		active.forEach((id, index) => {
			paintSeatPlacement(
				findPlaySeat(id),
				tableLayout.seats[index],
				findElement,
			);
		});
	applySeats();
	if (!hasBoard && shouldMeasureSeats) {
		tableLayout = calculateTableLayout(gameData.layout, {
			...options,
			...seatMeasurements(active.map(findPlaySeat), hands),
		});
		applySeats();
	}
	paintHandPoses(hands, tableLayout.seats);
	paintCentrePlacement(
		{ table, findElement },
		{
			centre: tableLayout.centre,
			board: tableLayout.board,
			labelHeight: settings.centre.labelHeight,
		},
	);
	paintCritterPlacement(table, findElement, tableLayout.critters);
};

// A cloud that cannot fit between the title and the top plate is left out.
const resolveCloudShift = ({ cloud, words, plate, air }) => {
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
};

// Keep the cloud drawings at their own proportions as the stump stretches.
const applyFittedStumpClouds = (stump) => {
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
		const lift = `translate(0 ${centre * (1 - scale)}) scale(1 ${scale})`;
		paintCloudTransform(cloud, lift);
		paintCloudVisibility(cloud, true);
		const bounds = readRearCloudBounds(cloud);
		if (!bounds) continue;
		const { words, plate } = readCloudClearance({
			page: pageDocument,
			table,
			findElement,
		});
		const across = resolveCloudShift({
			cloud: bounds,
			words,
			plate,
			air: gameData.layout.air,
		});
		if (across === null) paintCloudVisibility(cloud, false);
		else if (across)
			paintCloudTransform(cloud, `translate(${across / horizontal} 0) ${lift}`);
	}
};

export const bindTableScenery = ({
	resolveArrangement,
	applySeatLights: applySeatLightsInput,
	applySeatLightOrder: applySeatLightOrderInput,
}) => {
	resolveTableArrangement = resolveArrangement;
	applySeatLights = applySeatLightsInput;
	applySeatLightOrder = applySeatLightOrderInput;
};

export const measureStackedHand = (hand) => {
	const { width, scroll } = readHandWidths(hand);
	paintHandScroll(hand, width > 0 && scroll > width);
};

const applyStackedArrangement = ({
	settings,
	layout,
	tablePosition,
	hasBoard,
}) => {
	paintTitleBottom(table, readTableTitleBottom(table, findElement));
	if (hasBoard) {
		const { board, cardWidth } = layout.calculateStackedFlashBoard(settings, {
			width: readTableContentWidth(table),
			boardPlaces: tablePosition.zones[ZONE_LAID].length,
		});
		paintHandWidth(table, cardWidth);
		paintCentrePlacement({ table, findElement }, { board });
	} else {
		paintHandWidth(table, settings.hand.stackedCardWidth);
	}
	readVisibleHands(tableSeats, findElement).forEach(measureStackedHand);
};

const arrangements = {
	[ARRANGEMENT_STACKED]: applyStackedArrangement,
	[ARRANGEMENT_UNFITTED]: (context) => applyModelArrangement(context, false),
	[ARRANGEMENT_PLACED]: (context) => applyModelArrangement(context, true),
};

export const bindHandRail = (hand) => {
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
			const threshold = readPixels("--space-2");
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
};

export const applyTableHandArrangement = (tablePosition) => {
	const { isStacked } = resolveTableArrangement(tablePosition);
	applyHandPositions(tablePosition, isStacked);
};

export const applyTableLayout = (tablePosition) => {
	const box = readTableBox(table);
	if (!(tablePosition && box.width)) return;
	const layout = readBoardViews().layout;
	const { screenClass, settings, arrangement, isStacked } =
		resolveTableArrangement(tablePosition);
	const hasBoard = settings.middle === "board";
	if (!(tablePosition.rules.game.handSize || hasBoard)) return;
	measuredWidth = box.width;
	measuredHeight = box.height;
	const stump = readTableStump(table, findElement);
	if (!tableObserver) {
		tableObserver = bindTableBox({
			table,
			stump,
			onResize: () => {
				const current = readTableBox(table);
				if (
					current.width !== measuredWidth ||
					current.height !== measuredHeight
				)
					applyTableLayout(playing?.table);
				else applyFittedStumpClouds(stump);
			},
		});
	}
	if (isHandArrangementStacked !== isStacked)
		applyHandPositions(tablePosition, isStacked);
	const active = tablePosition.seats.map((row) => row.id);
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
	schedulePageFrame(() => applyFittedStumpClouds(stump));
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
};

export const startTableScenery = () => {
	tableLayout = null;
	tableObserver = null;
};
