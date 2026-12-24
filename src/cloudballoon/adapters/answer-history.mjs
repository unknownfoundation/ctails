// Each tab reads the last completed write before appending its own answer.
import { ANSWER_HISTORY_VERSION } from "../consts/answer-history.mjs";
import { resolveStoredProgressRecord } from "../../shared/adapters/resolve-stored-progress-record.mjs";
import {
	retainAnsweredIds,
	migrateAnsweredIds,
} from "../engine/answer-history-migration.mjs";

const ANSWERED_PROGRESS_KEY_PREFIX = "cloudballoon.answered.";
const PREVIOUS_VERSION = 1;

export function createAnswerHistory({
	areas,
	fingerprint,
	store,
	notice,
	unavailable,
}) {
	const current = new Map(
		Object.entries(areas).map(([area, ids]) => [area, new Set(ids)]),
	);
	const memory = new Map();
	const format = {
		version: ANSWER_HISTORY_VERSION,
		previousVersion: PREVIOUS_VERSION,
		fingerprint,
		valid: (record) =>
			Array.isArray(record.ids) &&
			record.ids.every((id) => typeof id === "string"),
	};
	let isDurable = true,
		hasReportedLoss = false;

	function access(operation) {
		if (!isDurable) return;
		try {
			return operation();
		} catch (error) {
			if (
				!["Error", "SecurityError", "QuotaExceededError"].includes(error.name)
			)
				throw error;
			isDurable = false;
			unavailable?.();
		}
	}

	function readStoredAreas() {
		const saved = new Set(current.keys());
		const length = access(() => store.length);
		for (let index = 0; index < length && isDurable; index++) {
			const key = access(() => store.key(index));
			if (key?.startsWith(ANSWERED_PROGRESS_KEY_PREFIX))
				saved.add(key.slice(ANSWERED_PROGRESS_KEY_PREFIX.length));
		}
		return saved;
	}

	function clearProgress() {
		memory.clear();
		for (const area of readStoredAreas())
			access(() => store.removeItem(ANSWERED_PROGRESS_KEY_PREFIX + area));
		if (isDurable && !hasReportedLoss) {
			hasReportedLoss = true;
			notice?.();
		}
	}

	function write(area, ids) {
		const value = JSON.stringify({
			v: ANSWER_HISTORY_VERSION,
			fingerprint,
			ids,
		});
		access(() => store.setItem(ANSWERED_PROGRESS_KEY_PREFIX + area, value));
	}

	function compare(area) {
		const raw = access(() =>
			store.getItem(ANSWERED_PROGRESS_KEY_PREFIX + area),
		);
		return isDurable ? resolveStoredProgressRecord(raw, format) : null;
	}

	function keep(area, ids) {
		memory.set(area, retainAnsweredIds(ids, current.get(area)));
	}

	function refresh() {
		const moved = new Set(),
			previous = new Set();
		for (const area of readStoredAreas()) {
			const progress = compare(area);
			if (!progress) return;
			if (progress.state === "missing") {
				memory.delete(area);
				continue;
			}
			if (!progress.record) {
				clearProgress();
				return;
			}
			if (progress.state === "changed") {
				previous.add(area);
				for (const id of progress.record.ids) moved.add(id);
			}
			if (current.has(area)) {
				// A v1 writer cannot read v2. This tab can recover the ids it has in memory.
				const retained =
					progress.state === "changed" ? (memory.get(area) ?? []) : [];
				keep(area, [...retained, ...progress.record.ids]);
			}
		}
		// Read every old group before a write can remove the only copy of a surviving answer.
		for (const [area, available] of current) {
			const ids = migrateAnsweredIds(
				available,
				memory.get(area),
				moved,
				previous.has(area),
			);
			if (ids) {
				memory.set(area, ids);
				write(area, ids);
			}
		}
		for (const area of previous)
			if (!current.has(area))
				access(() => store.removeItem(ANSWERED_PROGRESS_KEY_PREFIX + area));
	}

	function readAnsweredIds(area) {
		if (!current.has(area)) throw new Error("Unknown answered area " + area);
		const progress = compare(area);
		if (progress?.state === "changed") refresh();
		else if (progress?.state === "missing") memory.delete(area);
		else if (progress?.record) keep(area, progress.record.ids);
		else if (progress) clearProgress();
		return [...(memory.get(area) ?? [])];
	}

	function add(area, id) {
		if (!current.get(area)?.has(id))
			throw new Error("Unknown question " + id + " in " + area);
		const ids = readAnsweredIds(area).filter((previous) => previous !== id);
		ids.push(id);
		memory.set(area, ids);
		write(area, ids);
	}

	refresh();
	return { answered: readAnsweredIds, add, refresh };
}

export function browserAnswers({ catalogue, origin, notice, unavailable }) {
	// Access to localStorage itself can throw before a method is reached.
	const store = {
		get length() {
			return origin.localStorage.length;
		},
		key: (index) => origin.localStorage.key(index),
		getItem: (key) => origin.localStorage.getItem(key),
		setItem: (key, value) => origin.localStorage.setItem(key, value),
		removeItem: (key) => origin.localStorage.removeItem(key),
	};
	return createAnswerHistory({ ...catalogue, store, notice, unavailable });
}
