// Tables, plays and helpers that the tests of game-collect share.

import assert from "node:assert/strict";
import { CHECKPOINT_INTERVAL_MS } from "../../../src/cloudforest/config/checkpoint.mjs";
import { collectGame as collect } from "../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { buildTableEngine as tableEngine } from "../../../src/cloudforest/features/table/engine/table.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import { rule, shared } from "./sheet-table.mjs";
import { card, makeSeats } from "./table-fixtures.mjs";

export const SEED = 17;

export const CLOCK_START = 101;

export const ANSWER_SECONDS = 120;

export const services = [
	"birch",
	"oak",
	"fir",
	"cedar",
	"larch",
	"alder",
	"elm",
	"ash",
	"beech",
	"maple",
	"pine",
	"yew",
];

const AREAS = ["one", "two"];

const BANDS = { simple: "low", middle: "court", hard: "ace" };

const QUESTIONS_PER_SERVICE = 8;

export const records = services.flatMap((service, index) =>
	Object.entries(BANDS).flatMap(([type, band]) =>
		Array.from({ length: QUESTIONS_PER_SERVICE }, (_, question) =>
			card(`${service}-${type}-${question}`, {
				service,
				band,
				area: AREAS[index % AREAS.length],
				hasServiceIcon: true,
			}),
		),
	),
);

export const settings = rule("collect");

export const game = ({
	size = 2,
	cards = records,
	seed = SEED,
	rule: gameRule = settings,
	services: areaServices,
} = {}) => {
	const engine = tableEngine({
		checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
		cards,
		areaOrder: AREAS,
		game: collect,
		rule: gameRule,
		shared,
		seeded: buildSeededRandom,
		fingerprint: "collect",
	});
	const input = { seed, tableId: "collect-test", now: CLOCK_START };
	let position = engine.start(
		{
			game: "collect",
			seats: makeSeats(size),
			way: "aloud",
			answerSeconds: ANSWER_SECONDS,
			areas: AREAS,
			services: areaServices,
		},
		input,
	);
	assert.ok(position.table, "the deal is admitted");
	const actions = (type) =>
		engine
			.listLegalActions(position.table)
			.filter((action) => !type || action.type === type);
	const move = (
		type,
		fields = {},
		now = position.table.runningSince ?? CLOCK_START,
	) => {
		const action = actions(type).find((row) =>
			Object.entries(fields).every(([key, value]) => row[key] === value),
		);
		assert.ok(action, `expected legal ${type} ${JSON.stringify(fields)}`);
		position = engine.applyTableAction(position.table, {
			...action,
			tableId: input.tableId,
			revision: position.table.revision,
			now,
		});
		return position.table;
	};
	const answer = (outcome) => {
		if (outcome === "late")
			return move(
				"clock",
				{},
				position.table.runningSince + position.table.answerLeftMs,
			);
		move("show");
		return move("mark", { outcome });
	};
	return {
		engine,
		actions,
		move,
		answer,
		get table() {
			return position.table;
		},
		get events() {
			return position.events;
		},
	};
};

// plays the mover's first card and answers it, and returns the card played
export const playAndAnswer = (match, outcome) => {
	const [first] = match.actions("play");
	match.move("play", { id: first.id });
	match.answer(outcome);
	match.move("next");
	return first.id;
};
