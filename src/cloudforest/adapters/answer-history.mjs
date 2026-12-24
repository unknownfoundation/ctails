// Keep each area's admitted answers in order and discard entries outside its admitted set.
import { readStoredProgress } from "../../shared/adapters/read-stored-progress.mjs";
const ANSWER_HISTORY_VERSION = 1;
const ANSWER_PREFIX = "cloudforest.answered.";

export function buildAnswerHistory({ areas, store, origin, notice }) {
	const current = new Map(
		Object.entries(areas).map(([area, ids]) => [area, new Set(ids)]),
	);
	const memory = new Map();
	let keepsAnswers = true;

	function runStorageOperation(operation) {
		if (!keepsAnswers) return;
		try {
			operation(store ?? origin.localStorage);
		} catch {
			keepsAnswers = false;
			notice?.();
		}
	}

	function requireArea(area) {
		if (!current.has(area)) throw new Error("Unknown answer area " + area);
		return current.get(area);
	}

	function buildAnsweredIds(area) {
		const admitted = requireArea(area);
		runStorageOperation((storage) => {
			const key = ANSWER_PREFIX + area;
			const progress = readStoredProgress({
				store: storage,
				key,
				version: ANSWER_HISTORY_VERSION,
				valid: (record) =>
					Array.isArray(record.ids) &&
					record.ids.every((id) => typeof id === "string"),
			});
			if (progress.state !== "missing" && progress.state !== "current")
				storage.removeItem(key);
			const ids = progress.record?.ids ?? [];
			memory.set(area, [...new Set(ids.filter((id) => admitted.has(id)))]);
		});
		return [...(memory.get(area) ?? [])];
	}

	function saveAnsweredId(area, id) {
		if (!requireArea(area).has(id))
			throw new Error("Unknown answer " + id + " in " + area);
		const ids = buildAnsweredIds(area);
		if (ids.includes(id)) return;
		ids.push(id);
		memory.set(area, ids);
		runStorageOperation((storage) =>
			storage.setItem(
				ANSWER_PREFIX + area,
				JSON.stringify({ v: ANSWER_HISTORY_VERSION, ids }),
			),
		);
	}

	function buildAreaAnswerCounts(area) {
		const total = requireArea(area).size;
		return { total, left: total - buildAnsweredIds(area).length };
	}

	return {
		buildAnsweredIds,
		saveAnsweredId,
		buildAreaAnswerCounts,
		histories: (selected) =>
			Object.fromEntries(
				selected.map((area) => [area, buildAnsweredIds(area)]),
			),
	};
}
