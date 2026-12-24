// Judge fitted table bounds, readable hands and clearance between scene objects.
import {
	FOOT_SEAT_PLACE,
	LEFT_SEAT_PLACE,
	RIGHT_SEAT_PLACE,
	TOP_SEAT_PLACE,
} from "../../../../consts/game-vocabulary.mjs";
import {
	calculateHandRows,
	calculateLeastHandStep,
	calculateTurnCardWidth,
	isHandOnBark,
} from "./hand-rows.mjs";
import { isPointOnSurface } from "./surface.mjs";
import {
	ARROW,
	BOARD,
	calculateBottomEdge,
	calculateBoxDistance,
	calculateRightEdge,
	MIDDLE,
	OWL,
	SPEECH,
} from "./table-geometry.mjs";

const findBoardBandProblems = (config, board, band) => {
	const slack =
		Number.EPSILON * Math.max(Math.abs(board.y), calculateBottomEdge(board));
	const crowdsTop = band.top !== null && board.y + slack < band.top;
	const crowdsFoot =
		band.bottom !== null && calculateBottomEdge(board) > band.bottom + slack;
	const crowdsSide = band.sides.some(
		(plate) => calculateBoxDistance(board, plate) + slack < config.air,
	);
	return crowdsTop || crowdsFoot || crowdsSide
		? [
				{
					kind: "board-band",
					objects: [BOARD],
					message: "flash-board-crowds-plates",
				},
			]
		: [];
};

const buildPlateBlock = (seat) => {
	return { ...seat.plate, height: seat.plate.height + seat.bar };
};

const findCrowdedObjects = (config, scene, { objects, endPlates, i }) => {
	const problems = [];
	const overlaps = [];
	const [name, firstBox] = objects[i];
	for (let j = i + 1; j < objects.length; j++) {
		const [other, secondBox] = objects[j];
		if (
			(name === OWL && other === SPEECH) ||
			(name === MIDDLE && other === ARROW)
		)
			continue;
		let required;
		if (name === MIDDLE && other.startsWith("hand ")) {
			required = config.airToMiddle;
		} else {
			if (name === BOARD && endPlates.has(other)) {
				required = config.board.endPlateAir;
			} else {
				required = config.air;
			}
		}
		const gap = calculateBoxDistance(firstBox, secondBox);
		if (gap + Number.EPSILON * scene.box.width >= required) continue;
		problems.push({
			kind: "crowded-objects",
			objects: [name, other],
			message: `${name} too close to ${other}`,
		});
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
};

export const listSceneObjects = (scene) => {
	const objects = Object.entries({
		...scene.head,
		...scene.critters,
		[SPEECH]: scene.speech,
	});
	if (scene.centre)
		objects.push([MIDDLE, scene.centre.box], [ARROW, scene.centre.arrow]);
	if (scene.board) objects.push([BOARD, scene.board]);
	for (const seat of scene.seats) {
		objects.push([`plate ${seat.index}`, buildPlateBlock(seat)]);
		if (seat.count)
			objects.push([`hand ${seat.index}`, seat.row.painted ?? seat.row]);
	}
	return objects;
};

export const isPlateOnBark = (bark, seat) => {
	if (seat.at !== LEFT_SEAT_PLACE && seat.at !== RIGHT_SEAT_PLACE) return true;
	const plate = buildPlateBlock(seat);
	return [plate.x, calculateRightEdge(plate)].every((x) =>
		[plate.y, calculateBottomEdge(plate)].every((y) =>
			isPointOnSurface(bark, { x, y }, 0),
		),
	);
};

const findSeatLayoutProblems = (config, scene) => {
	const problems = [];
	for (const seat of scene.seats) {
		if (seat.lane && seat.lane[1] - seat.lane[0] < scene.waitingWidth)
			problems.push({
				kind: "narrow-lane",
				objects: [`hand ${seat.index}`],
				message: `narrow lane ${seat.at}`,
			});
		if (
			seat.count > 1 &&
			!seat.row.isScrolling &&
			seat.row.step + Number.EPSILON * scene.box.width <
				calculateLeastHandStep(config, seat.row.cardWidth)
		)
			problems.push({
				kind: "covered-rank",
				objects: [`hand ${seat.index}`],
				message: `covered rank ${seat.at}`,
			});
		if (!isHandOnBark(scene.bark, seat))
			problems.push({
				kind: "outside-bark",
				objects: [`hand ${seat.index}`],
				message: `hand ${seat.index} leaves the bark`,
			});
		if (!isPlateOnBark(scene.bark, seat))
			problems.push({
				kind: "outside-bark",
				objects: [`plate ${seat.index}`],
				message: `plate ${seat.index} leaves the bark`,
			});
	}
	return problems;
};

export const findTableLayoutProblems = (config, scene, band) => {
	const objects = listSceneObjects(scene),
		problems = [];
	// a Flash board keeps its own, wider air to the top and foot plates
	const endPlates = new Set(
		scene.board
			? scene.seats
					.filter(
						(seat) => seat.at === TOP_SEAT_PLACE || seat.at === FOOT_SEAT_PLACE,
					)
					.map((seat) => `plate ${seat.index}`)
			: [],
	);
	let overlap = 0;
	if (scene.board) {
		const { board, bark } = scene;
		if (
			[board.x, calculateRightEdge(board)].some((x) =>
				[board.y, calculateBottomEdge(board)].some(
					(y) => !isPointOnSurface(bark, { x, y }, 0),
				),
			)
		) {
			problems.push({
				kind: "outside-bark",
				objects: [BOARD],
				message: "board leaves the bark",
			});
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
			problems.push({
				kind: "outside-table",
				objects: [name],
				message: `${name} leaves the table`,
			});
		const nearby = findCrowdedObjects(config, scene, { objects, endPlates, i });
		problems.push(...nearby.problems);
		// Preserve the left-to-right accumulation of individual overlaps.
		for (const area of nearby.overlaps) overlap += area;
	}
	if (band) problems.push(...findBoardBandProblems(config, scene.board, band));
	return { problems, overlap };
};

export const findLayoutProblems = (config, scene, band) => {
	return findTableLayoutProblems(config, scene, band).problems.map(
		(problem) => problem.message,
	);
};

// The hand in turn lies a share larger in every game: a card size passes only where a dealt hand in turn, at any seat,
// lies at that larger size, neither shrunk nor scrolled.
export const findTurnSizeProblems = (config, scene, turn) => {
	const laid = calculateHandRows({
		config,
		scene,
		handState: {
			turn,
			counts: scene.seats.map(() => config.seats.ring.initialHandTarget),
		},
	});
	const seat = laid.seats.find((row) => row.index === turn);
	return Math.abs(
		seat.row.cardWidth - calculateTurnCardWidth(config, scene.waitingWidth),
	) >
		scene.waitingWidth * Number.EPSILON * scene.box.width ||
		seat.row.isScrolling
		? [
				{
					kind: "small-turn-hand",
					objects: [`hand ${seat.index}`],
					message: `small hand in turn ${seat.at}`,
				},
			]
		: [];
};
