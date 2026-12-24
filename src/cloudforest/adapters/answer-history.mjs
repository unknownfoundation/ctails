// Keep each area's admitted answers in order and discard entries outside its admitted set.
import { readStoredProgress } from "../../shared/adapters/read-stored-progress.mjs";

export const ANSWER_HISTORY_VERSION = 1;

const ANSWER_PREFIX = "cloudforest.answered.";

const requireAnswerArea = (areas, area) => {
	if (!areas.has(area)) throw new Error(`Unknown answer area ${area}`);
	return areas.get(area);
};

export const buildAnswerHistory = ({ areas, store, origin, notice }) => {
	const current = new Map(
		Object.entries(areas).map(([area, ids]) => [area, new Set(ids)]),
	);
	const memory = new Map();
	let keepsAnswers = true;

	const readStorage = () => store ?? origin.localStorage;
	const writeAnswerStorageFailure = () => {
		keepsAnswers = false;
		notice?.();
	};

	const buildAnsweredIds = (area) => {
		const admitted = requireAnswerArea(current, area);
		if (keepsAnswers) {
			try {
				const storage = readStorage();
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
			} catch {
				writeAnswerStorageFailure();
			}
		}
		return [...(memory.get(area) ?? [])];
	};

	const saveAnsweredId = (area, id) => {
		const ids = buildAnsweredIds(area);
		if (ids.includes(id)) return;
		ids.push(id);
		memory.set(area, ids);
		if (keepsAnswers) {
			try {
				readStorage().setItem(
					ANSWER_PREFIX + area,
					JSON.stringify({ v: ANSWER_HISTORY_VERSION, ids }),
				);
			} catch {
				writeAnswerStorageFailure();
			}
		}
	};

	const buildAreaAnswerCounts = (area) => {
		const total = requireAnswerArea(current, area).size;
		return { total, left: total - buildAnsweredIds(area).length };
	};

	return {
		buildAnsweredIds,
		saveAnsweredId,
		buildAreaAnswerCounts,
		histories: (selected) =>
			Object.fromEntries(
				selected.map((area) => [area, buildAnsweredIds(area)]),
			),
	};
};
