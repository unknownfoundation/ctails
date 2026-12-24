// Made records use distinct IDs, evidence and five source-ordered distractors.
import assert from "node:assert/strict";
import { buildCheckpointStore as buildStore } from "../../../src/cloudforest/adapters/checkpoint-store.mjs";
import { findCheckpointKey } from "../../../src/cloudforest/engine/checkpoint-keys.mjs";

const COVERS = new Set(["pause", "rules", "sleep", "hide"]);

export function card(id, fields = {}) {
	return {
		id,
		area: "one",
		service: "svc",
		topic: "topic",
		kind: "what",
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
}

export function storeFixture() {
	const values = new Map();
	const writes = [];
	return {
		writes,
		get length() {
			return values.size;
		},
		key: (i) => [...values.keys()][i],
		getItem: (k) => values.get(k) ?? null,
		setItem(k, value) {
			writes.push(k);
			values.set(k, value);
		},
		removeItem(k) {
			writes.push(k);
			values.delete(k);
		},
	};
}

export function makeSeats(size) {
	return Array.from({ length: size }, (_, index) => ({
		id: `seat-${index}`,
		slots: [index],
		animals: [["fox", "hare", "owl", "bear"][index]],
	}));
}

export function pickSeededAction(actions, table, random) {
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
}

export const buildCheckpointStore = (options) =>
	buildStore({ readClock: () => 0, ...options });

export function assertStoredCheckpoint(store, key, table) {
	assert.deepEqual(
		JSON.parse(store.getItem(key)),
		buildStoredCheckpoint({ ...table, runningSince: null }),
	);
}

export function parseCheckpointTable(text) {
	const { savedAt: _savedAt, ...table } = JSON.parse(text);
	return table;
}

// A stored checkpoint consists of the snapshot and the pointer published after it.
export function storeSnapshot(store, snapshot, game = snapshot.game) {
	const key = findCheckpointKey(game);
	store.setItem(
		key,
		typeof snapshot === "string"
			? snapshot
			: JSON.stringify(buildStoredCheckpoint(snapshot)),
	);
	store.setItem("cloudforest.current-table-key", key);
	return key;
}

export function storedSnapshot(store) {
	const key = store.getItem("cloudforest.current-table-key");
	if (key === null) return null;
	return parseCheckpointTable(store.getItem(key));
}

const buildStoredCheckpoint = (table) => ({ ...table, savedAt: 0 });
