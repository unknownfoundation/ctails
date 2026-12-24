// Saved answer history supplies IDs to the next question draw.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { drawQuestions } from "../../../src/cloudballoon/features/quiz/engine/draw-questions.mjs";
import { answerHistoryOf as answers } from "../../fixtures/cloudballoon/quiz-fixtures.mjs";

const answerKey = "cloudballoon.answered.storage";

const ids = ["oldest", "newest"];

const questions = ids.map((id) => ({
	id,
	band: "low",
	difficulty: "recognise",
	services: [],
	choices: [],
}));

describe("Quiz answer history", () => {
	it("an exhausted quiz draws again, keeps right IDs", () => {
		const values = new Map();
		const store = {
			getItem: (key) => values.get(key) ?? null,
			setItem: (key, value) => values.set(key, value),
		};
		const history = answers({
			store,
			fingerprint: "fixture",
			areas: { storage: ids },
		});
		for (const id of ids) {
			history.saveAnsweredId("storage", id);
		}
		const draw = drawQuestions({
			areas: [{ id: "storage", questions }],
			scope: "storage",
			length: 2,
			previous: [],
			histories: { storage: history.readAnsweredIds("storage") },
			random: () => 0,
		});
		assert.deepEqual(
			new Set(draw.questions.map((question) => question.id)),
			new Set(ids),
		);
		assert.deepEqual(JSON.parse(values.get(answerKey)).ids, ids);
	});
});
