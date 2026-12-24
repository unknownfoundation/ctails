import assert from "node:assert/strict";
import { it } from "node:test";
import { pool } from "../../../fixtures.mjs";

export function registerRecentDrawCases({
	areasOf,
	draw,
	ids,
	sorted,
	subject,
}) {
	it("a new sitting draws unseen questions before repeating the previous sitting", async () => {
		const { drawQuestions } = await subject();
		const area = pool("A", 4);
		const previous = ["A/000", "A/001"];
		const result = draw(drawQuestions, [area], 2, {
			previous,
			random: () => 0,
		});
		assert.deepEqual(sorted(ids(result)), ["A/002", "A/003"]);
	});

	it("a new sitting can still fill its length when the preceding one used the entire pool", async () => {
		const { drawQuestions } = await subject();
		const area = pool("A", 2);
		const result = draw(drawQuestions, [area], 2, {
			previous: ["A/000", "A/001"],
		});
		assert.deepEqual(sorted(ids(result)), ["A/000", "A/001"]);
	});

	it("All areas exhausts older confirmations across areas before repeating the last sitting", async () => {
		const { drawQuestions } = await subject();
		const areas = areasOf([1, 3]);
		const previous = ["A/000", "B/000"];
		const histories = { A: ["A/000"], B: ["B/001", "B/002"] };
		const options = { previous, histories, random: () => 0 };
		assert.deepEqual(sorted(ids(draw(drawQuestions, areas, 2, options))), [
			"B/001",
			"B/002",
		]);
		assert.deepEqual(sorted(ids(draw(drawQuestions, areas, 3, options))), [
			"A/000",
			"B/001",
			"B/002",
		]);
		assert.deepEqual(sorted(ids(draw(drawQuestions, areas, 4, options))), [
			"A/000",
			"B/000",
			"B/001",
			"B/002",
		]);
	});
}
