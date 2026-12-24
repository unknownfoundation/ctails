// Saved games respond to play rules independently of owl copy.
import { startPageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ruleBook } from "../../../src/cloudforest/pages/page-data.mjs";
import { findGameRules as rules } from "../../../src/cloudforest/pages/rules.mjs";
import { config } from "../../../src/cloudforest/pages/page-settings.mjs";
import { buildCheckpointStore } from "../../../src/cloudforest/adapters/checkpoint-store.mjs";
import { ladderGame as ladder } from "../../../src/cloudforest/pages/scheduled-rules.mjs";
import { buildTableEngine as tableEngine } from "../../../src/cloudforest/features/table/engine/table.mjs";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import {
	card,
	makeSeats,
	storeFixture,
	storeSnapshot,
} from "../../support/cloudforest/fixtures.mjs";

const REVIEW_DECK_SIZE = 15;
const FINGERPRINT_BITS = 32;

startPageInputs();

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
	starterAdvance: config.starterAdvance,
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

function engine(shared) {
	return tableEngine({
		cards,
		areaOrder: AREAS,
		game: ladder,
		rule: GAMES.ladder,
		shared,
		seeded: buildSeededRandom,
		fingerprint: "made-deck",
	});
}

function start(shared) {
	const { table } = engine(shared).start(DRAFT, START);
	assert.ok(table);
	return table;
}

function restore(table, shared) {
	const store = storeFixture();
	storeSnapshot(store, table);
	return buildCheckpointStore({
		store,
		isCheckpointValid: engine(shared).isCheckpointValid,
		exclusive: (operation) => operation(),
	}).loadPlayCheckpoint();
}

describe("Cloud Forest rule fingerprints", () => {
	it("VF.04 an owl line leaves the saved game fingerprint unchanged", () => {
		assert.equal(
			start(NEW_WORDS).ruleFingerprint,
			start(SHARED).ruleFingerprint,
		);
	});

	it("VF.04 a rule value changes the saved-game fingerprint", () => {
		assert.notEqual(
			start(NEW_RULE).ruleFingerprint,
			start(SHARED).ruleFingerprint,
		);
	});

	it("VF.04 restores a current checkpoint made with the previous owl words", () => {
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

	it("VF.04 rejects an old checkpoint when its stored rules differ", () => {
		const table = start(SHARED);
		assert.deepEqual(restore(table, NEW_RULE), { table: null, events: [] });
	});

	it("VF.04 rejects a damaged fingerprint on a newly saved checkpoint", () => {
		const table = start(SHARED);
		for (const ruleFingerprint of ["invalid", -1, 2 ** FINGERPRINT_BITS]) {
			assert.deepEqual(restore({ ...table, ruleFingerprint }, SHARED), {
				table: null,
				events: [],
			});
		}
	});
});
