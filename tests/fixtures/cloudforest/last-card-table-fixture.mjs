// Made stock pins the reported plays and checkpoints at their original seeds.

import assert from "node:assert/strict";
import { lastCardGame } from "../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { CHECKPOINT_INTERVAL_MS } from "../../../src/cloudforest/config/checkpoint.mjs";
import { buildTableEngine as tableEngine } from "../../../src/cloudforest/features/table/engine/table.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import { FIXTURE_DECK, FIXTURE_TIMER } from "./table-fixtures.mjs";

const OPENING_HAND_SIZE = 6;

const ANSWER_SECONDS = 60;

export const ANSWER_MS = ANSWER_SECONDS * 1000;

const rule = {
	id: "last-card",
	enabled: true,
	seats: [2, 3, 4],
	ways: ["pick", "aloud"],
	answerBandsByType: {
		simple: ["low", "middle"],
		middle: ["court"],
		hard: ["ace"],
	},
	handSize: OPENING_HAND_SIZE,
	deckSize: 52,
	deckCount: 2,
	deckChoices: [1, 2, 3],
	wrongDrawCount: 1,
	jackSkipCount: 1,
	queenExtraCount: 1,
	kingDrawCount: 2,
	aceReplaySeatCount: 2,
	jokerCount: 4,
};

const shared = {
	timer: FIXTURE_TIMER,
	firstPlace: 1,
	turnStep: 1,
	seatNames: { maximumCharacters: 14 },
	handSize: OPENING_HAND_SIZE,
	wrongChoiceCount: 2,
	stock: { topUpSize: 10 },
	deck: FIXTURE_DECK,
};

export const makeQuestions = ({
	areas = ["grove"],
	bands = ["low", "middle", "court", "ace"],
	perBand = 10,
} = {}) => {
	return areas.flatMap((area) =>
		bands.flatMap((band) =>
			Array.from({ length: perBand }, (_, index) => {
				const id = `${area}-${band}-${index + 1}`;
				return {
					id,
					area,
					band,
					service: "sample",
					rests_on: [`fact-${id}`],
					right: ["answer"],
					wrong: ["first-distractor", "second-distractor"],
				};
			}),
		),
	);
};

export const startTable = ({
	seed = 0,
	seatCount = 2,
	way = "aloud",
	cards = makeQuestions(),
	histories,
	now = 0,
	random = buildSeededRandom,
} = {}) => {
	const areas = [...new Set(cards.map(({ area }) => area))];
	const seats = ["hare", "owl", "fox", "moth"]
		.slice(0, seatCount)
		.map((id, slot) => ({ id, slots: [slot], animals: [id] }));
	const engine = tableEngine({
		checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
		cards,
		areaOrder: areas,
		game: lastCardGame,
		rule,
		shared,
		seeded: random,
		fingerprint: "fixture",
	});
	const draft = {
		game: rule.id,
		seats,
		areas,
		way,
		answerSeconds: ANSWER_SECONDS,
	};
	const started = engine.start(draft, {
		seed,
		tableId: "last-card-table",
		now,
		histories,
	});
	assert.ok(started.table, `seed ${seed} deals a table`);
	return { engine, ...started };
};

export const act = ({
	engine,
	table,
	type,
	fields = {},
	now = table.runningSince ?? 0,
}) => {
	const action = engine
		.listLegalActions(table)
		.find(
			(option) =>
				option.type === type &&
				Object.entries(fields).every(([key, value]) => option[key] === value),
		);
	assert.ok(
		action,
		`seed ${table.seed}, turn ${table.completedTurns}: ${type} is legal`,
	);
	const result = engine.applyTableAction(table, {
		...action,
		tableId: table.tableId,
		revision: table.revision,
		now,
	});
	assert.notStrictEqual(
		result.table,
		table,
		`seed ${table.seed}: ${type} was accepted`,
	);
	return result;
};

export const finishChoice = (engine, table, fields = {}) => {
	if (table.phase === "remove")
		return act({ engine, table, type: "remove", fields }).table;
	if (table.phase === "suit")
		return act({ engine, table, type: "nameSuit", fields }).table;
	return table;
};

export const handOf = (table, seat = table.turnSeat) => {
	return table.zones[`hand:${seat}`];
};
