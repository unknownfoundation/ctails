// Saved games respond to play rules independently of owl copy.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ruleBook } from "../../../src/cloudforest/build/content/page-data.mjs";
import { config } from "../../../src/cloudforest/build/content/page-settings.mjs";
import { readPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { CHECKPOINT_INTERVAL_MS } from "../../../src/cloudforest/config/checkpoint.mjs";
import { buildTableEngine as tableEngine } from "../../../src/cloudforest/features/table/engine/table.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import {
	buildCheckpointStore,
	card,
	makeSeats,
	readFixtureGameRules as rules,
	storeFixture,
	storeSnapshot,
} from "../../fixtures/cloudforest/table-fixtures.mjs";

const REVIEW_DECK_SIZE = 15;

const FINGERPRINT_BITS = 32;

readPageInputs();

const AREAS = ["one"];

const cards = Array.from({ length: REVIEW_DECK_SIZE }, (_, index) =>
	card(String(index), { band: index === 0 ? "ace" : "low" }),
);

const GAMES = {
	collect: { enabled: false },
	ladder: { id: "ladder", enabled: true, ...rules("ladder") },
};

const SHARED = {
	...ruleBook.shared,
	timer: config.timer,
	wrongChoiceCount: config.wrongChoiceCount,
	turnStep: config.turnStep,
	firstPlace: config.firstPlace,
	owlVariants: {
		choose: ["Choose a card."],
		"cover.pause": ["The game is paused."],
	},
};

const NEW_WORDS = {
	...SHARED,
	owlVariants: { ...SHARED.owlVariants, choose: ["Pick a card."] },
};

const NEW_RULE = { ...SHARED, firstPlace: SHARED.firstPlace + 1 };

const DRAFT = {
	game: "ladder",
	areas: AREAS,
	seats: makeSeats(2),
	way: "aloud",
	answerSeconds: 180,
	height: 5,
};

const START = { tableId: "rule-fingerprints", seed: 42, now: 0 };

const engine = (shared) => {
	return tableEngine({
		checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
		cards,
		areaOrder: AREAS,
		game: ladder,
		rule: GAMES.ladder,
		shared,
		seeded: buildSeededRandom,
		fingerprint: "made-deck",
	});
};

const start = (shared) => {
	const { table } = engine(shared).start(DRAFT, START);
	assert.ok(table);
	return table;
};

const restore = (table, shared) => {
	const store = storeFixture();
	storeSnapshot(store, table);
	return buildCheckpointStore({
		store,
		validate: engine(shared).isCheckpointValid,
		exclusive: (operation) => operation(),
	}).loadPlayCheckpoint();
};

describe("Cloud Forest rule fingerprints", () => {
	it("an owl line leaves the saved game fingerprint unchanged", () => {
		assert.equal(
			start(NEW_WORDS).ruleFingerprint,
			start(SHARED).ruleFingerprint,
		);
	});

	it("a rule value changes the saved-game fingerprint", () => {
		assert.notEqual(
			start(NEW_RULE).ruleFingerprint,
			start(SHARED).ruleFingerprint,
		);
	});

	it("restores a current checkpoint made with the previous owl words", () => {
		const table = start(SHARED);
		const restored = restore(table, NEW_WORDS);
		assert.deepEqual(restored.events, []);
		assert.deepEqual(restored.table, {
			...table,
			covers: ["pause"],
			runningSince: null,
		});
		const next = engine(NEW_WORDS).applyTableAction(restored.table, {
			tableId: table.tableId,
			revision: table.revision,
			now: START.now,
			type: "resume",
		});
		assert.equal(next.table.ruleFingerprint, start(NEW_WORDS).ruleFingerprint);
	});

	it("rejects an old checkpoint when its stored rules differ", () => {
		const table = start(SHARED);
		assert.deepEqual(restore(table, NEW_RULE), { table: null, events: [] });
	});

	it("rejects a damaged fingerprint on a newly saved checkpoint", () => {
		const table = start(SHARED);
		for (const ruleFingerprint of ["invalid", -1, 2 ** FINGERPRINT_BITS]) {
			assert.deepEqual(restore({ ...table, ruleFingerprint }, SHARED), {
				table: null,
				events: [],
			});
		}
	});
});
