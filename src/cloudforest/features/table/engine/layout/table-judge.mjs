// Judge fitted table bounds, readable hands and clearance between scene objects.
import {
	calculateLeastHandStep,
	isHandOnBark,
	calculateHandRows,
} from "./hand-rows.mjs";
import {
	calculateSurfaceDistanceSquared,
	calculateSurfacePoint,
} from "./surface.mjs";
import {
	MIDDLE,
	RIGHT_SIDE,
	calculateBottomEdge,
	calculateBoxDistance,
	calculateRightEdge,
} from "./table-geometry.mjs";

export function findLayoutProblems(config, scene) {
	return findTableLayoutProblems(config, scene).problems;
}

function buildPlateBlock(seat) {
	return { ...seat.plate, height: seat.plate.height + seat.bar };
}

export function listSceneObjects(scene) {
	const objects = Object.entries({
		...scene.head,
		...scene.creatures,
		speech: scene.speech,
	});
	if (scene.centre)
		objects.push([MIDDLE, scene.centre.box], ["arrow", scene.centre.arrow]);
	if (scene.board) objects.push(["board", scene.board]);
	for (const seat of scene.seats) {
		objects.push([`plate ${seat.index}`, buildPlateBlock(seat)]);
		if (seat.count)
			objects.push([`hand ${seat.index}`, seat.row.painted ?? seat.row]);
	}
	return objects;
}

export function isPlateOnBark(bark, seat) {
	if (seat.at !== "left" && seat.at !== RIGHT_SIDE) return true;
	const plate = buildPlateBlock(seat);
	return [plate.x, calculateRightEdge(plate)].every((x) =>
		[plate.y, calculateBottomEdge(plate)].every(
			(y) => calculateSurfaceDistanceSquared(bark, { x, y }) <= 1,
		),
	);
}

export function findTableLayoutProblems(config, scene) {
	const objects = listSceneObjects(scene),
		problems = [];
	// a Flash board keeps its own, wider air to the top and foot plates
	const endPlates = new Set(
		scene.board
			? scene.seats
					.filter((seat) => seat.at === "top" || seat.at === "foot")
					.map((seat) => `plate ${seat.index}`)
			: [],
	);
	let overlap = 0;
	if (scene.board) {
		const { board, bark } = scene;
		if (
			[board.x, calculateRightEdge(board)].some((x) =>
				[board.y, calculateBottomEdge(board)].some(
					(y) => Math.hypot(...calculateSurfacePoint(bark, { x, y })) > 1,
				),
			)
		) {
			problems.push("board leaves the bark");
		}
	}
	problems.push(...findSeatLayoutProblems(config, scene));
	for (let i = 0; i < objects.length; i++) {
		const [name, firstBox] = objects[i];
		if (
			firstBox.x < 0 ||
			firstBox.y < 0 ||
			calculateRightEdge(firstBox) > scene.box.width ||
			calculateBottomEdge(firstBox) > scene.box.height
		)
			problems.push(`${name} leaves the table`);
		const nearby = findCrowdedObjects(config, scene, { objects, endPlates, i });
		problems.push(...nearby.problems);
		// Preserve the left-to-right accumulation of individual overlaps.
		for (const area of nearby.overlaps) overlap += area;
	}
	return { problems, overlap };
}

// The hand in turn lies a share larger in every game: a card size passes only where a dealt hand in turn, at any seat,
// lies at that larger size, neither shrunk nor scrolled.
export function findTurnSizeProblems(config, scene, turn) {
	const laid = calculateHandRows({
		config,
		table: scene,
		handState: {
			turn,
			counts: scene.seats.map(() => config.seats.ring.dealtHand),
		},
	});
	const seat = laid.seats.find((row) => row.index === turn);
	if (!seat?.lane) return [];
	return Math.abs(
		seat.row.cardWidth - scene.waitingWidth * config.turnCardShare,
	) >
		scene.waitingWidth * Number.EPSILON * scene.box.width ||
		seat.row.isScrolling
		? [`small hand in turn ${seat.at}`]
		: [];
}

function findSeatLayoutProblems(config, scene) {
	const problems = [];
	for (const seat of scene.seats) {
		if (seat.lane && seat.lane[1] - seat.lane[0] < scene.waitingWidth)
			problems.push(`narrow lane ${seat.at}`);
		if (
			seat.count > 1 &&
			!seat.row.isScrolling &&
			seat.row.step + Number.EPSILON * scene.box.width <
				calculateLeastHandStep(config, seat.row.cardWidth)
		)
			problems.push(`covered rank ${seat.at}`);
		if (!isHandOnBark(scene.bark, seat))
			problems.push(`hand ${seat.index} leaves the bark`);
		if (!isPlateOnBark(scene.bark, seat))
			problems.push(`plate ${seat.index} leaves the bark`);
	}
	return problems;
}

function findCrowdedObjects(config, scene, { objects, endPlates, i }) {
	const problems = [];
	const overlaps = [];
	const [name, firstBox] = objects[i];
	for (let j = i + 1; j < objects.length; j++) {
		const [other, secondBox] = objects[j];
		if (
			(name === "owl" && other === "speech") ||
			(name === MIDDLE && other === "arrow")
		)
			continue;
		let required;
		if (name === MIDDLE && other.startsWith("hand ")) {
			required = config.airToMiddle;
		} else {
			if (name === "board" && endPlates.has(other)) {
				required = config.board.endPlateAir;
			} else {
				required = config.air;
			}
		}
		const gap = calculateBoxDistance(firstBox, secondBox);
		if (gap + Number.EPSILON * scene.box.width >= required) continue;
		problems.push(`${name} too close to ${other}`);
		overlaps.push(
			(required - gap) ** 2 +
				Math.max(
					0,
					Math.min(
						calculateRightEdge(firstBox),
						calculateRightEdge(secondBox),
					) - Math.max(firstBox.x, secondBox.x),
				) *
					Math.max(
						0,
						Math.min(
							calculateBottomEdge(firstBox),
							calculateBottomEdge(secondBox),
						) - Math.max(firstBox.y, secondBox.y),
					),
		);
	}
	return { problems, overlaps };
}
