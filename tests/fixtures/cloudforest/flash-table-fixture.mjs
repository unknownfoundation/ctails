// A made stock and a held save lock keep Flash deals and answer timing deterministic.
import assert from "node:assert/strict";
import { buildCheckpointStore } from "./table-fixtures.mjs";
import { flashGame as flash } from "../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { buildTableEngine as tableEngine } from "../../../src/cloudforest/features/table/engine/table.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";

const AREA = "fixture-area";
export const START_MS = 100_000;
const ANSWER_SECONDS = 60;
export const ANSWER_MS = 60_000;
export const BOARD_SIZE = 20;
export const FOUR_SEATS = 4;
const POINTS = Object.freeze({ low: 100, middle: 200, court: 300, ace: 300 });

const rule = {
	id: "flash",
	enabled: true,
	seats: [1, 2, 3, 4],
	ways: ["aloud"],
	answerBandsByType: {
		simple: ["low", "middle"],
		middle: ["court"],
		hard: ["ace"],
	},
	boardSizeBySeats: {
		forSeats1: BOARD_SIZE,
		forSeats2: BOARD_SIZE,
		forSeats3: 30,
		forSeats4: BOARD_SIZE,
	},
	boardCountBySeats: { forSeats1: 1, forSeats2: 1, forSeats3: 1, forSeats4: 2 },
	hardPlacesPerBoard: 1,
	pointsByPrintedBand: POINTS,
	initialScore: 0,
	scoreFloor: 0,
};

const shared = {
	timer: {
		choices: [60, 120, 180],
		signals: [30],
		lastTicks: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1],
	},
	firstPlace: 1,
	starterAdvance: 1,
};

export function makeCards(bands) {
	return bands.map((band, index) => {
		const id = `card-${String(index).padStart(2, "0")}`;
		return {
			id,
			area: AREA,
			band,
			kind: "what",
			suit: "what",
			service: "fixture-service",
			right: ["answer"],
			wrong: ["wrong-1", "wrong-2"],
			rests_on: [`fact-${id}`],
		};
	});
}

export function makeTable({
	cards,
	seatCount = 1,
	seed = 0,
	histories = {},
	now = START_MS,
	answerSeconds = ANSWER_SECONDS,
	seedFactory = buildSeededRandom,
	areaOrder = [AREA],
	areas = areaOrder,
} = {}) {
	const seats = Array.from({ length: seatCount }, (_, slot) => ({
		id: `seat-${slot + 1}`,
		slots: [slot],
		animals: [`animal-${slot}`],
	}));
	const engine = tableEngine({
		cards,
		areaOrder,
		game: flash,
		rule,
		shared,
		seeded: seedFactory,
		fingerprint: "flash-hunt-fixture",
	});
	const draft = { game: "flash", seats, areas, way: "aloud", answerSeconds };
	const inputs = { seed, tableId: `flash-${seed}`, now, histories };
	return { engine, draft, inputs };
}

export function startTable(options) {
	const { engine, draft, inputs } = makeTable(options);
	const { table } = engine.start(draft, inputs);
	assert.ok(table, "Fixture must start a legal Flash table");
	return { engine, table };
}

export function availableAction({ engine, table, type, fields = {} }) {
	const action = engine
		.listLegalActions(table)
		.find(
			(candidate) =>
				candidate.type === type &&
				Object.entries(fields).every(
					([key, value]) => candidate[key] === value,
				),
		);
	assert.ok(
		action,
		type +
			" must be available at " +
			table.phase +
			" on turn " +
			table.completedTurns,
	);
	return action;
}

export function step({
	engine,
	table,
	type,
	options: { now = table.runningSince ?? START_MS, fields = {} } = {},
}) {
	const action = availableAction({ engine, table, type, fields });
	const result = engine.applyTableAction(table, {
		...action,
		tableId: table.tableId,
		revision: table.revision,
		now,
	});
	assert.notEqual(result.table, table, `${type} must be accepted`);
	return result;
}

export function playTurn(
	engine,
	table,
	{ choose = {}, outcome = "right" } = {},
) {
	const answer = step({
		engine,
		table,
		type: "choose",
		options: { fields: choose },
	}).table;
	if (outcome === "late")
		return step({
			engine,
			table: answer,
			type: "clock",
			options: {
				now: answer.runningSince + answer.answerMs,
			},
		}).table;
	const shown = step({ engine, table: answer, type: "show" }).table;
	return step({
		engine,
		table: shown,
		type: "mark",
		options: { fields: { outcome } },
	}).table;
}

export function makeKeeper(
	entries = new Map(),
	exclusive = (operation) => operation(),
) {
	const store = {
		getItem: (key) => entries.get(key) ?? null,
		setItem: (key, value) => entries.set(key, value),
		removeItem: (key) => entries.delete(key),
	};
	return {
		store,
		keeper: buildCheckpointStore({ store, exclusive }),
	};
}

export async function startSoloFlashCheckpoint(size) {
	const cards = makeCards(Array(size).fill("low"));
	const { engine, draft, inputs } = makeTable({ cards, seed: 0 });
	const entries = new Map();
	const { keeper } = makeKeeper(entries);
	const { table } = await keeper.start({ engine, draft, inputs });
	return { engine, entries, keeper, table };
}
