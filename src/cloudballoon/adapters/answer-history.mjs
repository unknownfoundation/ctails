// Each tab reads the last completed write before appending its own answer.
import { ANSWER_HISTORY_VERSION } from "../consts/answer-history.mjs";
import { resolveStoredProgressRecord } from "../../shared/adapters/resolve-stored-progress-record.mjs";
import {
	selectRetainedAnsweredIds,
	buildMigratedAnsweredIds,
} from "./answer-history-migration.mjs";

const ANSWERED_PROGRESS_KEY_PREFIX = "cloudballoon.answered.";
const PREVIOUS_VERSION = 1;

export function buildAnswerHistory({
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

	function runStoreOperation(operation) {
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
		const length = runStoreOperation(() => store.length);
		for (let index = 0; index < length && isDurable; index++) {
			const key = runStoreOperation(() => store.key(index));
			if (key?.startsWith(ANSWERED_PROGRESS_KEY_PREFIX))
				saved.add(key.slice(ANSWERED_PROGRESS_KEY_PREFIX.length));
		}
		return saved;
	}

	function clearAreaProgress(area) {
		memory.delete(area);
		runStoreOperation(() =>
			store.removeItem(ANSWERED_PROGRESS_KEY_PREFIX + area),
		);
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
		runStoreOperation(() =>
			store.setItem(ANSWERED_PROGRESS_KEY_PREFIX + area, value),
		);
	}

	function readAreaProgress(area) {
		const raw = runStoreOperation(() =>
			store.getItem(ANSWERED_PROGRESS_KEY_PREFIX + area),
		);
		return isDurable ? resolveStoredProgressRecord(raw, format) : null;
	}

	function saveMemoryProgress(area, ids) {
		memory.set(area, selectRetainedAnsweredIds(ids, current.get(area)));
	}

	function savePreviousAreaProgress(area, progress) {
		if (progress.state === "missing") {
			memory.delete(area);
			return;
		}
		if (!progress.record) {
			clearAreaProgress(area);
			return;
		}
		if (current.has(area)) {
			// A v1 writer cannot read v2. This tab can recover the ids it has in memory.
			const retained =
				progress.state === "changed" ? (memory.get(area) ?? []) : [];
			saveMemoryProgress(area, [...retained, ...progress.record.ids]);
		}
	}

	function clearRemovedAreaProgress(previous) {
		for (const area of previous)
			if (!current.has(area))
				runStoreOperation(() =>
					store.removeItem(ANSWERED_PROGRESS_KEY_PREFIX + area),
				);
	}

	function loadPreviousProgress() {
		const moved = new Set(),
			previous = new Set();
		for (const area of readStoredAreas()) {
			const progress = readAreaProgress(area);
			if (!progress) return;
			if (progress.state === "changed") {
				previous.add(area);
				for (const id of progress.record.ids) moved.add(id);
			}
			savePreviousAreaProgress(area, progress);
		}
		// Read every old group before a write can remove the only copy of a surviving answer.
		for (const [area, available] of current) {
			const ids = buildMigratedAnsweredIds({
				available,
				retained: memory.get(area),
				moved,
				hasPrevious: previous.has(area),
			});
			if (ids) {
				memory.set(area, ids);
				write(area, ids);
			}
		}
		clearRemovedAreaProgress(previous);
	}

	function readAnsweredIds(area) {
		if (!current.has(area)) throw new Error(`Unknown answered area ${area}`);
		const progress = readAreaProgress(area);
		if (progress?.state === "changed") loadPreviousProgress();
		else if (progress?.state === "missing") memory.delete(area);
		else if (progress?.record) saveMemoryProgress(area, progress.record.ids);
		else if (progress) clearAreaProgress(area);
		return [...(memory.get(area) ?? [])];
	}

	function saveAnsweredId(area, id) {
		if (!current.get(area)?.has(id))
			throw new Error(`Unknown question ${id} in ${area}`);
		const ids = readAnsweredIds(area).filter((previous) => previous !== id);
		ids.push(id);
		memory.set(area, ids);
		write(area, ids);
	}

	loadPreviousProgress();
	return {
		readAnsweredIds,
		saveAnsweredId,
		loadPreviousProgress,
	};
}

export function buildBrowserAnswerHistory({
	catalogue,
	origin,
	notice,
	unavailable,
}) {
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
	return buildAnswerHistory({ ...catalogue, store, notice, unavailable });
}
