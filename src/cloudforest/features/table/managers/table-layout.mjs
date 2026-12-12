// The table frame and furniture share one fit.
import {
	placeFlashBoard,
	measureFlashBand,
	findFlashBandProblems,
	canFlashPlateFit,
	placeFlashSeats,
} from "./flash-board-layout.mjs";
import {
	calculateLeastHandStep,
	layRow,
	isHandOnBark,
	placeHands,
} from "./hand-layout.mjs";
import {
	MIDDLE,
	RIGHT_SIDE,
	HALF_TURN,
	convertDegreesToRadians,
	buildSeatCountKey,
	buildRectangle,
	rightEdge,
	bottomEdge,
	measureBoxDistance,
	measureCrossSection,
	buildPlateBlock,
	listSceneObjects,
	normalizedBarkPoint,
	barkDistanceSquared,
} from "./table-geometry.mjs";
import { calculateHandSpotlight } from "./table-lights.mjs";
import { findScreenClass } from "./screen-class.mjs";

// Lay out the fixed furniture first. Dealing, taking a card and passing the turn only change the rows.

// A desktop's wider reach for the top and foot hands is taken only where it gives every hand more room at the same card
// size; the choice is made once a screen, on its fullest table, so every game and every count of seats on it agree.
const plainHandConfigs = new WeakMap();
const handReaches = new WeakMap();

export function calculateDeckArrowBox(config, deck) {
	const { size, travel } = config.centre.deckArrow;
	const height = size + travel;
	return buildRectangle(
		deck.x + (deck.width - size) / 2,
		deck.y - config.air - height,
		size,
		height,
	);
}

// Every hand lies in a lane of one width on a screen, the narrowest any seat has at the fullest table of either plate shape,
// so a hand of a given length closes, shrinks and scrolls alike at every seat, in every game and at every count of seats.
const sharedLanes = new WeakMap();

export function findLayoutProblems(config, scene) {
	return judge(config, scene).problems;
}

const standardWidths = new WeakMap();

const currentTables = new WeakMap();

export function layoutTable(layoutConfig, input) {
	const config = selectHandConfig(layoutConfig, input);
	const { game, box, seatCount, boardPlaces, screenClass } = input;
	const key = [
		game,
		box.width,
		box.height,
		seatCount,
		boardPlaces,
		screenClass,
	].join();
	let current = currentTables.get(config);
	if (current?.key !== key) {
		current = { key, table: chooseTable(config, input) };
		currentTables.set(config, current);
	}
	const scene = placeHands(config, current.table, input);
	const centre = spreadMiddle(config, scene, input.plateHeights ?? []);
	const moved = { ...scene, centre };
	if (
		centre !== scene.centre &&
		!findLayoutProblems(config, moved).some(
			(problem) => problem.startsWith(MIDDLE) || problem.startsWith("arrow"),
		)
	) {
		scene.centre = centre;
	}
	// The light follows the seat in turn even with an empty hand: it lies where that hand's first card would lie, so it never
	// stays behind on the seat that played last.
	const turn = scene.seats.find((s) => s.isTurn && s.lane);
	const turnRow =
		turn && (turn.count ? turn.row : layRow(config, scene, turn, 1, true));
	return {
		...scene,
		problems: [
			...new Set([...scene.problems, ...findLayoutProblems(config, scene)]),
		],
		turnLight: turnRow
			? calculateHandSpotlight(config.turnLight, turnRow)
			: null,
	};
}

function buildTableFrame(config, input) {
	const { box } = input;
	const share = Math.min(1, box.width / config.designWidth);
	const name =
		input.screenClass ?? findScreenClass(box.width, config.screenBounds);
	const compact =
		config.screenClasses.find((row) => row.name === name)?.table ?? {};
	const plate = Object.fromEntries(
		Object.entries({ ...config.plate, ...compact.plate }).map(
			([key, value]) => [
				key,
				config.realSizeKeys.includes(key) ? value : value * share,
			],
		),
	);
	const bark = {
		x: box.width * config.bark.centreX,
		y: box.height * config.bark.centreY,
		radiusX: box.width * config.bark.radiusX,
		radiusY: box.height * config.bark.radiusY,
	};
	const ring = {
		...bark,
		radiusX: bark.radiusX - config.ring.inset,
		radiusY: bark.radiusY - config.ring.inset,
	};
	const title = { ...config.head.title, ...compact.head?.title },
		tools = { ...config.head.tools, ...compact.head?.tools };
	const head = {
		title: buildRectangle(title.left, title.top, title.width, title.height),
		tools: buildRectangle(
			box.width - tools.width - tools.right,
			tools.top,
			tools.width,
			tools.height,
		),
	};
	const { size, ...homes } = config.creatures;
	const creatures = Object.fromEntries(
		Object.entries(homes).map(([name, home]) => {
			const at = { ...home, ...compact.creatures?.[name] };
			return [
				name,
				buildRectangle(
					at.left ?? box.width - at.right - size,
					at.top ?? box.height - at.bottom - size,
					size,
					size,
				),
			];
		}),
	);
	const owl = creatures.owl,
		line = config.creatures.owl.speech;
	const speech = buildRectangle(
		owl.x - line.gap - line.width,
		owl.y + line.top,
		line.width,
		line.height,
	);
	return {
		box,
		bark,
		ring,
		plate,
		head,
		creatures,
		speech,
		share,
		screenClass: name,
		viewClass: box.height / share < config.lowTableBelow ? "low" : "tall",
	};
}

function placeMiddle(config, scene, top, foot, hasTopHand) {
	const { cardWidth, waitingWidth, bark } = scene;
	const { labelHeight, gapShare, lanternShare, lanternAspect, deckArrow } =
		config.centre;
	const height = waitingWidth * config.cardHeightShare + labelHeight;
	const gap = Math.round(cardWidth * gapShare);
	const lanternWidth = cardWidth * lanternShare,
		lanternHeight = lanternWidth * lanternAspect;
	const width = 2 * (waitingWidth + gap) + lanternWidth,
		line = Math.max(
			height + config.air + deckArrow.size + deckArrow.travel,
			lanternHeight,
		);
	const bandMiddle = (top.outerLine + foot.outerLine) / 2;
	const lanternTop = calculateLanternTop(
		config,
		height,
		lanternWidth,
		lanternHeight,
	);
	const topHandBottom =
		top.outerLine +
		waitingWidth * config.turnCardShare * config.cardHeightShare +
		scene.tilt.down;
	const y = Math.max(
		bandMiddle - line / 2,
		top.outerLine + scene.cardHeight + config.centre.topClearance,
		hasTopHand
			? topHandBottom + config.airToMiddle + height - lanternTop - line
			: 0,
	);
	const box = buildRectangle(bark.x - width / 2, y, width, line);
	const deck = buildRectangle(
		box.x,
		bottomEdge(box) - height,
		waitingWidth,
		height,
	);
	return placeMiddleObjects(
		config,
		box,
		gap,
		deck,
		lanternWidth,
		lanternHeight,
	);
}

// The lantern's light lies opposite the deck, its centre on the deck's middle line, at the centre's right end; the lantern
// stands with its foot on that centre, so it rises above the line.
function calculateLanternTop(config, deckHeight, width, height) {
	return (deckHeight - height) / 2 - width * config.centre.lanternFootShare;
}

function placeMiddleObjects(config, box, gap, deck, width, height) {
	const lantern = buildRectangle(
		rightEdge(box) - width,
		deck.y + calculateLanternTop(config, deck.height, width, height),
		width,
		height,
	);
	const top = Math.min(box.y, lantern.y);
	return {
		box: buildRectangle(
			box.x,
			top,
			box.width,
			Math.max(bottomEdge(box), bottomEdge(lantern)) - top,
		),
		gap,
		deck,
		arrow: calculateDeckArrowBox(config, deck),
		pile: { ...deck, x: rightEdge(deck) + gap },
		lantern,
	};
}

// Size the hands against their reserved middle first. The drawn centre can use
// the space between those lanes without taking room from any hand.
function spreadMiddle(config, scene, plateHeights) {
	const { centre, seats, tilt, bark, cardWidth, waitingWidth } = scene;
	const top = seats.find((seat) => seat.at === "top");
	if (!centre || !top || scene.screenClass === config.screenBounds.tablet.name)
		return centre;
	const foot = seats.find((seat) => seat.at === "foot");
	const left = seats.find((seat) => seat.at === "left");
	const rightSeat = seats.find((seat) => seat.at === RIGHT_SIDE);
	const reach =
		Math.min(
			left ? bark.x - left.lane[1] : bark.x,
			rightSeat ? rightSeat.lane[0] - bark.x : scene.box.width - bark.x,
		) -
		tilt.across -
		config.airToMiddle;
	const { deck: oldDeck, lantern: oldLantern } = centre;
	const availableGap = reach - (oldDeck.width * 2 + oldLantern.width) / 2;
	const gap = Math.min(
		Math.round(cardWidth * config.centre.spreadGapShare),
		Math.max(centre.gap, availableGap),
	);
	const width = 2 * (oldDeck.width + gap) + oldLantern.width;
	const lanternHeight = oldLantern.height;
	const height = Math.max(oldDeck.height, lanternHeight);
	const plateMiddle = (seat) =>
		seat.plate.y + (plateHeights[seat.index] ?? seat.plate.height) / 2;
	const midpoint = (plateMiddle(top) + plateMiddle(foot)) / 2;
	const handHeight =
		waitingWidth * config.turnCardShare * config.cardHeightShare + tilt.down;
	const highestDeck = top.outerLine + handHeight + config.airToMiddle;
	const lowestBottom = foot.outerLine - handHeight - config.airToMiddle;
	const y = Math.min(
		lowestBottom - height,
		Math.max(highestDeck, midpoint - height / 2),
	);
	if (y < highestDeck) return centre;
	const box = buildRectangle(bark.x - width / 2, y, width, height);
	const deck = buildRectangle(
		box.x,
		box.y + (height - oldDeck.height) / 2,
		oldDeck.width,
		oldDeck.height,
	);
	const spread = placeMiddleObjects(
		config,
		box,
		gap,
		deck,
		oldLantern.width,
		lanternHeight,
	);
	return spread.box.y >= highestDeck ? spread : centre;
}

function calculateSeatOffset(scene, place) {
	const { ring, share } = scene;
	const angle = convertDegreesToRadians(place.angle),
		turn = convertDegreesToRadians(place.rotate ?? 0);
	const x = Math.sin(angle) + ((place.dx ?? 0) * share) / ring.radiusX;
	const y = -Math.cos(angle) + ((place.dy ?? 0) * share) / ring.radiusY;
	const radius = Math.hypot(x, y);
	return {
		x:
			ring.x +
			(ring.radiusX * (x * Math.cos(turn) - y * Math.sin(turn))) / radius,
		y:
			ring.y +
			(ring.radiusY * (x * Math.sin(turn) + y * Math.cos(turn))) / radius,
	};
}

function placeAxis(config, scene, place, bar, minimumBottom = 0) {
	const { ring, plate, head, share } = scene;
	const { at } = place,
		isTopSeat = at === "top";
	const x = place.rotate ? calculateSeatOffset(scene, place).x : ring.x;
	const rim = measureCrossSection(ring.radiusY, x - ring.x, ring.radiusX);
	const game = config.games[config.referenceGame];
	// a desktop gives the top and foot hands a wider reach, so more cards lie before a hand scrolls
	const widen =
		scene.screenClass === config.desktopHands.screenClass
			? config.desktopHands.reachShare
			: 1;
	const reach = (game.axisHandWidth * widen * share) / 2;
	const { across, down } = scene.tilt;
	const depth =
		measureCrossSection(ring.radiusY, reach + across, ring.radiusX) - down;
	// On a wide, flat stump the chord near the rim narrows: the top hand comes inward until a dealt hand in turn fits on the bark
	const turnWidth = scene.waitingWidth * config.turnCardShare;
	const dealtHalf =
		(turnWidth +
			(config.ring.dealtHand - 1) * calculateLeastHandStep(config, turnWidth)) /
		2;
	const fitsBark =
		scene.bark.y -
		measureCrossSection(
			scene.bark.radiusY,
			dealtHalf + Math.abs(x - scene.bark.x) + across,
			scene.bark.radiusX,
		) +
		down;
	const outerLine = isTopSeat
		? Math.max(ring.y - depth - config.ring.topRise, fitsBark)
		: Math.max(ring.y + depth, minimumBottom);
	// Keep the full plate where twelve ranks fit beside it. At a pinched title
	// the approved scaled plate width is the lower bound.
	const obstacle = isTopSeat ? head.title : scene.creatures.hedgehog;
	// the top plate leaves room for the longest hand in turn at the least step that keeps every corner tab whole
	const rankLane =
		scene.waitingWidth +
		(config.ring.longestInTurn - 1) *
			calculateLeastHandStep(config, scene.waitingWidth);
	const beside = x - rightEdge(obstacle) - config.air - plate.gapBeside;
	const width = isTopSeat
		? Math.min(
				plate.width,
				Math.max(plate.widthLeast, plate.width * share, beside - rankLane / 2),
			)
		: plate.width;
	const bark = scene.bark;
	const outerReach = measureCrossSection(
		bark.radiusX,
		Math.abs(outerLine - bark.y) + down,
		bark.radiusY,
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
		plate: buildRectangle(
			lane[0] - plate.gapBeside - width,
			y,
			width,
			plate.height,
		),
	};
}

function calculateSideRowTop(config, scene, place, top, barRoom) {
	const { ring, plate, cardHeight } = scene;
	const obstacles = [
		scene.head.title,
		scene.speech,
		scene.creatures.owl,
		{ ...top.plate, height: top.plate.height + barRoom },
	];
	const referenceTop = place.rotate
		? calculateSeatOffset(scene, place).y - cardHeight / 2
		: ring.y - cardHeight / 2;
	const restTop = Math.max(
		referenceTop,
		...obstacles.map(
			(box) =>
				bottomEdge(box) +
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
	return restTop + (target - restTop) * config.ring.sideApproach;
}

function placeSide(config, scene, place, axes, bar, rowTop) {
	const { ring, plate, cardHeight } = scene,
		{ at } = place,
		isLeftSeat = at === "left";
	const plateTop = rowTop - plate.height - config.air - scene.tilt.down - bar;
	const reach = Math.max(
		Math.abs(plateTop - ring.y),
		Math.abs(rowTop + cardHeight - ring.y),
	);
	const half = measureCrossSection(ring.radiusX, reach, ring.radiusY);
	const edge = ring.x + (isLeftSeat ? -half : half);
	const middleGap = config.airToMiddle + scene.tilt.across;
	let inner = isLeftSeat
		? scene.centre.box.x - middleGap
		: rightEdge(scene.centre.box) + middleGap;
	for (const axis of axes) {
		const y = axis.at === "top" ? axis.outerLine : axis.outerLine - cardHeight;
		const dy = Math.max(
			y - rowTop - cardHeight - 2 * scene.tilt.down,
			rowTop - y - cardHeight - 2 * scene.tilt.down,
			0,
		);
		if (dy >= config.air) continue;
		const dx = Math.sqrt(config.air ** 2 - dy ** 2);
		inner = isLeftSeat
			? Math.min(inner, axis.lane[0] - dx - 2 * scene.tilt.across)
			: Math.max(inner, axis.lane[1] + dx + 2 * scene.tilt.across);
	}
	const y = place.rotate ? rowTop + cardHeight / 2 : ring.y;
	const anchorX =
		ring.x +
		(isLeftSeat ? -1 : 1) *
			measureCrossSection(ring.radiusX, y - ring.y, ring.radiusY);
	return {
		at,
		side: at,
		anchor: { x: anchorX, y },
		outerLine: rowTop,
		bar,
		lane: isLeftSeat ? [edge, inner] : [inner, edge],
		plate: buildRectangle(
			isLeftSeat ? edge : edge - plate.sideWidth,
			plateTop,
			plate.sideWidth,
			plate.height,
		),
	};
}

function placeTableFurniture(
	config,
	frame,
	input,
	cardWidth,
	{ isLaneShared = true } = {},
) {
	const reference = config.games[config.referenceGame],
		rule = config.games[input.game];
	const scene = {
		...frame,
		cardWidth,
		waitingWidth: cardWidth * reference.waitingShare,
		cardHeight: cardWidth * config.cardHeightShare,
	};
	const sin = Math.sin(convertDegreesToRadians(config.cardTilt.turn));
	scene.tilt = {
		across: (scene.cardHeight * sin) / 2 + config.cardTilt.shiftAcross,
		down: (cardWidth * sin) / 2 + config.cardTilt.shift,
	};
	const { offset, icon, markGap, mark } = config.plateBar;
	const barRoom = offset + icon + markGap + mark;
	const bar = rule.plateBar ? barRoom : 0;
	const key = buildSeatCountKey(input.seatCount);
	const places = config.seatPlaces[key].map((at) => ({
		at,
		angle: config.places[at].angle,
		...config.seatShifts[key]?.[at],
	}));
	const topPlace = places.find((place) => place.at === "top");
	const top = placeAxis(config, scene, topPlace ?? { at: "top" }, bar);
	const sideTops = new Map(
		places
			.filter((place) => place.at === "left" || place.at === RIGHT_SIDE)
			.map((place) => [
				place.at,
				calculateSideRowTop(config, scene, place, top, barRoom),
			]),
	);
	// The foot plate and its bar sit to the left of the foot hand, below the left hand's tilted edge.
	const minimumBottom = sideTops.has("left")
		? sideTops.get("left") +
			scene.cardHeight +
			scene.tilt.down +
			config.air +
			frame.plate.height +
			barRoom
		: 0;
	const foot = placeAxis(
		config,
		scene,
		places.find((place) => place.at === "foot"),
		bar,
		minimumBottom,
	);
	const axes = topPlace ? [top, foot] : [foot];
	scene.centre = placeMiddle(config, scene, top, foot, Boolean(topPlace));
	const seats = places.map((place, index) => {
		const seat =
			axes.find((axis) => axis.at === place.at) ??
			placeSide(config, scene, place, axes, bar, sideTops.get(place.at));
		const angle =
			((Math.atan2(
				(seat.anchor.x - scene.ring.x) / scene.ring.radiusX,
				(scene.ring.y - seat.anchor.y) / scene.ring.radiusY,
			) *
				HALF_TURN) /
				Math.PI +
				2 * HALF_TURN) %
			(2 * HALF_TURN);
		return { ...seat, index, angle, rotate: 0 };
	});
	if (!isLaneShared) return { ...scene, board: null, seats };
	const lane = calculateSharedLaneWidth(config, frame, input, cardWidth);
	return {
		...scene,
		board: null,
		seats: seats.map((seat) =>
			placeSeatBesideLane(seat, lane, scene.plate.gapBeside),
		),
	};
}

function calculateSharedLaneWidth(config, frame, input, cardWidth) {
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
		const fullest = Math.max(
			...Object.values(config.seatPlaces).map((places) => places.length),
		);
		const shapes = [
			config.referenceGame,
			Object.keys(config.games).find((game) => config.games[game].plateBar),
		];
		const widths = shapes.flatMap((game) =>
			placeTableFurniture(
				config,
				frame,
				{ ...input, game, seatCount: fullest },
				cardWidth,
				{ isLaneShared: false },
			).seats.map((seat) => seat.lane[1] - seat.lane[0]),
		);
		byScreen.set(key, Math.min(...widths));
	}
	return byScreen.get(key);
}

// A side hand keeps its outer edge, an axis hand its centre; a side plate stays where it stands, and a top or foot plate
// follows its narrowed hand, so every plate stands the same gap from its own hand.
function buildSharedLane(seat, width) {
	const [start, end] = seat.lane;
	if (end - start <= width) return seat.lane;
	if (seat.side === "left") return [start, start + width];
	if (seat.side === RIGHT_SIDE) return [end - width, end];
	return [seat.anchor.x - width / 2, seat.anchor.x + width / 2];
}

function placeSeatBesideLane(seat, width, gapBeside) {
	const lane = buildSharedLane(seat, width);
	if (seat.side) return { ...seat, lane };
	return {
		...seat,
		lane,
		plate: { ...seat.plate, x: lane[0] - gapBeside - seat.plate.width },
	};
}

function isPlateOnBark(bark, seat) {
	if (seat.at !== "left" && seat.at !== RIGHT_SIDE) return true;
	const plate = buildPlateBlock(seat);
	return [plate.x, rightEdge(plate)].every((x) =>
		[plate.y, bottomEdge(plate)].every(
			(y) => barkDistanceSquared(bark, x, y) <= 1,
		),
	);
}

function judge(config, scene) {
	const objects = listSceneObjects(scene),
		problems = [];
	// a Flash board keeps its own, wider air to the top and foot plates
	const endPlates = new Set(
		scene.board
			? scene.seats
					.filter((seat) => seat.at === "top" || seat.at === "foot")
					.map((seat) => "plate " + seat.index)
			: [],
	);
	let overlap = 0;
	if (scene.board) {
		const { board, bark } = scene;
		if (
			[board.x, rightEdge(board)].some((x) =>
				[board.y, bottomEdge(board)].some(
					(y) => Math.hypot(...normalizedBarkPoint(bark, x, y)) > 1,
				),
			)
		) {
			problems.push("board leaves the bark");
		}
	}
	for (const seat of scene.seats) {
		if (seat.lane && seat.lane[1] - seat.lane[0] < scene.waitingWidth)
			problems.push("narrow lane " + seat.at);
		if (
			seat.count > 1 &&
			!seat.row.isScrolling &&
			seat.row.step + Number.EPSILON * scene.box.width <
				calculateLeastHandStep(config, seat.row.cardWidth)
		)
			problems.push("covered rank " + seat.at);
		if (!isHandOnBark(scene.bark, seat))
			problems.push("hand " + seat.index + " leaves the bark");
		if (!isPlateOnBark(scene.bark, seat))
			problems.push("plate " + seat.index + " leaves the bark");
	}
	for (let i = 0; i < objects.length; i++) {
		const [name, a] = objects[i];
		if (
			a.x < 0 ||
			a.y < 0 ||
			rightEdge(a) > scene.box.width ||
			bottomEdge(a) > scene.box.height
		)
			problems.push(name + " leaves the table");
		for (let j = i + 1; j < objects.length; j++) {
			const [other, b] = objects[j];
			if (
				(name === "owl" && other === "speech") ||
				(name === MIDDLE && other === "arrow")
			)
				continue;
			const required =
				name === MIDDLE && other.startsWith("hand ")
					? config.airToMiddle
					: name === "board" && endPlates.has(other)
						? config.games.flash.endPlateAir
						: config.air;
			const gap = measureBoxDistance(a, b);
			if (gap + Number.EPSILON * scene.box.width >= required) continue;
			problems.push(name + " too close to " + other);
			overlap +=
				(required - gap) ** 2 +
				Math.max(0, Math.min(rightEdge(a), rightEdge(b)) - Math.max(a.x, b.x)) *
					Math.max(
						0,
						Math.min(bottomEdge(a), bottomEdge(b)) - Math.max(a.y, b.y),
					);
		}
	}
	return { problems, overlap };
}

// The hand in turn lies a share larger in every game: a card size passes only where a dealt hand in turn, at any seat,
// lies at that larger size, neither shrunk nor scrolled.
function findTurnSizeProblems(config, scene, turn) {
	const laid = placeHands(config, scene, {
		turn,
		counts: scene.seats.map(() => config.ring.dealtHand),
	});
	const seat = laid.seats.find((row) => row.index === turn);
	if (!seat?.lane) return [];
	return Math.abs(
		seat.row.cardWidth - scene.waitingWidth * config.turnCardShare,
	) >
		scene.waitingWidth * Number.EPSILON * scene.box.width ||
		seat.row.isScrolling
		? ["small hand in turn " + seat.at]
		: [];
}

function fitFlashBoard(config, frame, input, first, seated, fullTable) {
	const rule = config.games[input.game];
	const band = measureFlashBand(config, fullTable);
	// the board is sized by what it meets; a collision elsewhere on the table is the judge's to report, not the board's to fix
	const boardProblems = (candidate) => [
		...findLayoutProblems(config, candidate).filter((issue) =>
			issue.includes("board"),
		),
		...findFlashBandProblems(config, candidate.board, band),
	];
	// a large board on a desktop tries each of its column counts and keeps the one that gives the largest card
	const isLargeBoard = input.boardPlaces > rule.board.rows * rule.board.columns;
	const choices = isLargeBoard ? rule.board.large.wideColumnChoices : [null];
	let board = null;
	for (const columns of choices) {
		let fitted = placeFlashBoard(config, frame, input, first, band, columns);
		if (boardProblems(fitted).length) {
			let low = 0,
				high = Math.ceil(first);
			fitted = null;
			while (high - low > 1) {
				const width = Math.floor((high + low) / 2);
				const candidate = placeFlashBoard(
					config,
					frame,
					input,
					width,
					band,
					columns,
				);
				if (boardProblems(candidate).length) high = width;
				else {
					low = width;
					fitted = candidate;
				}
			}
		}
		if (fitted && (!board || fitted.cardWidth > board.cardWidth))
			board = fitted;
	}
	board ??= placeFlashBoard(config, frame, input, first, band, choices[0]);
	const scene = placeFlashSeats(config, board, input);
	for (const [index, seat] of scene.seats.entries()) {
		const shared = seated.seats[index];
		// an end plate keeps to the board's axis at the height the fullest seated table gives it, the height the board's room
		// was measured from; a side plate takes the seated games' place at its own height
		const isEnd = seat.at === "top" || seat.at === "foot";
		const endHeight = isEnd
			? fullTable.seats.find((other) => other.at === seat.at).plate.y
			: null;
		const plate = isEnd
			? buildRectangle(
					scene.ring.x - seat.plate.width / 2,
					endHeight,
					seat.plate.width,
					seat.plate.height,
				)
			: { ...shared.plate, height: seat.plate.height };
		const obstacles = listSceneObjects({
			...scene,
			seats: scene.seats.filter((other) => other !== seat),
		}).map(([, box]) => box);
		const candidate = isEnd
			? { ...seat, plate }
			: { ...seat, angle: shared.angle, anchor: shared.anchor, plate };
		if (
			canFlashPlateFit(scene, plate, obstacles, config.air) &&
			isPlateOnBark(scene.bark, candidate)
		) {
			scene.seats[index] = candidate;
		}
	}
	return { ...scene, ...judge(config, scene) };
}

function chooseTable(config, input) {
	const frame = buildTableFrame(config, input),
		rule = config.games[input.game];
	const first =
		(rule.board
			? input.boardPlaces > rule.board.rows * rule.board.columns
				? rule.board.large.cardWidth
				: rule.cardWidth[frame.viewClass]
			: config.games[config.referenceGame].cardWidth[frame.viewClass]) *
		frame.share;
	// Tablet seats flow in the page. A desktop collision cannot shrink their faces.
	if (frame.screenClass === config.screenBounds.tablet.name) {
		const table = rule.board
			? placeFlashSeats(
					config,
					placeFlashBoard(config, frame, input, first),
					input,
				)
			: placeTableFurniture(config, frame, input, first);
		return { ...table, problems: [] };
	}
	// The centred board fits the bark and fixed scenery before any seat takes its place.
	if (rule.board) {
		// The top and foot plates stand where the seated games put them; the board takes the height between them at the fullest
		// table, so it keeps one size and one place however many seats play.
		const seated = chooseTable(config, {
			...input,
			game: config.referenceGame,
			counts: [],
			hands: undefined,
		});
		const fullest = Math.max(
			...Object.values(config.seatPlaces).map((places) => places.length),
		);
		const fullTable = chooseTable(config, {
			...input,
			seatCount: fullest,
			game: config.referenceGame,
			counts: [],
			hands: undefined,
		});
		return fitFlashBoard(config, frame, input, first, seated, fullTable);
	}
	// One card size a screen: every count of seats lays its cards at the size the most demanding count allows, so a table of
	// two and a table of four show the same cards.
	const standard = findStandardCardWidth(config, frame, input, first);
	return fitSeatedTable(config, frame, input, standard);
}

function findStandardCardWidth(config, frame, input, first) {
	let byScreen = standardWidths.get(config);
	if (!byScreen) {
		byScreen = new Map();
		standardWidths.set(config, byScreen);
	}
	const key = [
		input.box.width,
		input.box.height,
		frame.viewClass,
		frame.screenClass,
	].join();
	if (!byScreen.has(key)) {
		const counts = Object.values(config.seatPlaces).map(
			(places) => places.length,
		);
		// the card size is the plain reach's: a desktop's wider reach for the hands gives them room, never larger cards
		const sizing = buildPlainHandConfig(config);
		byScreen.set(
			key,
			Math.min(
				...counts.map(
					(seatCount) =>
						fitSeatedTable(
							sizing,
							frame,
							{ ...input, seatCount, counts: [], hands: undefined },
							first,
						).cardWidth,
				),
			),
		);
	}
	return byScreen.get(key);
}

// The largest card width, no larger than the first, at which the table passes every rule with its longest hands.
function fitSeatedTable(config, frame, input, first) {
	const rule = config.games[input.game];
	// All hand games use the same card width. The plate with a bar and the plate without one
	// each constrain the choice, even on a table where only one of them is drawn.
	const variants = [
		config.referenceGame,
		Object.keys(config.games).find((game) => config.games[game].plateBar),
	];
	const smaller = config.cardSteps.map((width) =>
		Math.max(config.leastCardWidth, width * frame.share),
	);
	const widths = [first, ...new Set(smaller.filter((width) => width < first))];
	let best;
	for (const width of widths) {
		const candidates = variants.map((game) => {
			const scene = placeTableFurniture(
				config,
				frame,
				{ ...input, game },
				width,
			);
			const problems = new Set();
			let overlap = 0;
			for (let turn = -1; turn < input.seatCount; turn++) {
				const counts = scene.seats.map((s) =>
					s.index === turn
						? config.ring.longestInTurn
						: config.ring.longestWaiting,
				);
				const judged = judge(
					config,
					placeHands(config, scene, { turn, counts }, true),
				);
				for (const issue of [
					...judged.problems,
					...(turn >= 0 ? findTurnSizeProblems(config, scene, turn) : []),
				])
					problems.add(issue);
				overlap = Math.max(overlap, judged.overlap);
			}
			return { ...scene, problems: [...problems], overlap };
		});
		const candidate = candidates[rule.plateBar ? 1 : 0];
		const failures = candidates.reduce(
			(sum, table) => sum + table.problems.length,
			0,
		);
		const overlap = candidates.reduce((sum, table) => sum + table.overlap, 0);
		if (!failures) return candidate;
		if (
			!best ||
			failures < best.failures ||
			(failures === best.failures && overlap < best.overlap)
		)
			best = { candidate, failures, overlap };
	}
	return best.candidate;
}

function buildPlainHandConfig(config) {
	if (!plainHandConfigs.has(config)) {
		plainHandConfigs.set(
			config,
			Object.freeze({
				...config,
				desktopHands: Object.freeze({ ...config.desktopHands, reachShare: 1 }),
			}),
		);
	}
	return plainHandConfigs.get(config);
}

function findNarrowestLane(table) {
	return Math.min(
		...table.seats
			.filter((seat) => seat.lane)
			.map((seat) => seat.lane[1] - seat.lane[0]),
	);
}

function selectHandConfig(config, input) {
	if (config.desktopHands.reachShare === 1) return config;
	let byScreen = handReaches.get(config);
	if (!byScreen) {
		byScreen = new Map();
		handReaches.set(config, byScreen);
	}
	const key = [input.box.width, input.box.height, input.screenClass].join();
	if (!byScreen.has(key)) {
		const fullest = Math.max(
			...Object.values(config.seatPlaces).map((places) => places.length),
		);
		const full = {
			...input,
			game: config.referenceGame,
			seatCount: fullest,
			counts: [],
			hands: undefined,
			boardPlaces: undefined,
		};
		const plain = buildPlainHandConfig(config);
		const wide = chooseTable(config, full),
			narrow = chooseTable(plain, full);
		// the cards keep their size: only the room for them grows
		const isWider =
			wide.cardWidth === narrow.cardWidth &&
			wide.problems.length <= narrow.problems.length &&
			findNarrowestLane(wide) > findNarrowestLane(narrow);
		byScreen.set(key, isWider ? config : plain);
	}
	return byScreen.get(key);
}
