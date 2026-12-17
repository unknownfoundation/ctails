// Flash seats must leave room for every board card.
import {
	RIGHT_SIDE,
	buildSeatCountKey,
	buildRectangle,
	rightEdge,
	bottomEdge,
	measureBoxDistance,
	measureCrossSection,
	listSceneObjects,
} from "./table-geometry.mjs";

// The band is the height left between the top and foot plates less their air: the board stands midway in it. With no band
// the board stands at the ring's centre.
export function placeFlashBoard(
	config,
	frame,
	input,
	cardWidth,
	band = null,
	wideColumns = null,
) {
	const { ring } = frame,
		rule = config.games.flash.board;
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
		...buildRectangle(ring.x - width / 2, middle - height / 2, width, height),
		columns,
		gap,
	};
	return {
		...frame,
		cardWidth,
		cardHeight,
		waitingWidth: cardWidth * config.games[config.referenceGame].waitingShare,
		board,
		centre: null,
		seats: [],
	};
}

// The room a Flash board may take at the fullest seated table: below the top plate and above the foot plate, each with the
// board's own air, and clear of the side plates by the common air. A table with both end plates stands the board midway.
export function measureFlashBand(config, seated) {
	const air = config.games.flash.endPlateAir;
	const plateOf = (at) => seated.seats.find((seat) => seat.at === at)?.plate;
	const top = plateOf("top"),
		foot = plateOf("foot");
	const sides = seated.seats
		.filter((seat) => seat.at !== "top" && seat.at !== "foot")
		.map((seat) => seat.plate);
	return {
		top: top ? bottomEdge(top) + air : null,
		bottom: foot ? foot.y - air : null,
		sides,
	};
}

export function findFlashBandProblems(config, board, band) {
	const slack = Number.EPSILON * Math.max(Math.abs(board.y), bottomEdge(board));
	const crowdsTop = band.top !== null && board.y + slack < band.top;
	const crowdsFoot =
		band.bottom !== null && bottomEdge(board) > band.bottom + slack;
	const crowdsSide = band.sides.some(
		(plate) => measureBoxDistance(board, plate) + slack < config.air,
	);
	return crowdsTop || crowdsFoot || crowdsSide
		? ["flash-board-crowds-plates"]
		: [];
}

export function canFlashPlateFit(scene, plate, obstacles, air) {
	return (
		plate.x >= 0 &&
		plate.y >= 0 &&
		rightEdge(plate) <= scene.box.width &&
		bottomEdge(plate) <= scene.box.height &&
		obstacles.every(
			(other) =>
				measureBoxDistance(plate, other) + Number.EPSILON * scene.box.width >=
				air,
		)
	);
}

export function placeFlashSeats(config, scene, input) {
	const { ring } = scene,
		places = config.seatPlaces[buildSeatCountKey(input.seatCount)];
	const obstacles = listSceneObjects(scene).map(([, box]) => box);
	const plates = new Map();
	// Side plates must stay on the bark. The two end plates can use the space across the rim.
	for (const at of places.filter((at) => at === "left" || at === RIGHT_SIDE)) {
		const plate = placeFlashSidePlate(config, scene, at, obstacles);
		plates.set(at, plate);
		obstacles.push(plate);
	}
	const seats = places.map((at, index) => {
		const hasSidePlate = plates.has(at);
		const plate =
			plates.get(at) ?? placeFlashAxisPlate(config, scene, at, obstacles);
		if (!hasSidePlate) obstacles.push(plate);
		const anchor = hasSidePlate
			? { x: ring.x + (at === "left" ? -1 : 1) * ring.radiusX, y: ring.y }
			: { x: ring.x, y: ring.y + (at === "top" ? -1 : 1) * ring.radiusY };
		return { index, at, bar: 0, angle: config.places[at].angle, anchor, plate };
	});
	return { ...scene, seats };
}

function placeFlashSidePlate(config, scene, at, obstacles) {
	const { board, ring } = scene;
	const plateWidth = scene.plate.sideWidth,
		plateHeight = scene.plate.height;
	const onRing = (y) => {
		const reach = Math.max(
			Math.abs(y - ring.y),
			Math.abs(y + plateHeight - ring.y),
		);
		const half = measureCrossSection(ring.radiusX, reach, ring.radiusY);
		return buildRectangle(
			at === "left" ? ring.x - half : ring.x + half - plateWidth,
			y,
			plateWidth,
			plateHeight,
		);
	};
	const middle = onRing(ring.y - plateHeight / 2);
	// A wide board can occupy the whole middle chord. The next chords are at its upper and lower edges.
	const above = onRing(board.y - config.air - plateHeight),
		below = onRing(bottomEdge(board) + config.air);
	return (
		(at === "left" ? [middle, above, below] : [middle, below, above]).find(
			(plate) => canFlashPlateFit(scene, plate, obstacles, config.air),
		) ?? middle
	);
}

function placeFlashAxisPlate(config, scene, at, obstacles) {
	const { air } = config,
		{ ring, board } = scene;
	const plateWidth = scene.plate.width,
		plateHeight = scene.plate.height,
		isTopSeat = at === "top";
	const rim = measureCrossSection(ring.radiusY, plateWidth / 2, ring.radiusX);
	const x = ring.x - plateWidth / 2;
	const y = isTopSeat
		? Math.max(0, Math.min(ring.y - rim, board.y - air - plateHeight))
		: Math.min(
				scene.box.height - plateHeight,
				Math.max(ring.y + rim - plateHeight, bottomEdge(board) + air),
			);
	const home = buildRectangle(x, y, plateWidth, plateHeight);
	if (canFlashPlateFit(scene, home, obstacles, air)) return home;

	// If the board reaches the end of the table, slide the plate beside its nearest clear corner.
	const levels = [
		y,
		isTopSeat ? 0 : scene.box.height - plateHeight,
		...obstacles.map((box) =>
			isTopSeat ? bottomEdge(box) + air : box.y - air - plateHeight,
		),
	];
	let nearest = home,
		travel = Infinity;
	for (const level of levels) {
		if (isTopSeat ? level + plateHeight > ring.y : level < ring.y) continue;
		const edges = [x];
		for (const obstacle of obstacles) {
			const dy = Math.max(
				0,
				obstacle.y - level - plateHeight,
				level - bottomEdge(obstacle),
			);
			if (dy >= air) continue;
			const dx = measureCrossSection(air, dy, air);
			edges.push(obstacle.x - plateWidth - dx, rightEdge(obstacle) + dx);
		}
		for (const edge of edges) {
			const plate = buildRectangle(edge, level, plateWidth, plateHeight);
			const move = Math.hypot(edge - x, level - y);
			if (
				move + Number.EPSILON * scene.box.width < travel &&
				canFlashPlateFit(scene, plate, obstacles, air)
			) {
				nearest = plate;
				travel = move;
			}
		}
	}
	return nearest;
}
