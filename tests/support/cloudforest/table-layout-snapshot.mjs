import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { startBoardPage } from "../../../src/cloudforest/adapters/board-page.mjs";
import { writeBoardViews } from "../../../src/cloudforest/adapters/board-script.mjs";
import { startGameTables } from "../../../src/cloudforest/adapters/game-tables.mjs";
import {
	heapDimensionsStyle,
	tableDimensionsStyle,
} from "../../../src/cloudforest/build/templates/table-dimensions.mjs";
import { GAME } from "../../../src/cloudforest/consts/game-vocabulary.mjs";
import { resolveTableArrangement } from "../../../src/cloudforest/features/layout/layout.mjs";
import { findScreenClass } from "../../../src/cloudforest/features/layout/screen-class.mjs";
import { calculateStackedFlashBoard } from "../../../src/cloudforest/features/table/engine/layout/flash-board.mjs";
import { resolveLayoutSettings } from "../../../src/cloudforest/features/table/engine/layout/layout-settings.mjs";
import {
	applyTableLayout,
	bindTableScenery,
	startTableScenery,
} from "../../../src/cloudforest/features/table/managers/table-scenery.mjs";
import { paintCentrePlacement } from "../../../src/cloudforest/features/table/views/table-layout.mjs";
import {
	DESKTOP_SWEEP_BOXES,
	SEATED_GAMES,
} from "../../fixtures/cloudforest/desktop-layout-fixture.mjs";
import { proofBoxes } from "../../fixtures/cloudforest/table-proof-boxes.mjs";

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

const buildSeatedInput = ({ base, seatCount, turn, size, plateHeight }) => {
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
};

function* seatedInputs(base, plateHeight) {
	for (const seatCount of SEAT_COUNTS)
		for (let turn = -1; turn < seatCount; turn++)
			for (const size of HAND_SIZES)
				yield buildSeatedInput({ base, seatCount, turn, size, plateHeight });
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

const createSceneryReader = (config) => {
	return {
		boardWidth(scene) {
			const styles = new Map();
			paintCentrePlacement(
				{
					table: {},
					findElement: () => ({
						style: { setProperty: (name, value) => styles.set(name, value) },
					}),
				},
				{ board: scene.board },
			);
			return parseFloat(styles.get("--board-width"));
		},
		stacked(game) {
			const descriptors = new Map(
				["document", "window", "getComputedStyle", "ResizeObserver"].map(
					(name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)],
				),
			);
			const makeSurface = () => {
				const styles = new Map();
				return {
					styles,
					style: {
						setProperty: (name, value) => styles.set(name, value),
						removeProperty: (name) => styles.delete(name),
						[Symbol.iterator]: () => styles.keys(),
					},
				};
			};
			const centre = makeSurface(),
				owl = makeSurface();
			const table = {
				...makeSurface(),
				clientWidth: 360,
				getBoundingClientRect: () => ({ width: 360, height: 780 }),
				querySelector: (selector) =>
					({
						".centre": centre,
						".table-owl": owl,
						".title": { getBoundingClientRect: () => ({ bottom: 0 }) },
					})[selector],
				querySelectorAll: () => [],
			};
			let board;
			try {
				globalThis.document = {
					documentElement: {},
					getElementById: (id) =>
						id === "game-data"
							? { textContent: JSON.stringify({ layout: config }) }
							: table,
				};
				globalThis.window = {
					CTales: {},
					scrollY: 0,
					requestAnimationFrame: () => undefined,
				};
				globalThis.getComputedStyle = () => ({
					paddingInlineStart: "16px",
					paddingInlineEnd: "16px",
				});
				globalThis.ResizeObserver = class {
					observe = () => undefined;
				};
				startBoardPage({ params: {} });
				startGameTables(() => config.screenBounds.phone.name);
				writeBoardViews(() => ({
					layout: {
						resolveLayoutSettings,
						calculateStackedFlashBoard(settings, input) {
							const result = calculateStackedFlashBoard(settings, input);
							board = result.board;
							return result;
						},
					},
				}));
				bindTableScenery({
					resolveArrangement: resolveTableArrangement,
					applySeatLights: () => undefined,
					applySeatLightOrder: () => undefined,
				});
				startTableScenery();
				applyTableLayout({
					game,
					seats: [],
					rules: { game: { handSize: 1 } },
					zones: { laid: Array(20).fill("flash") },
				});
				const width = parseFloat(table.styles.get("--table-hand-width"));
				assert.ok(
					Number.isFinite(width),
					"the real scenery writes the stacked card width",
				);
				const fields = board ? ["x", "y", "width", "height", "gap"] : [];
				assert.deepEqual(
					fields.map((name) =>
						parseFloat(centre.styles.get(`--board-${name}`)),
					),
					fields.map((name) => Math.round(board[name] * 10) / 10),
				);
				if (board)
					return { width, columns: board.columns, gap: board.gap, board };
				return { width };
			} finally {
				for (const [name, descriptor] of descriptors) {
					if (descriptor) Object.defineProperty(globalThis, name, descriptor);
					else Reflect.deleteProperty(globalThis, name);
				}
			}
		},
	};
};

const canonicalValue = (_key, value) => {
	if (value === undefined) return { undefined: true };
	if (Object.is(value, -0)) return { number: "-0" };
	if (typeof value === "number" && !Number.isFinite(value))
		return { number: String(value) };
	return value;
};

export const buildTableLayoutSnapshot = ({
	config,
	calculateTableLayout,
	calculateTableLights,
	options: { writeRecord = () => undefined } = {},
}) => {
	const hashes = new Map();
	const scenery = createSceneryReader(config);
	const append = (group, observed) => {
		const line = `${JSON.stringify(observed, canonicalValue)}\n`;
		if (!hashes.has(group)) hashes.set(group, createHash("sha256"));
		hashes.get(group).update(line);
		writeRecord(line);
	};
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
	for (const box of proofBoxes)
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
	for (const box of proofBoxes) {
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
};
