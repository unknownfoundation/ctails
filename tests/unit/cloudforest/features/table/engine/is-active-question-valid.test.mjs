import assert from "node:assert/strict";
import { it } from "node:test";
import { isActiveQuestionValid } from "../../../../../../src/cloudforest/features/table/engine/is-active-question-valid.mjs";

it("a selected answer must belong to the presented choices", () => {
	const question = {
		id: "card",
		mode: "pick",
		revealed: false,
		judged: false,
		choices: ["right", "wrong"],
		picks: ["right"],
		required: 1,
	};
	const table = { way: "pick", answerLeftMs: 1000, results: [] };
	const checks = {
		requireCard: () => ({ right: ["right"] }),
		isUniqueList: (values) =>
			Array.isArray(values) && new Set(values).size === values.length,
	};
	assert.equal(isActiveQuestionValid(table, question, checks), true);
	assert.equal(
		isActiveQuestionValid(table, { ...question, picks: ["absent"] }, checks),
		false,
	);
});
