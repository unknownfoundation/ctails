// Flash seats must leave room for every board card.
import {
	calculateCardinalSurfaceAnchor,
	calculateSurfaceHalfHeight,
	calculateSurfaceHalfWidth,
} from "./surface.mjs";
import {
	RIGHT_SIDE,
	calculateBottomEdge,
	buildRectangle,
	buildSeatCountKey,
	calculateBoxDistance,
	calculateEllipseHalfChord,
	calculateRightEdge,
} from "./table-geometry.mjs";
import {
	findLayoutProblems,
	isPlateOnBark,
	findTableLayoutProblems,
	listSceneObjects,
} from "./table-judge.mjs";

// The band is the height left between the top and foot plates less their air: the board stands midway in it. With no band
// the board stands at the ring's centre.
export function buildBoard({
	config,
	frame,
	input,
	cardWidth,
	band = null,
	wideColumns = null,
}) {
	const { ring } = frame,
		rule = config.board;
	const isLargeBoard = input.boardPlaces > rule.rows * rule.columns;
	const boardRule = isLargeBoard ? rule.large : rule;
	const columns =
		isLargeBoard && wideColumns !== null ? wideColumns : boardRule.columns;
	const rows = Math.ceil(input.boardPlaces / columns),
		gap = boardRule.gap;
	const cardHeight = cardWidth * config.cardHeightShare;
	const width = columns * cardWidth + (columns - 1) * gap,
		height = rows * cardHeight + (rows - 1) * gap;
	const middle =
		band && band.top !== null && band.bottom !== null
			? (band.top + band.bottom) / 2
			: ring.y;
	const board = {
		...buildRectangle({
			x: ring.x - width / 2,
			y: middle - height / 2,
			width,
			height,
		}),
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
}

// The room a Flash board may take at the fullest seated table: below the top plate and above the foot plate, each with the
// board's own air, and clear of the side plates by the common air. A table with both end plates stands the board midway.
function calculateBoardBand(config, seated) {
	const air = config.board.endPlateAir;
	const findPlateAt = (at) =>
		seated.seats.find((seat) => seat.at === at)?.plate;
	const top = findPlateAt("top"),
		foot = findPlateAt("foot");
	const sides = seated.seats
		.filter((seat) => seat.at !== "top" && seat.at !== "foot")
		.map((seat) => seat.plate);
	return {
		top: top ? calculateBottomEdge(top) + air : null,
		bottom: foot ? foot.y - air : null,
		sides,
	};
}

export function findBoardBandProblems(config, board, band) {
	const slack =
		Number.EPSILON * Math.max(Math.abs(board.y), calculateBottomEdge(board));
	const crowdsTop = band.top !== null && board.y + slack < band.top;
	const crowdsFoot =
		band.bottom !== null && calculateBottomEdge(board) > band.bottom + slack;
	const crowdsSide = band.sides.some(
		(plate) => calculateBoxDistance(board, plate) + slack < config.air,
	);
	return crowdsTop || crowdsFoot || crowdsSide
		? ["flash-board-crowds-plates"]
		: [];
}

function isPlateClear({ scene, plate, obstacles, air }) {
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
}

export function calculateBoardSeats(config, scene, input) {
	const { ring } = scene,
		places = config.seats.seatPlaces[buildSeatCountKey(input.seatCount)];
	const obstacles = listSceneObjects(scene).map(([, box]) => box);
	const plates = new Map();
	// Side plates must stay on the bark. The two end plates can use the space across the rim.
	for (const at of places.filter(
		(side) => side === "left" || side === RIGHT_SIDE,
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
}

function calculateFlashSidePlate({ config, scene, at, obstacles }) {
	const { board, ring } = scene;
	const plateWidth = scene.plate.sideWidth,
		plateHeight = scene.plate.height;
	const onRing = (y) => {
		const reach = Math.max(
			Math.abs(y - ring.y),
			Math.abs(y + plateHeight - ring.y),
		);
		const half = calculateSurfaceHalfWidth(ring, reach);
		return buildRectangle({
			x: at === "left" ? ring.x - half : ring.x + half - plateWidth,
			y,
			width: plateWidth,
			height: plateHeight,
		});
	};
	const middle = onRing(ring.y - plateHeight / 2);
	// A wide board can occupy the whole middle chord. The next chords are at its upper and lower edges.
	const above = onRing(board.y - config.air - plateHeight),
		below = onRing(calculateBottomEdge(board) + config.air);
	return (
		(at === "left" ? [middle, above, below] : [middle, below, above]).find(
			(plate) => isPlateClear({ scene, plate, obstacles, air: config.air }),
		) ?? middle
	);
}

function calculateFlashAxisPlate({ config, scene, at, obstacles }) {
	const { air } = config,
		{ ring, board } = scene;
	const plateWidth = scene.plate.width,
		plateHeight = scene.plate.height,
		isTopSeat = at === "top";
	const rim = calculateSurfaceHalfHeight(ring, plateWidth / 2);
	const x = ring.x - plateWidth / 2;
	const y = isTopSeat
		? Math.max(0, Math.min(ring.y - rim, board.y - air - plateHeight))
		: Math.min(
				scene.box.height - plateHeight,
				Math.max(ring.y + rim - plateHeight, calculateBottomEdge(board) + air),
			);
	const home = buildRectangle({ x, y, width: plateWidth, height: plateHeight });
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
			const plate = buildRectangle({
				x: edge,
				y: level,
				width: plateWidth,
				height: plateHeight,
			});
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
}

export function calculateFittedFlashBoard({
	config,
	frame,
	input,
	first,
	seated,
	fullTable,
}) {
	const { board: boardRule } = config;
	const band = calculateBoardBand(config, fullTable);
	// the board is sized by what it meets; a collision elsewhere on the table is the judge's to report, not the board's to fix
	const findBoardProblems = (candidate) => [
		...findLayoutProblems(config, candidate).filter((issue) =>
			issue.includes("board"),
		),
		...findBoardBandProblems(config, candidate.board, band),
	];
	// a large board on a desktop tries each of its column counts and keeps the one that gives the largest card
	const isLargeBoard = input.boardPlaces > boardRule.rows * boardRule.columns;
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
		const isEnd = seat.at === "top" || seat.at === "foot";
		const endHeight = isEnd
			? fullTable.seats.find((other) => other.at === seat.at).plate.y
			: null;
		const plate = isEnd
			? buildRectangle({
					x: scene.ring.x - seat.plate.width / 2,
					y: endHeight,
					width: seat.plate.width,
					height: seat.plate.height,
				})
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
	return { ...scene, ...findTableLayoutProblems(config, scene) };
}

function calculateBoardWidth(
	{ config, frame, input, first, band, columns },
	findBoardProblems,
) {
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
}
