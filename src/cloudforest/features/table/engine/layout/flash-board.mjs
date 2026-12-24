// Flash seats must leave room for every board card.
import {
	FOOT_SEAT_PLACE,
	LEFT_SEAT_PLACE,
	RIGHT_SEAT_PLACE,
	TOP_SEAT_PLACE,
} from "../../../../consts/game-vocabulary.mjs";
import { buildSeatCountKey } from "../../../../engine/table-seats.mjs";
import {
	calculateCardinalSurfaceAnchor,
	calculateSurfaceHalfHeight,
	calculateSurfaceHalfWidth,
} from "./surface.mjs";
import {
	BOARD,
	calculateBottomEdge,
	calculateBoxDistance,
	calculateEllipseHalfChord,
	calculateRadians,
	calculateRightEdge,
} from "./table-geometry.mjs";
import {
	findTableLayoutProblems,
	isPlateOnBark,
	listSceneObjects,
} from "./table-layout-problems.mjs";

// Gaps already leave room for adjacent tilted faces. Reserve the maximum
// rotated footprint at the perimeter, centred around the unturned grid.
const calculateTiltOverhang = (config) => {
	const angle = calculateRadians(config.cardTilt.turn);
	const sine = Math.sin(angle),
		cosine = Math.cos(angle);
	return {
		across: cosine + config.cardHeightShare * sine - 1,
		down: config.cardHeightShare * (cosine - 1) + sine,
	};
};

const calculateBoardDimensions = ({
	config,
	cardWidth,
	cardHeight,
	columns,
	rows,
	gap,
}) => {
	const { across, down } = calculateTiltOverhang(config);
	return {
		width: Math.ceil(
			columns * cardWidth + (columns - 1) * gap + cardWidth * across,
		),
		height: Math.ceil(rows * cardHeight + (rows - 1) * gap + cardWidth * down),
	};
};

// The room a Flash board may take at the fullest seated table: below the top plate and above the foot plate, each with the
// board's own air, and clear of the side plates by the common air. A table with both end plates stands the board midway.
const calculateBoardBand = (config, seated) => {
	const air = config.board.endPlateAir;
	const findPlateAt = (at) =>
		seated.seats.find((seat) => seat.at === at)?.plate;
	const top = findPlateAt(TOP_SEAT_PLACE),
		foot = findPlateAt(FOOT_SEAT_PLACE);
	const sides = seated.seats
		.filter((seat) => seat.at !== TOP_SEAT_PLACE && seat.at !== FOOT_SEAT_PLACE)
		.map((seat) => seat.plate);
	return {
		top: top ? calculateBottomEdge(top) + air : null,
		bottom: foot ? foot.y - air : null,
		sides,
	};
};

const isPlateClear = ({ scene, plate, obstacles, air }) => {
	return (
		plate.x >= 0 &&
		plate.y >= 0 &&
		calculateRightEdge(plate) <= scene.box.width &&
		calculateBottomEdge(plate) <= scene.box.height &&
		obstacles.every(
			(other) =>
				calculateBoxDistance(plate, other) + Number.EPSILON * scene.box.width >=
				air,
		)
	);
};

const calculateFlashSidePlate = ({ config, scene, at, obstacles }) => {
	const { board, ring } = scene;
	const plateWidth = scene.plate.sideWidth,
		plateHeight = scene.plate.height;
	const calculateRingPlate = (y) => {
		const reach = Math.max(
			Math.abs(y - ring.y),
			Math.abs(y + plateHeight - ring.y),
		);
		const half = calculateSurfaceHalfWidth(ring, reach);
		return {
			x: at === LEFT_SEAT_PLACE ? ring.x - half : ring.x + half - plateWidth,
			y,
			width: plateWidth,
			height: plateHeight,
		};
	};
	const middle = calculateRingPlate(ring.y - plateHeight / 2);
	// A wide board can occupy the whole middle chord. The next chords are at its upper and lower edges.
	const above = calculateRingPlate(board.y - config.air - plateHeight),
		below = calculateRingPlate(calculateBottomEdge(board) + config.air);
	return (
		(at === LEFT_SEAT_PLACE
			? [middle, above, below]
			: [middle, below, above]
		).find((plate) =>
			isPlateClear({ scene, plate, obstacles, air: config.air }),
		) ?? middle
	);
};

const calculateFlashAxisPlate = ({ config, scene, at, obstacles }) => {
	const { air } = config,
		{ ring, board } = scene;
	const plateWidth = scene.plate.width,
		plateHeight = scene.plate.height,
		isTopSeat = at === TOP_SEAT_PLACE;
	const rim = calculateSurfaceHalfHeight(ring, plateWidth / 2);
	const x = ring.x - plateWidth / 2;
	const y = isTopSeat
		? Math.max(0, Math.min(ring.y - rim, board.y - air - plateHeight))
		: Math.min(
				scene.box.height - plateHeight,
				Math.max(ring.y + rim - plateHeight, calculateBottomEdge(board) + air),
			);
	const home = { x, y, width: plateWidth, height: plateHeight };
	if (isPlateClear({ scene, plate: home, obstacles, air })) return home;

	// If the board reaches the end of the table, slide the plate beside its nearest clear corner.
	const levels = [
		y,
		isTopSeat ? 0 : scene.box.height - plateHeight,
		...obstacles.map((box) =>
			isTopSeat ? calculateBottomEdge(box) + air : box.y - air - plateHeight,
		),
	];
	let nearest = home,
		travel = Infinity;
	for (const level of levels) {
		if (isTopSeat ? level + plateHeight > ring.y : level < ring.y) continue;
		const edges = [x];
		for (const obstacle of obstacles) {
			const verticalDisplacement = Math.max(
				0,
				obstacle.y - level - plateHeight,
				level - calculateBottomEdge(obstacle),
			);
			if (verticalDisplacement >= air) continue;
			const horizontalDisplacement = calculateEllipseHalfChord(
				air,
				verticalDisplacement,
				air,
			);
			edges.push(
				obstacle.x - plateWidth - horizontalDisplacement,
				calculateRightEdge(obstacle) + horizontalDisplacement,
			);
		}
		for (const edge of edges) {
			const plate = {
				x: edge,
				y: level,
				width: plateWidth,
				height: plateHeight,
			};
			const move = Math.hypot(edge - x, level - y);
			if (
				move + Number.EPSILON * scene.box.width < travel &&
				isPlateClear({ scene, plate, obstacles, air })
			) {
				nearest = plate;
				travel = move;
			}
		}
	}
	return nearest;
};

export const hasLargeBoard = (rule, boardPlaces) => {
	return boardPlaces > rule.rows * rule.columns;
};

// The band is the height left between the top and foot plates less their air: the board stands midway in it. With no band
// the board stands at the ring's centre.
export const buildBoard = ({
	config,
	frame,
	input,
	cardWidth: preferredCardWidth,
	band = null,
	wideColumns = null,
}) => {
	const { ring } = frame,
		rule = config.board;
	const isLargeBoard = hasLargeBoard(rule, input.boardPlaces);
	const boardRule = isLargeBoard ? rule.large : rule;
	const columns =
		isLargeBoard && wideColumns !== null ? wideColumns : boardRule.columns;
	const rows = Math.ceil(input.boardPlaces / columns),
		gap = boardRule.gap;
	const cardWidth = Number(preferredCardWidth.toFixed(1));
	const cardHeight = cardWidth * config.cardHeightShare;
	const { width, height } = calculateBoardDimensions({
		config,
		cardWidth,
		cardHeight,
		columns,
		rows,
		gap,
	});
	const middle =
		band && band.top !== null && band.bottom !== null
			? (band.top + band.bottom) / 2
			: ring.y;
	const board = {
		x: ring.x - width / 2,
		y: middle - height / 2,
		width,
		height,
		columns,
		gap,
	};
	return {
		...frame,
		cardWidth,
		cardHeight,
		waitingWidth: cardWidth * config.hand.waitingShare,
		board,
		centre: null,
		seats: [],
	};
};

const calculateBoardWidth = (
	{ config, frame, input, first, band, columns },
	findBoardProblems,
) => {
	let fitted = buildBoard({
		config,
		frame,
		input,
		cardWidth: first,
		band,
		wideColumns: columns,
	});
	if (findBoardProblems(fitted).length) {
		let low = 0,
			high = Math.ceil(first);
		fitted = null;
		while (high - low > 1) {
			const width = Math.floor((high + low) / 2);
			const candidate = buildBoard({
				config,
				frame,
				input,
				cardWidth: width,
				band,
				wideColumns: columns,
			});
			if (findBoardProblems(candidate).length) high = width;
			else {
				low = width;
				fitted = candidate;
			}
		}
	}
	return fitted;
};

// The stacked board takes the preferred card width up to the room for all columns.
export const calculateStackedFlashBoard = (config, { width, boardPlaces }) => {
	const {
		stackedColumns: columns,
		stackedGap: gap,
		stackedCardWidth,
	} = config.board;
	const rows = Math.ceil(boardPlaces / columns);
	const { across } = calculateTiltOverhang(config);
	const cardWidth = Math.floor(
		Math.min(
			stackedCardWidth,
			(Math.floor(width) - (columns - 1) * gap) / (columns + across),
		),
	);
	const cardHeight = cardWidth * config.cardHeightShare;
	const dimensions = calculateBoardDimensions({
		config,
		cardWidth,
		cardHeight,
		columns,
		rows,
		gap,
	});
	const board = {
		x: (width - dimensions.width) / 2,
		y: 0,
		columns,
		gap,
		...dimensions,
	};
	return { board, cardWidth, cardHeight };
};

export const calculateBoardSeats = (config, scene, input) => {
	const { ring } = scene,
		places = config.seats.seatPlaces[buildSeatCountKey(input.seatCount)];
	const obstacles = listSceneObjects(scene).map(([, box]) => box);
	const plates = new Map();
	// Side plates must stay on the bark. The two end plates can use the space across the rim.
	for (const at of places.filter(
		(side) => side === LEFT_SEAT_PLACE || side === RIGHT_SEAT_PLACE,
	)) {
		const plate = calculateFlashSidePlate({ config, scene, at, obstacles });
		plates.set(at, plate);
		obstacles.push(plate);
	}
	const seats = places.map((at, index) => {
		const hasSidePlate = plates.has(at);
		const plate =
			plates.get(at) ??
			calculateFlashAxisPlate({ config, scene, at, obstacles });
		if (!hasSidePlate) obstacles.push(plate);
		const anchor = calculateCardinalSurfaceAnchor(ring, at, hasSidePlate);
		return {
			index,
			at,
			bar: 0,
			angle: config.seats.places[at].angle,
			anchor,
			plate,
		};
	});
	return { ...scene, seats };
};

export const calculateFittedFlashBoard = ({
	config,
	frame,
	input,
	first,
	seated,
	fullTable,
}) => {
	const { board: boardRule } = config;
	const band = calculateBoardBand(config, fullTable);
	// the board is sized by what it meets; a collision elsewhere on the table is the judge's to report, not the board's to fix
	const findBoardProblems = (candidate) => [
		...findTableLayoutProblems(config, candidate, band).problems.filter(
			(issue) => issue.objects.includes(BOARD),
		),
	];
	// a large board on a desktop tries each of its column counts and keeps the one that gives the largest card
	const isLargeBoard = hasLargeBoard(boardRule, input.boardPlaces);
	const choices = isLargeBoard ? boardRule.large.wideColumnChoices : [null];
	let board = null;
	for (const columns of choices) {
		const fitted = calculateBoardWidth(
			{ config, frame, input, first, band, columns },
			findBoardProblems,
		);
		if (fitted && (!board || fitted.cardWidth > board.cardWidth))
			board = fitted;
	}
	board ??= buildBoard({
		config,
		frame,
		input,
		cardWidth: first,
		band,
		wideColumns: choices[0],
	});
	const scene = calculateBoardSeats(config, board, input);
	for (const [index, seat] of scene.seats.entries()) {
		const shared = seated.seats[index];
		// an end plate keeps to the board's axis at the height the fullest seated table gives it, the height the board's room
		// was measured from; a side plate takes the seated games' place at its own height
		const isEnd = seat.at === TOP_SEAT_PLACE || seat.at === FOOT_SEAT_PLACE;
		const endHeight = isEnd
			? fullTable.seats.find((other) => other.at === seat.at).plate.y
			: null;
		const plate = isEnd
			? {
					x: scene.ring.x - seat.plate.width / 2,
					y: endHeight,
					width: seat.plate.width,
					height: seat.plate.height,
				}
			: { ...shared.plate, height: seat.plate.height };
		const obstacles = listSceneObjects({
			...scene,
			seats: scene.seats.filter((other) => other !== seat),
		}).map(([, box]) => box);
		const candidate = isEnd
			? { ...seat, plate }
			: { ...seat, angle: shared.angle, anchor: shared.anchor, plate };
		if (
			isPlateClear({ scene, plate, obstacles, air: config.air }) &&
			isPlateOnBark(scene.bark, candidate)
		) {
			scene.seats[index] = candidate;
		}
	}
	const { problems, overlap } = findTableLayoutProblems(config, scene);
	return {
		...scene,
		problems: problems.map((problem) => problem.message),
		overlap,
	};
};
