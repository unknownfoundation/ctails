// Made records for the draw, sitting and persistence contracts.
import { buildBrowserAnswerHistory } from "../../../src/cloudballoon/adapters/answer-history.mjs";

export const rules = {
	length: [20, 40, 60],
	time: { options: [30, 60, 120], chosen: 30 },
	climb: { right: 1, miss: -1, floor: 0 },
	signals: [
		{ signal: "10", at: 10, figure: 10, word: "timer.tenSecondsLeft" },
		{ signal: "30", at: 30, figure: 30, word: "timer.thirtySecondsLeft" },
		{ signal: "60", at: 60, figure: 1, word: "timer.oneMinuteLeft" },
	],
};

// The offered minute options with the first option as a fixture default.
export const offeredRules = {
	...rules,
	time: { options: [60, 120, 180], chosen: 60 },
};

export const question = (id, changes = {}) => {
	return {
		id,
		area: "A",
		group: "g",
		groupPosition: 1,
		services: ["s"],
		band: "middle",
		difficulty: "recognise",
		family: "setting",
		choice_kind: "sentence-answers",
		situation: "A situation",
		ask: "Which?",
		rests_on: [],
		thread: [],
		choices: ["a", "b", "c"].map((key) => ({
			id: key,
			subject: key,
			text: key,
			is_right: key === "c",
			statement: null,
			difference: null,
			facts: [],
		})),
		...changes,
	};
};

export const pool = (area, count) => {
	return {
		id: area,
		questions: Array.from({ length: count }, (_, i) =>
			question(`${area}/${String(i).padStart(3, "0")}`, { area }),
		),
	};
};

export const storeOf = (entries = {}) => {
	const data = new Map(Object.entries(entries));
	return {
		data,
		get length() {
			return data.size;
		},
		key(i) {
			return [...data.keys()][i];
		},
		getItem(key) {
			return data.get(key) ?? null;
		},
		setItem(key, value) {
			data.set(key, value);
		},
		removeItem(key) {
			data.delete(key);
		},
	};
};

export const answerHistoryOf = ({
	areas,
	fingerprint,
	store,
	notice = () => undefined,
	unavailable = () => undefined,
}) =>
	buildBrowserAnswerHistory({
		catalogue: { areas, fingerprint },
		origin: { localStorage: store },
		notice,
		unavailable,
	});
