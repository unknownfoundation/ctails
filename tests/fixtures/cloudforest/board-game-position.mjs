// Drive scheduled board games through their actual table and save entry points.

import assert from "node:assert/strict";
import { buildTableSettings } from "../../../src/cloudforest/adapters/table-settings.mjs";
import { ruleBook } from "../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import { CHECKPOINT_INTERVAL_MS } from "../../../src/cloudforest/config/checkpoint.mjs";
import {
	buildOpeningSettings,
	resolveSelectedOffer,
} from "../../../src/cloudforest/engine/offer.mjs";
import { buildTableEngine as tableEngine } from "../../../src/cloudforest/features/table/engine/table.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import {
	buildCheckpointStore,
	card,
	makeSeats,
	readFixtureGameRules as rules,
	storeFixture,
	storeSnapshot,
} from "./table-fixtures.mjs";

readPageInputs();

const { shared } = ruleBook;

export const makeDeck = (count) =>
	Array.from({ length: count }, (_, index) =>
		card(String(index).padStart(2, "0"), {
			band: ["low", "middle", "court", "ace"][index % 4],
			kind: "what",
			hasClue: false,
			service: `service-${index % 8}`,
			hasServiceIcon: true,
		}),
	);

export const offerFor = ({ game, cards, seats, areas }) => {
	return resolveSelectedOffer({
		rule: { id: game.id, enabled: true, ...rules(game.id) },
		game,
		cards,
		seats,
		areas,
		answerSeconds: 120,
	});
};

// the length a fresh visitor's setup chooses from an offer
export const defaultLengthOf = (id, offer) => {
	const rule = { id, enabled: true, ...rules(id) };
	const draft = buildTableSettings({
		store: storeFixture(),
	}).buildNewTableSettings(
		buildOpeningSettings({
			game: id,
			rule,
			areas: ["one"],
			names: ["Ada"],
			offer,
			shared,
		}),
	);
	const value = draft.height ?? draft.services;
	return value === undefined ? undefined : { unit: rule.unit, value };
};

export const startBoardGame = (
	game,
	{
		count,
		seats = 2,
		cards = makeDeck(80),
		seed = 9,
		way = "aloud",
		seconds = shared.timer.chosen,
		random = buildSeededRandom,
		histories = {},
		areas,
		captionShown,
		ruleChanges = {},
		sharedChanges = {},
	} = {},
) => {
	const rule = {
		id: game.id,
		enabled: true,
		...rules(game.id),
		...ruleChanges,
	};
	const engine = tableEngine({
		checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
		game,
		rule,
		shared: { ...shared, ...sharedChanges },
		cards,
		areaOrder: ["one", "two"],
		seeded: random,
		fingerprint: "sheet",
	});
	const draft = {
		game: game.id,
		seats: makeSeats(seats),
		answerSeconds: seconds,
		way,
		areas,
		captionShown,
		...(rule.heights && { height: count }),
	};
	const inputs = { seed, tableId: "sheet-table", now: 0, histories };
	let { table, events } = engine.start(draft, inputs);
	let now = 0;
	const actions = (type) => {
		return engine
			.listLegalActions(table)
			.filter((action) => action.type === type);
	};
	const act = (type, fields = {}, elapsed = 0) => {
		const action = actions(type).find((candidate) =>
			Object.entries(fields).every(([key, value]) => candidate[key] === value),
		);
		assert.ok(action, `Expected ${type} in ${table.phase}`);
		now += elapsed;
		const previous = table;
		({ table, events } = engine.applyTableAction(table, {
			...action,
			now,
			tableId: table.tableId,
			revision: table.revision,
		}));
		assert.notEqual(table, previous);
	};
	const answer = (outcome = "right", fields = {}) => {
		act(table.ladder ? "play" : "choose", fields);
		if (table.way === "pick") {
			act("pick", {
				choice: table.question.choices.find(
					(id) => (id === "answer") === (outcome === "right"),
				),
			});
			act("confirm");
		} else {
			act("show");
			act("mark", { outcome });
		}
	};
	const loadPlayCheckpoint = async (snapshot = table) => {
		const storage = storeFixture();
		storeSnapshot(storage, snapshot);
		const save = buildCheckpointStore({
			store: storage,
			exclusive: (operation) => operation(),
			validate: engine.isCheckpointValid,
		});
		return save.loadPlayCheckpoint();
	};
	return {
		get table() {
			return table;
		},
		get events() {
			return events;
		},
		engine,
		actions,
		act,
		answer,
		loadPlayCheckpoint,
	};
};
