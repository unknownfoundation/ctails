import { createHash } from "node:crypto";
import { GAME } from "../../../src/cloudforest/consts/game-vocabulary.mjs";
import { resolveLayoutSettings } from "../../../src/cloudforest/engine/layout-settings.mjs";
import { calculateRoundedLayoutLength } from "../../../src/cloudforest/features/table/views/table-layout.mjs";
import {
	heapDimensionsStyle,
	tableDimensionsStyle,
} from "../../../src/cloudforest/build/templates/table-dimensions.mjs";
import { findScreenClass } from "../../../src/cloudforest/features/layout/screen-class.mjs";
import {
	DESKTOP_SWEEP_BOXES,
	SEATED_GAMES,
} from "../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import { runForestModules } from "./module-probe.mjs";

const SCENERY = "features/table/managers/table-scenery.mjs";
const EXTRA_BOXES = [
	{ width: 1920, height: 980 },
	{ width: 1536, height: 740 },
];
const TABLET_BOXES = [
	{ width: 768, height: 600 },
	{ width: 800, height: 560 },
	{ width: 900, height: 700 },
	{ width: 999, height: 800 },
	{ width: 1024, height: 600 },
];
const SEAT_COUNTS = [1, 2, 3, 4];
const HAND_SIZES = [1, 6, 12, 20];
const BOARD_PLACES = [20, 30];
const PLATE_HEIGHTS = [72, 94];

function* seatedInputs(base, plateHeight) {
	for (const seatCount of SEAT_COUNTS)
		for (let turn = -1; turn < seatCount; turn++)
			for (const size of HAND_SIZES)
				yield buildSeatedInput({ base, seatCount, turn, size, plateHeight });
}

function buildSeatedInput({ base, seatCount, turn, size, plateHeight }) {
	const counts = Array(seatCount).fill(size);
	const hands = counts.map((count, seat) =>
		Array.from({ length: count }, (_, index) => `card-${seat}-${index}`),
	);
	const input = { ...base, seatCount, turn, counts, hands };
	if (plateHeight === undefined) return input;
	return {
		...input,
		plateHeights: counts.map(() => plateHeight),
		marks: hands.map((hand) =>
			hand.map((_, index) => [
				{ x: 4, y: 6, width: 21 + (index % 2), height: 16 },
			]),
		),
	};
}

function* flashInputs(base) {
	for (const seatCount of SEAT_COUNTS)
		for (const boardPlaces of BOARD_PLACES)
			yield {
				...base,
				seatCount,
				boardPlaces,
				turn: -1,
				counts: Array(seatCount).fill(0),
			};
}

function createSceneryReader(config) {
	const stacked = {};
	const read = runForestModules({
		paths: [SCENERY],
		source: `({
			boardWidth: findBoardWidth,
			stacked(game) {
				playing.table.game = game;
				applyTableLayout();
			},
		})`,
		sandbox: {
			playing: {
				table: {
					game: GAME.flash,
					seats: [],
					rules: { game: { handSize: 1 } },
				},
			},
			gameData: { layout: config },
			stackedArrangement: { matches: true },
			readScreenClass: () => config.screenBounds.phone.name,
			isHandArrangementStacked: true,
			applySeatLights: () => undefined,
			readTableBox: () => ({ width: 360, height: 780 }),
			readTableStump: () => undefined,
			bindTableBox: () => ({}),
			readBoardViews: () => ({ layout: { resolveLayoutSettings } }),
			paintClearedTableLayout: () => undefined,
			schedulePageFrame: () => undefined,
			paintFlashSpacing(_table, columns, gap) {
				Object.assign(stacked, { columns, gap });
			},
			readTableTitleBottom: () => undefined,
			paintTitleBottom: () => undefined,
			paintHandWidth(_table, width) {
				stacked.width = width;
			},
			readVisibleHands: () => [],
			calculateRoundedLayoutLength,
		},
		options: { skipInitializers: [SCENERY] },
	});
	return {
		boardWidth: read.boardWidth,
		stacked(game) {
			for (const key of Object.keys(stacked)) delete stacked[key];
			read.stacked(game);
			return { ...stacked };
		},
	};
}

function canonicalValue(_key, value) {
	if (value === undefined) return { undefined: true };
	if (Object.is(value, -0)) return { number: "-0" };
	if (typeof value === "number" && !Number.isFinite(value))
		return { number: String(value) };
	return value;
}

export function buildTableLayoutSnapshot({
	config,
	calculateTableLayout,
	calculateTableLights,
	options: { writeRecord = () => undefined } = {},
}) {
	const hashes = new Map();
	const scenery = createSceneryReader(config);
	const record = (input, matrix) => {
		const { box, screenClass, game } = input;
		const scene = calculateTableLayout(config, input);
		const observed = { matrix, input, scene };
		if (matrix === "M1") {
			const lights = { actor: input.turn, seats: [] };
			observed.pools = [false, true].map((deck) =>
				calculateTableLights(config, scene, { ...lights, deck }),
			);
		}
		if (scene.board) observed.boardWidth = scenery.boardWidth(scene);
		append([box.width, box.height, screenClass, game].join("/"), observed);
	};
	function append(group, observed) {
		const line = `${JSON.stringify(observed, canonicalValue)}\n`;
		if (!hashes.has(group)) hashes.set(group, createHash("sha256"));
		hashes.get(group).update(line);
		writeRecord(line);
	}

	const classOf = (box) => findScreenClass(box.width, config.screenBounds);
	const wideBoxes = [...DESKTOP_SWEEP_BOXES, ...EXTRA_BOXES];
	const recordSeated = ({ box, screenClass, matrix, plateHeight }) => {
		for (const game of SEATED_GAMES)
			for (const input of seatedInputs({ box, screenClass, game }, plateHeight))
				record(input, matrix);
	};
	const recordFlash = (box, screenClass, matrix) => {
		for (const input of flashInputs({ box, screenClass, game: GAME.flash }))
			record(input, matrix);
	};

	for (const box of wideBoxes)
		recordSeated({ box, screenClass: classOf(box), matrix: "M1" });
	for (const box of config.proofBoxes)
		for (const plateHeight of PLATE_HEIGHTS)
			recordSeated({
				box,
				screenClass: classOf(box),
				matrix: "M2",
				plateHeight,
			});
	for (const box of wideBoxes) recordFlash(box, classOf(box), "M3");
	for (const box of TABLET_BOXES) {
		recordSeated({
			box,
			screenClass: config.screenBounds.tablet.name,
			matrix: "M4",
		});
		recordFlash(box, config.screenBounds.tablet.name, "M4");
	}
	for (const box of config.proofBoxes) {
		const { desktop, "small-desktop": smallDesktop } = config.screenBounds;
		const other = classOf(box) === desktop.name ? smallDesktop : desktop;
		recordSeated({ box, screenClass: other.name, matrix: "M5" });
	}
	const phone = config.screenBounds.phone;
	for (const game of Object.values(GAME))
		append(["stacked", phone.name, game].join("/"), {
			matrix: "M6",
			game,
			stacked: scenery.stacked(game),
			tableDimensions: tableDimensionsStyle,
			heapDimensions: heapDimensionsStyle,
		});

	return Object.fromEntries(
		[...hashes].map(([group, hash]) => [group, hash.digest("hex")]),
	);
}
