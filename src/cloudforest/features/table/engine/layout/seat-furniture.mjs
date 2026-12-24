// Every hand shares the narrowest seat's lane on the fullest table.
import {
	FOOT_SEAT_PLACE,
	LEFT_SEAT_PLACE,
	RIGHT_SEAT_PLACE,
	TOP_SEAT_PLACE,
} from "../../../../consts/game-vocabulary.mjs";
import {
	buildSeatCountKey,
	findFullestSeatCount,
} from "../../../../engine/table-seats.mjs";
import {
	calculateLeastHandStep,
	calculateTurnCardWidth,
} from "./hand-rows.mjs";
import {
	calculateSurfaceAnchor,
	calculateSurfaceAngle,
	calculateSurfaceHalfHeight,
	calculateSurfaceHalfWidth,
} from "./surface.mjs";
import {
	calculateBottomEdge,
	calculateRadians,
	calculateRightEdge,
} from "./table-geometry.mjs";
import { calculateMiddlePlacement } from "./table-heap.mjs";

// Every hand lies in a lane of one width on a screen, the narrowest any seat has at the fullest table of either plate shape,
// so a hand of a given length closes, shrinks and scrolls alike at every seat, in every game and at every count of seats.
const sharedLanes = new WeakMap();

// Plain and barred plates both set the lane, regardless of which one is drawn.
export const PLATE_BAR_VARIANTS = Object.freeze([false, true]);

const calculateAxisSeat = ({
	config,
	scene,
	place,
	bar,
	minimumBottom = 0,
}) => {
	const { ring, plate, head, share } = scene;
	const { at } = place,
		isTopSeat = at === TOP_SEAT_PLACE;
	const x = place.rotate
		? calculateSurfaceAnchor(ring, scene.share, place).x
		: ring.x;
	const rim = calculateSurfaceHalfHeight(ring, x - ring.x);
	// A wider reach gives the top and foot hands more room before they scroll.
	const { axisHandWidth, reachShare } = config.hand;
	const reach = (axisHandWidth * reachShare * share) / 2;
	const { across, down } = scene.tilt;
	const depth = calculateSurfaceHalfHeight(ring, reach + across) - down;
	// On a wide, flat stump the chord near the rim narrows: the top hand comes inward until a dealt hand in turn fits on the bark
	const turnWidth = calculateTurnCardWidth(config, scene.waitingWidth);
	const dealtHalf =
		(turnWidth +
			(config.seats.ring.initialHandTarget - 1) *
				calculateLeastHandStep(config, turnWidth)) /
		2;
	const fitsBark =
		scene.bark.y -
		calculateSurfaceHalfHeight(
			scene.bark,
			dealtHalf + Math.abs(x - scene.bark.x) + across,
		) +
		down;
	const outerLine = isTopSeat
		? Math.max(ring.y - depth - config.seats.ring.topRise, fitsBark)
		: Math.max(ring.y + depth, minimumBottom);
	// Keep the full plate where the longest hand in turn fits beside it. At a pinched title
	// the scaled plate width is the lower bound.
	const obstacle = isTopSeat ? head.title : scene.critters.hedgehog;
	// the top plate leaves room for the longest hand in turn at the least step that keeps every corner tab whole
	const rankLane =
		scene.waitingWidth +
		(config.seats.ring.longestInTurn - 1) *
			calculateLeastHandStep(config, scene.waitingWidth);
	const beside =
		x - calculateRightEdge(obstacle) - config.air - plate.gapBeside;
	const width = isTopSeat
		? Math.min(
				plate.width,
				Math.max(plate.widthLeast, plate.width * share, beside - rankLane / 2),
			)
		: plate.width;
	const bark = scene.bark;
	const outerReach = calculateSurfaceHalfWidth(
		bark,
		Math.abs(outerLine - bark.y) + down,
	);
	const half = Math.max(
		0,
		Math.min(
			outerReach - Math.abs(x - bark.x) - across,
			reach,
			beside - width,
			isTopSeat ? scene.speech.x - config.air - across - x : Infinity,
		),
	);
	const lane = [x - half, x + half];
	const y = isTopSeat ? outerLine : outerLine - plate.height - bar;
	return {
		at,
		anchor: { x, y: ring.y + (isTopSeat ? -rim : rim) },
		outerLine,
		lane,
		bar,
		plate: {
			x: lane[0] - plate.gapBeside - width,
			y,
			width,
			height: plate.height,
		},
	};
};

const calculateSideRowTop = ({ config, scene, place, top, barRoom }) => {
	const { ring, plate, cardHeight } = scene;
	const obstacles = [
		scene.head.title,
		scene.speech,
		scene.critters.owl,
		{ ...top.plate, height: top.plate.height + barRoom },
	];
	const referenceTop = place.rotate
		? calculateSurfaceAnchor(ring, scene.share, place).y - cardHeight / 2
		: ring.y - cardHeight / 2;
	const restTop = Math.max(
		referenceTop,
		...obstacles.map(
			(box) =>
				calculateBottomEdge(box) +
				config.air +
				plate.height +
				barRoom +
				config.air +
				scene.tilt.down,
		),
	);
	const above = plate.height + config.air + scene.tilt.down;
	// The left and right hands share a height across games. A wider chord helps
	// both plate shapes only up to the first one whose top balances the card bottom.
	const plainBalance = ring.y + (above - cardHeight) / 2;
	const target =
		restTop < plainBalance
			? plainBalance
			: Math.min(restTop, plainBalance + barRoom / 2);
	return restTop + (target - restTop) * config.seats.ring.sideApproach;
};

const calculateSideSeat = ({ config, scene, place, axes, bar, rowTop }) => {
	const { ring, plate, cardHeight } = scene,
		{ at } = place,
		isLeftSeat = at === LEFT_SEAT_PLACE;
	const plateTop = rowTop - plate.height - config.air - scene.tilt.down - bar;
	const reach = Math.max(
		Math.abs(plateTop - ring.y),
		Math.abs(rowTop + cardHeight - ring.y),
	);
	const half = calculateSurfaceHalfWidth(ring, reach);
	const edge = ring.x + (isLeftSeat ? -half : half);
	const middleGap = config.airToMiddle + scene.tilt.across;
	let inner = isLeftSeat
		? scene.centre.box.x - middleGap
		: calculateRightEdge(scene.centre.box) + middleGap;
	for (const axis of axes) {
		const y =
			axis.at === TOP_SEAT_PLACE ? axis.outerLine : axis.outerLine - cardHeight;
		const verticalDisplacement = Math.max(
			y - rowTop - cardHeight - 2 * scene.tilt.down,
			rowTop - y - cardHeight - 2 * scene.tilt.down,
			0,
		);
		if (verticalDisplacement >= config.air) continue;
		const horizontalDisplacement = Math.sqrt(
			config.air ** 2 - verticalDisplacement ** 2,
		);
		inner = isLeftSeat
			? Math.min(
					inner,
					axis.lane[0] - horizontalDisplacement - 2 * scene.tilt.across,
				)
			: Math.max(
					inner,
					axis.lane[1] + horizontalDisplacement + 2 * scene.tilt.across,
				);
	}
	const y = place.rotate ? rowTop + cardHeight / 2 : ring.y;
	const anchorX =
		ring.x +
		(isLeftSeat ? -1 : 1) * calculateSurfaceHalfWidth(ring, y - ring.y);
	return {
		at,
		side: at,
		anchor: { x: anchorX, y },
		outerLine: rowTop,
		bar,
		lane: isLeftSeat ? [edge, inner] : [inner, edge],
		plate: {
			x: isLeftSeat ? edge : edge - plate.sideWidth,
			y: plateTop,
			width: plate.sideWidth,
			height: plate.height,
		},
	};
};

// A side hand keeps its outer edge, an axis hand its centre; a side plate stays where it stands, and a top or foot plate
// follows its narrowed hand, so every plate stands the same gap from its own hand.
const buildSharedLane = (seat, width) => {
	const [start, end] = seat.lane;
	if (end - start <= width) return seat.lane;
	if (seat.side === LEFT_SEAT_PLACE) return [start, start + width];
	if (seat.side === RIGHT_SEAT_PLACE) return [end - width, end];
	return [seat.anchor.x - width / 2, seat.anchor.x + width / 2];
};

const buildSeatBesideLane = (seat, width, gapBeside) => {
	const lane = buildSharedLane(seat, width);
	if (seat.side) return { ...seat, lane };
	return {
		...seat,
		lane,
		plate: { ...seat.plate, x: lane[0] - gapBeside - seat.plate.width },
	};
};

export const buildTableFurniture = ({
	config,
	frame,
	input,
	cardWidth,
	options: { isLaneShared = true, hasPlateBar = config.hasPlateBar } = {},
}) => {
	const scene = {
		...frame,
		cardWidth,
		waitingWidth: cardWidth * config.hand.waitingShare,
		cardHeight: cardWidth * config.cardHeightShare,
	};
	const sin = Math.sin(calculateRadians(config.cardTilt.turn));
	scene.tilt = {
		across: (scene.cardHeight * sin) / 2 + config.cardTilt.shiftAcross,
		down: (cardWidth * sin) / 2 + config.cardTilt.shift,
	};
	const { offset, icon, markGap, mark } = config.plateBar;
	const barRoom = offset + icon + markGap + mark;
	const bar = hasPlateBar ? barRoom : 0;
	const key = buildSeatCountKey(input.seatCount);
	const places = config.seats.seatPlaces[key].map((at) => ({
		at,
		angle: config.seats.places[at].angle,
		...config.seats.seatShifts[key]?.[at],
	}));
	const topPlace = places.find((place) => place.at === TOP_SEAT_PLACE);
	const top = calculateAxisSeat({
		config,
		scene,
		place: topPlace ?? { at: TOP_SEAT_PLACE },
		bar,
	});
	const sideTops = new Map(
		places
			.filter(
				(place) =>
					place.at === LEFT_SEAT_PLACE || place.at === RIGHT_SEAT_PLACE,
			)
			.map((place) => [
				place.at,
				calculateSideRowTop({ config, scene, place, top, barRoom }),
			]),
	);
	// The foot plate and its bar sit to the left of the foot hand, below the left hand's tilted edge.
	const minimumBottom = sideTops.has(LEFT_SEAT_PLACE)
		? sideTops.get(LEFT_SEAT_PLACE) +
			scene.cardHeight +
			scene.tilt.down +
			config.air +
			frame.plate.height +
			barRoom
		: 0;
	const foot = calculateAxisSeat({
		config,
		scene,
		place: places.find((place) => place.at === FOOT_SEAT_PLACE),
		bar,
		minimumBottom,
	});
	const axes = topPlace ? [top, foot] : [foot];
	scene.centre = calculateMiddlePlacement({
		config,
		scene,
		top,
		foot,
		hasTopHand: Boolean(topPlace),
	});
	const seats = places.map((place, index) => {
		const seat =
			axes.find((axis) => axis.at === place.at) ??
			calculateSideSeat({
				config,
				scene,
				place,
				axes,
				bar,
				rowTop: sideTops.get(place.at),
			});
		const angle = calculateSurfaceAngle(scene.ring, seat.anchor);
		return { ...seat, index, angle, rotate: 0 };
	});
	if (!isLaneShared) return { ...scene, board: null, seats };
	const lane = calculateSharedLaneWidth({ config, frame, input, cardWidth });
	return {
		...scene,
		board: null,
		seats: seats.map((seat) =>
			buildSeatBesideLane(seat, lane, scene.plate.gapBeside),
		),
	};
};

const calculateSharedLaneWidth = ({ config, frame, input, cardWidth }) => {
	let byScreen = sharedLanes.get(config);
	if (!byScreen) {
		byScreen = new Map();
		sharedLanes.set(config, byScreen);
	}
	const key = [
		input.box.width,
		input.box.height,
		frame.viewClass,
		frame.screenClass,
		cardWidth,
	].join();
	if (!byScreen.has(key)) {
		const fullest = findFullestSeatCount(config.seats.seatPlaces);
		const widths = PLATE_BAR_VARIANTS.flatMap((hasPlateBar) =>
			buildTableFurniture({
				config,
				frame,
				input: { ...input, seatCount: fullest },
				cardWidth,
				options: { isLaneShared: false, hasPlateBar },
			}).seats.map((seat) => seat.lane[1] - seat.lane[0]),
		);
		byScreen.set(key, Math.min(...widths));
	}
	return byScreen.get(key);
};
