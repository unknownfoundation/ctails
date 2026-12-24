import { it } from "node:test";
import assert from "node:assert/strict";
import {
	pool,
	question,
} from "../../../../../fixtures/cloudballoon/quiz-fixtures.mjs";
import {
	subject,
	ids,
	areasOf,
	draw,
	sorted,
} from "../../../../../fixtures/cloudballoon/draw-questions-fixture.mjs";

export const registerQuestionBackfillCases = () => {
	it("Group use, busiest constituent service, key and ID break equal-band ties", async () => {
		const { drawQuestions } = await subject();
		const area = pool("A", 0);
		area.questions = [
			question("a", { group: "g1", services: ["x", "y"] }),
			question("b", { group: "g1", services: [] }),
			question("c", { group: "g2", services: ["z", "y"] }),
			question("d", { group: "g2", services: ["x"] }),
			question("e", { group: "g2", services: [] }),
			question("f", { group: "g2", services: [] }),
		].reverse();
		const pick = () =>
			sorted(
				ids(
					draw({
						drawQuestions,
						areas: [area],
						length: 2,
						options: { scope: "all", random: () => 0 },
					}),
				),
			);
		assert.deepEqual(pick(), ["a", "e"]);
		area.questions.find((q) => q.id === "e").services = ["y"];
		assert.deepEqual(pick(), ["a", "f"]);
		const keys = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0];
		assert.deepEqual(
			ids(
				draw({
					drawQuestions,
					areas: [area],
					length: 1,
					options: {
						scope: "all",
						random: () => keys.shift() ?? 0,
					},
				}),
			),
			["f"],
		);
	});

	it("A fresh Start reports exactly the exhausted contributing areas once", async () => {
		const { drawQuestions } = await subject();
		const areas = areasOf([2, 2, 0]);
		const histories = { A: ["A/000", "A/001"], B: ["B/001"] };
		const before = structuredClone(histories);
		assert.deepEqual(
			draw({ drawQuestions, areas, length: 2, options: { histories } })
				.areasRestarted,
			["A"],
		);
		assert.deepEqual(histories, before);
		histories.B.push("B/000");
		assert.deepEqual(
			draw({ drawQuestions, areas, length: 1, options: { histories } })
				.areasRestarted,
			["A", "B"],
		);
		assert.deepEqual(
			draw({
				drawQuestions,
				areas,
				length: 1,
				options: { scope: "B", histories },
			}).areasRestarted,
			["B"],
		);
		assert.deepEqual(
			draw({ drawQuestions, areas, length: 0, options: { histories } })
				.areasRestarted,
			[],
		);
		assert.deepEqual(
			draw({
				drawQuestions,
				areas: [pool("A", 1)],
				length: 1,
				options: { histories: { A: ["A/000"] } },
			}).areasRestarted,
			["A"],
		);
	});

	it("Growth supplies fresh IDs first, then local age fills equal shares", async () => {
		const { drawQuestions } = await subject();
		const areas = areasOf([6, 8]);
		const histories = Object.fromEntries(
			areas.map((a) => [
				a.id,
				a.questions
					.slice(0, 5)
					.map((q) => q.id)
					.reverse(),
			]),
		);
		for (const a of areas)
			for (const q of a.questions.slice(5)) q.group = "new";
		assert.deepEqual(
			sorted(
				ids(draw({ drawQuestions, areas, length: 8, options: { histories } })),
			),
			["A/002", "A/003", "A/004", "A/005", "B/004", "B/005", "B/006", "B/007"],
		);
	});

	it("Backfill breaks a tied final seat by area key, then takes the oldest confirmation", async () => {
		const { drawQuestions } = await subject();
		const areas = areasOf([3, 3]);
		const keys = [0.9, 0.1];
		const histories = { A: ["A/001", "A/000"], B: ["B/001", "B/000"] };
		assert.deepEqual(
			sorted(
				ids(
					draw({
						drawQuestions,
						areas,
						length: 3,
						options: {
							histories,
							random: () => keys.shift() ?? 0,
						},
					}),
				),
			),
			["A/002", "B/001", "B/002"],
		);
	});
};
