// Made records use distinct IDs, evidence and five source-ordered distractors.
import assert from "node:assert/strict";
import { findCheckpointKey } from "../../../src/cloudforest/adapters/checkpoint-keys.mjs";
import { buildCheckpointStore as buildStore } from "../../../src/cloudforest/adapters/checkpoint-store.mjs";
import { ruleBook as effectiveRuleBook } from "../../../src/cloudforest/build/content/page-data.mjs";

// Independent game fixtures share the same made deck and timer inputs.
export const FIXTURE_DECK = Object.freeze({
	playSuits: ["cone", "leaf", "acorn", "mushroom"],
	rankKinds: {
		number: ["2", "3", "4", "5", "6", "7", "8", "9", "10"],
		jack: ["J"],
		queen: ["Q"],
		king: ["K"],
		ace: ["A"],
		joker: ["joker"],
	},
	difficultyByKind: {
		number: "simple",
		jack: "middle",
		queen: "middle",
		king: "middle",
		ace: "hard",
		joker: "hard",
	},
	jokerPictureIds: ["moth", "firefly", "ladybird", "crow"],
	numberPrintBands: {
		low: ["2", "3", "4", "5", "6", "7"],
		middle: ["8", "9", "10"],
	},
});

export const FIXTURE_TIMER = Object.freeze({
	choices: [60, 120, 180],
	signals: [30],
	lastTicks: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1],
});

const COVERS = new Set(["pause", "rules", "sleep", "hide"]);

export const card = (id, fields = {}) => {
	return {
		id,
		area: "one",
		service: "svc",
		topic: "topic",
		kind: "what",
		suit: fields.suit ?? fields.kind ?? "what",
		rank: "2",
		band: "low",
		height: "number",
		hasServiceIcon: true,
		hasClue: true,
		stripHidden: false,
		rests_on: [`${id}/line`],
		right: ["answer"],
		wrong: Array.from({ length: 5 }, (_, i) => `wrong:${i}`),
		...fields,
	};
};

export const storeFixture = () => {
	const values = new Map();
	const reads = [];
	const writes = [];
	return {
		reads,
		writes,
		get length() {
			return values.size;
		},
		key: (i) => [...values.keys()][i],
		getItem(k) {
			reads.push(k);
			return values.get(k) ?? null;
		},
		setItem(k, value) {
			writes.push(k);
			values.set(k, value);
		},
		removeItem(k) {
			writes.push(k);
			values.delete(k);
		},
	};
};

export const makeSeats = (size) => {
	return Array.from({ length: size }, (_, index) => ({
		id: `seat-${index}`,
		slots: [index],
		animals: [["fox", "hare", "owl", "bear"][index]],
	}));
};

export const pickSeededAction = (actions, table, random) => {
	const playable = actions.filter(
		(action) => !COVERS.has(action.type) && action.type !== "clock",
	);
	if (!playable.length || (table.answerLeftMs > 0 && random() < 0.08)) {
		return actions.find((action) => action.type === "clock");
	}
	const progress = playable.filter((action) =>
		["confirm"].includes(action.type),
	);
	const choices = progress.length && random() < 0.75 ? progress : playable;
	return choices[Math.floor(random() * choices.length)];
};

export const buildCheckpointStore = ({ validate, exclusive, ...options }) => {
	const keeper = buildStore({
		readClock: () => 0,
		origin: {
			navigator: {
				locks: {
					request: (_name, operation) =>
						exclusive ? exclusive(operation) : operation(),
				},
			},
		},
		...options,
	});
	return validate
		? {
				...keeper,
				loadPlayCheckpoint: (check = validate, expected) =>
					keeper.loadPlayCheckpoint(check, expected),
			}
		: keeper;
};

export const assertStoredCheckpoint = (store, key, table) => {
	assert.deepEqual(
		JSON.parse(store.getItem(key)),
		buildStoredCheckpoint({ ...table, runningSince: null }),
	);
};

export const parseCheckpointTable = (text) => {
	const { savedAt: _savedAt, ...table } = JSON.parse(text);
	return table;
};

// A stored checkpoint consists of the snapshot and the pointer published after it.
export const storeSnapshot = (store, snapshot, game = snapshot.game) => {
	const key = findCheckpointKey(game);
	store.setItem(
		key,
		typeof snapshot === "string"
			? snapshot
			: JSON.stringify(buildStoredCheckpoint(snapshot)),
	);
	store.setItem("cloudforest.current-table-key", key);
	return key;
};

export const storedSnapshot = (store) => {
	const key = store.getItem("cloudforest.current-table-key");
	if (key === null) return null;
	return parseCheckpointTable(store.getItem(key));
};

const buildStoredCheckpoint = (table) => ({ ...table, savedAt: 0 });

export const readFixtureGameRules = (gameId) => {
	const {
		id: _id,
		dataGame: _dataGame,
		fingerprint: _fingerprint,
		enabled: _enabled,
		...rule
	} = effectiveRuleBook.games[gameId];
	return Object.freeze(rule);
};
