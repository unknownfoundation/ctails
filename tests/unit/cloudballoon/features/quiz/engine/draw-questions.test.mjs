// Layered samples, equal shares, age and repeatability on made records.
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
	stratifiedArea,
} from "../../../../../fixtures/cloudballoon/draw-questions-fixture.mjs";
import { registerQuestionBackfillCases } from "./register-question-backfill-cases.mjs";

it("a new sitting draws unseen questions before repeating the previous sitting", async () => {
	const { drawQuestions } = await subject();
	const area = pool("A", 4);
	const previous = ["A/000", "A/001"];
	const result = draw({
		drawQuestions,
		areas: [area],
		length: 2,
		options: {
			previous,
			random: () => 0,
		},
	});
	assert.deepEqual(sorted(ids(result)), ["A/002", "A/003"]);
});

it("a new sitting can still fill its length when the preceding one used the entire pool", async () => {
	const { drawQuestions } = await subject();
	const area = pool("A", 2);
	const result = draw({
		drawQuestions,
		areas: [area],
		length: 2,
		options: {
			previous: ["A/000", "A/001"],
		},
	});
	assert.deepEqual(sorted(ids(result)), ["A/000", "A/001"]);
});

it("All areas exhausts older confirmations across areas before repeating the last sitting", async () => {
	const { drawQuestions } = await subject();
	const areas = areasOf([1, 3]);
	const previous = ["A/000", "B/000"];
	const histories = { A: ["A/000"], B: ["B/001", "B/002"] };
	const options = { previous, histories, random: () => 0 };
	assert.deepEqual(
		sorted(ids(draw({ drawQuestions, areas, length: 2, options }))),
		["B/001", "B/002"],
	);
	assert.deepEqual(
		sorted(ids(draw({ drawQuestions, areas, length: 3, options }))),
		["A/000", "B/001", "B/002"],
	);
	assert.deepEqual(
		sorted(ids(draw({ drawQuestions, areas, length: 4, options }))),
		["A/000", "B/000", "B/001", "B/002"],
	);
});

it("A random stride samples the sorted strata, including tied keys", async () => {
	const { drawQuestions } = await subject();
	const changes = [
		{ band: "low" },
		{ band: "middle" },
		{ band: "court" },
		{ band: "ace", difficulty: "recognise" },
		{ band: "ace", difficulty: "explain", groupPosition: 0 },
		{ band: "ace", difficulty: "explain", services: [] },
		{ band: "ace", difficulty: "explain", services: ["a"] },
		{ band: "ace", difficulty: "explain", services: ["s"] },
		{ band: "ace", difficulty: "explain", services: ["s"] },
		{ band: "ace", difficulty: "explain", services: ["z"] },
	];
	const area = pool("A", 0);
	const records = changes.map((c, i) => question(`q${9 - i}`, c));
	[records[7].id, records[8].id] = [records[8].id, records[7].id];
	area.questions = [...records].reverse();
	const sampled = (n, u) =>
		sorted(
			ids(
				draw({
					drawQuestions,
					areas: [area],
					length: n,
					options: { random: () => u },
				}),
			),
		);
	assert.deepEqual(
		sampled(4, 0.6),
		sorted([1, 4, 6, 9].map((i) => records[i].id)),
	);
	for (let i = 0; i < 10; i++)
		assert.deepEqual(sampled(1, (i + 0.5) / 10), [records[i].id]);
	const forty = pool("A", 40);
	assert.deepEqual(
		sorted(
			ids(
				draw({
					drawQuestions,
					areas: [forty],
					length: 20,
					options: { random: () => 0.25 },
				}),
			),
		),
		forty.questions.filter((_, i) => i % 2 === 0).map((q) => q.id),
	);
	assert.deepEqual(
		ids(draw({ drawQuestions, areas: [area], length: 10 })).sort(),
		sorted(records.map((q) => q.id)),
	);
	assert.deepEqual(
		draw({ drawQuestions, areas: [area], length: 10 }).areasRestarted,
		[],
	);
	const keyed = pool("A", 2);
	const stream = [0.8, 0.2, 0];
	assert.deepEqual(
		ids(
			draw({
				drawQuestions,
				areas: [keyed],
				length: 1,
				options: { random: () => stream.shift() ?? 0 },
			}),
		),
		["A/001"],
	);
});

it("A seeded area draw stays within two questions per band and four per group", async () => {
	const { drawQuestions } = await subject();
	const area = stratifiedArea("storage", [23, 100, 76, 0]);
	for (const seed of [0, 1, 399]) {
		const { questions } = draw({
			drawQuestions,
			areas: [area],
			length: 20,
			options: { seed },
		});
		for (const [field, bound] of [
			["band", 2],
			["group", 4],
		]) {
			for (const key of new Set(
				area.questions.map((currentQuestion) => currentQuestion[field]),
			)) {
				const count = (records) =>
					records.filter((currentQuestion) => currentQuestion[field] === key)
						.length;
				const expected = (20 * count(area.questions)) / area.questions.length;
				assert.ok(
					Math.abs(count(questions) - expected) <= bound,
					`${seed} / ${field} / ${key}`,
				);
			}
		}
	}
});

it("A draw from a one-band, one-group catalogue stays in that stratum", async () => {
	const { drawQuestions } = await subject();
	const result = draw({ drawQuestions, areas: [pool("one", 20)], length: 20 });
	assert.equal(result.questions.length, 20);
	assert.ok(
		result.questions.every(
			(currentQuestion) =>
				currentQuestion.band === "middle" && currentQuestion.group === "g",
		),
	);
});

it("Ten unequal areas each fill their share without repeats, including when their histories restart", async () => {
	const { drawQuestions } = await subject();
	const areas = [
		[2, 1, 3, 1],
		[0, 2, 2, 1],
		[3, 5, 4, 0],
		[2, 2, 1, 2],
		[1, 1, 3, 0],
		[1, 2, 1, 1],
		[2, 1, 4, 1],
		[1, 1, 2, 1],
		[2, 3, 1, 1],
		[3, 1, 2, 1],
	].map((sizes, index) => stratifiedArea(`area-${index}`, sizes));
	for (const restart of [false, true]) {
		const catalogue = new Map(
			areas.map((area) => [
				area.id,
				new Set(area.questions.map((currentQuestion) => currentQuestion.id)),
			]),
		);
		const histories = restart
			? Object.fromEntries(
					[...catalogue].map(([area, areaIds]) => [area, [...areaIds]]),
				)
			: {};
		const result = draw({
			drawQuestions,
			areas,
			length: 20,
			options: { histories, seed: 17 },
		});
		assert.equal(result.questions.length, 20);
		assert.equal(new Set(ids(result)).size, 20);
		const counts = new Map(areas.map((area) => [area.id, 0]));
		for (const { area, id } of result.questions) {
			assert.ok(
				catalogue.get(area)?.has(id),
				`question belongs to its contributing area: ${id}`,
			);
			counts.set(area, counts.get(area) + 1);
		}
		assert.deepEqual([...counts.values()], Array(10).fill(2));
		assert.deepEqual(
			result.areasRestarted,
			restart ? areas.map((area) => area.id) : [],
		);
	}
});

it("Take fresh IDs first and fill from the oldest confirmations", async () => {
	const { drawQuestions } = await subject();
	const area = pool("A", 85);
	const all = area.questions.map((q) => q.id);
	const sample = (history) =>
		ids(
			draw({
				drawQuestions,
				areas: [area],
				length: 20,
				options: { histories: { A: history } },
			}),
		);
	assert.ok(sample(all.slice(0, 60)).every((id) => all.indexOf(id) >= 60));
	area.questions.splice(68);
	assert.deepEqual(
		sorted(sample(all.slice(0, 60))),
		sorted([...all.slice(60, 68), ...all.slice(0, 12)]),
	);
	area.questions = ["a", "b", "c", "z"].map((id) => question(id));
	assert.deepEqual(
		sorted(
			ids(
				draw({
					drawQuestions,
					areas: [area],
					length: 3,
					options: { histories: { A: ["a", "b", "c"] } },
				}),
			),
		),
		["a", "b", "z"],
	);
});

it("Equal shares distribute the remainder and shortages in area-key order", async () => {
	const { drawQuestions } = await subject();
	function counts(capacities, n) {
		const areas = areasOf(capacities);
		const keys = areas.map((_, i) => (areas.length - i) / (areas.length + 1));
		const result = draw({
			drawQuestions,
			areas,
			length: n,
			options: {
				random: () => keys.shift() ?? 0,
			},
		});
		return areas.map(
			(a) => result.questions.filter((q) => q.area === a.id).length,
		);
	}
	assert.deepEqual(counts(Array(10).fill(9), 20), Array(10).fill(2));
	assert.deepEqual(counts(Array(10).fill(9), 25), [
		...Array(5).fill(2),
		...Array(5).fill(3),
	]);
	assert.deepEqual(counts(Array(25).fill(2), 20), [
		...Array(5).fill(0),
		...Array(20).fill(1),
	]);
	assert.deepEqual(counts([1, 10, 10], 9), [1, 4, 4]);
	assert.deepEqual(
		ids(
			draw({
				drawQuestions,
				areas: areasOf([3, 3]),
				length: 1,
				options: { random: () => 0 },
			}),
		),
		["A/000"],
	);
});

it("fills unequal area shares without repeating a question when two areas exhaust", async () => {
	const { drawQuestions } = await subject();
	const priorities = [0.9, 0.8, 0.1];
	const uneven = draw({
		drawQuestions,
		areas: areasOf([1, 2, 7]),
		length: 7,
		options: {
			random: () => priorities.shift() ?? 0,
		},
	});
	assert.deepEqual(
		uneven.questions.reduce(
			(totals, currentQuestion) => {
				totals[currentQuestion.area]++;
				return totals;
			},
			{ A: 0, B: 0, C: 0 },
		),
		{ A: 1, B: 2, C: 4 },
	);
	assert.equal(new Set(ids(uneven)).size, 7);
});

it("a draw from an exhausted area restarts only that area when another pool is available", async () => {
	const { drawQuestions } = await subject();
	const histories = {
		storage: ["storage/001", "storage/000"],
		compute: ["compute/001", "compute/000"],
	};
	const result = drawQuestions({
		areas: [pool("storage", 2), pool("compute", 3)],
		scope: "storage",
		length: 2,
		histories,
		random: () => 0,
	});
	assert.deepEqual(result.areasRestarted, ["storage"]);
	assert.deepEqual(sorted(ids(result)), ["storage/000", "storage/001"]);
});

it("A second area fills the global band deficit even when low is available", async () => {
	const { drawQuestions } = await subject();
	const areas = areasOf([2, 2]);
	for (const a of areas) {
		a.questions[0].band = "court";
		a.questions[1].band = "low";
	}
	assert.deepEqual(
		sorted(
			ids(
				draw({ drawQuestions, areas, length: 2, options: { random: () => 0 } }),
			),
		),
		["A/001", "B/000"],
	);
	const areaKeys = [0.9, 0.1];
	assert.deepEqual(
		sorted(
			ids(
				draw({
					drawQuestions,
					areas,
					length: 2,
					options: {
						random: () => areaKeys.shift() ?? 0,
					},
				}),
			),
		),
		["A/001", "B/000"],
	);
	const partlyAnswered = pool("A", 4);
	partlyAnswered.questions.forEach((currentQuestion, index) => {
		currentQuestion.band = index ? "court" : "low";
	});
	assert.deepEqual(
		ids(
			draw({
				drawQuestions,
				areas: [partlyAnswered],
				length: 1,
				options: {
					scope: "all",
					histories: { A: ["A/002", "A/003"] },
					random: () => 0,
				},
			}),
		),
		["A/001"],
	);
	const uneven = pool("A", 4);
	uneven.questions.forEach((q, i) => {
		q.band = i === 0 ? "court" : "low";
	});
	assert.deepEqual(
		sorted(
			ids(
				draw({
					drawQuestions,
					areas: [uneven],
					length: 2,
					options: { scope: "all", random: () => 0 },
				}),
			),
		),
		["A/001", "A/002"],
	);
	uneven.questions.forEach((q, i) => {
		q.band = i === 0 ? "low" : "court";
	});
	assert.deepEqual(
		ids(
			draw({
				drawQuestions,
				areas: [uneven],
				length: 1,
				options: { scope: "all", random: () => 0 },
			}),
		),
		["A/001"],
	);
	const closeKeys = [0.5, 0.1, 0.2, 0.3, 0.4];
	assert.deepEqual(
		ids(
			draw({
				drawQuestions,
				areas: [pool("A", 4)],
				length: 1,
				options: {
					scope: "all",
					random: () => closeKeys.shift() ?? 0,
				},
			}),
		),
		["A/000"],
	);
});

registerQuestionBackfillCases();

it("Each choice shuffle consumes the stream in play order", async () => {
	const { drawQuestions } = await subject();
	const stream = [0, 0, 0, 0, 0.99, 0.99, 0, 0];
	const result = draw({
		drawQuestions,
		areas: [pool("A", 2)],
		length: 2,
		options: {
			random: () => stream.shift(),
		},
	});
	assert.deepEqual(ids(result), ["A/001", "A/000"]);
	assert.deepEqual(result.choiceOrders, {
		"A/001": ["a", "b", "c"],
		"A/000": ["b", "c", "a"],
	});
	assert.equal(stream.length, 0);
});

it("An unrecognised band or difficulty names the offending value even for one candidate", async () => {
	const { drawQuestions } = await subject();
	for (const scope of ["all", "A"])
		for (const field of ["band", "difficulty"]) {
			const area = pool("A", 1);
			area.questions[0][field] = `unknown-${field}`;
			assert.throws(
				() =>
					draw({ drawQuestions, areas: [area], length: 1, options: { scope } }),
				new RegExp(`unknown-${field}`),
			);
		}
});

it("The draw consumes the supplied seed factory", async () => {
	const { drawQuestions } = await subject();
	const seeds = [];
	draw({
		drawQuestions,
		areas: [pool("A", 1)],
		length: 1,
		options: {
			seeded(value) {
				seeds.push(value);
				return () => 0;
			},
		},
	});
	assert.deepEqual(seeds, [0]);
});
