// Layered samples, equal shares, age and repeatability on made records.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { pool, question } from "./fixtures.mjs";

import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";

const subject = () =>
	import("../../../src/cloudballoon/engine/draw-questions.mjs");
const ids = (result) => result.questions.map((q) => q.id);
const areasOf = (counts) =>
	counts.map((count, i) => pool(String.fromCharCode(65 + i), count));
function draw(drawQuestions, areas, length, options = {}) {
	return drawQuestions({
		areas,
		areaOrder: areas.map((area) => area.id),
		seeded: buildSeededRandom,
		scope: areas.length === 1 ? areas[0].id : "all",
		length,
		seed: 0,
		...options,
	});
}
const sorted = (values) => [...values].sort();
const bands = ["low", "middle", "court", "ace"];

function stratifiedArea(id, bandSizes) {
	const bandList = bandSizes.flatMap((count, index) =>
		Array(count).fill(bands[index]),
	);
	const area = pool(id, bandList.length);
	area.questions.forEach((record, index) => {
		record.band = bandList[index];
		record.difficulty = record.band === "court" ? "explain" : "recognise";
		record.groupPosition = index % 8 < 3 ? 1 : 2 + (index % 4);
		record.group = id + record.groupPosition;
		record.services = [id + (index % 8)];
	});
	return area;
}

describe("Drawing a sitting", () => {
	it("RR.03 a new sitting draws unseen questions before repeating the previous sitting", async () => {
		const { drawQuestions } = await subject();
		const area = pool("A", 4);
		const previous = ["A/000", "A/001"];
		const result = draw(drawQuestions, [area], 2, {
			previous,
			random: () => 0,
		});
		assert.deepEqual(sorted(ids(result)), ["A/002", "A/003"]);
	});

	it("RR.03 a new sitting can still fill its length when the preceding one used the entire pool", async () => {
		const { drawQuestions } = await subject();
		const area = pool("A", 2);
		const result = draw(drawQuestions, [area], 2, {
			previous: ["A/000", "A/001"],
		});
		assert.deepEqual(sorted(ids(result)), ["A/000", "A/001"]);
	});

	it("RR.03 All areas exhausts older confirmations across areas before repeating the last sitting", async () => {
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

	it("7. A random stride samples the sorted strata, including tied keys", async () => {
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
		const records = changes.map((c, i) => question("q" + (9 - i), c));
		[records[7].id, records[8].id] = [records[8].id, records[7].id];
		area.questions = [...records].reverse();
		const sampled = (n, u) =>
			sorted(ids(draw(drawQuestions, [area], n, { random: () => u })));
		assert.deepEqual(
			sampled(4, 0.6),
			sorted([1, 4, 6, 9].map((i) => records[i].id)),
		);
		for (let i = 0; i < 10; i++)
			assert.deepEqual(sampled(1, (i + 0.5) / 10), [records[i].id]);
		const forty = pool("A", 40);
		assert.deepEqual(
			sorted(ids(draw(drawQuestions, [forty], 20, { random: () => 0.25 }))),
			forty.questions.filter((_, i) => i % 2 === 0).map((q) => q.id),
		);
		assert.deepEqual(
			ids(draw(drawQuestions, [area], 10)).sort(),
			sorted(records.map((q) => q.id)),
		);
		assert.deepEqual(draw(drawQuestions, [area], 10).areasRestarted, []);
		const keyed = pool("A", 2);
		const stream = [0.8, 0.2, 0];
		assert.deepEqual(
			ids(
				draw(drawQuestions, [keyed], 1, { random: () => stream.shift() ?? 0 }),
			),
			["A/001"],
		);
	});
	it("A seeded area draw stays within two questions per band and four per group", async () => {
		const { drawQuestions } = await subject();
		const area = stratifiedArea("storage", [23, 100, 76, 0]);
		for (const seed of [0, 1, 399]) {
			const { questions } = draw(drawQuestions, [area], 20, { seed });
			for (const [field, bound] of [
				["band", 2],
				["group", 4],
			]) {
				for (const key of new Set(
					area.questions.map((question) => question[field]),
				)) {
					const count = (records) =>
						records.filter((question) => question[field] === key).length;
					const expected = (20 * count(area.questions)) / area.questions.length;
					assert.ok(
						Math.abs(count(questions) - expected) <= bound,
						seed + " / " + field + " / " + key,
					);
				}
			}
		}
	});
	it("A draw from a one-band, one-group catalogue stays in that stratum", async () => {
		const { drawQuestions } = await subject();
		const result = draw(drawQuestions, [pool("one", 20)], 20);
		assert.equal(result.questions.length, 20);
		assert.ok(
			result.questions.every(
				(question) => question.band === "middle" && question.group === "g",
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
		].map((sizes, index) => stratifiedArea("area-" + index, sizes));
		for (const restart of [false, true]) {
			const catalogue = new Map(
				areas.map((area) => [
					area.id,
					new Set(area.questions.map((question) => question.id)),
				]),
			);
			const histories = restart
				? Object.fromEntries(
						[...catalogue].map(([area, ids]) => [area, [...ids]]),
					)
				: {};
			const result = draw(drawQuestions, areas, 20, { histories, seed: 17 });
			assert.equal(result.questions.length, 20);
			assert.equal(new Set(ids(result)).size, 20);
			const counts = new Map(areas.map((area) => [area.id, 0]));
			for (const { area, id } of result.questions) {
				assert.ok(
					catalogue.get(area)?.has(id),
					"question belongs to its contributing area: " + id,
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
	it("8. Take fresh IDs first and fill from the oldest confirmations", async () => {
		const { drawQuestions } = await subject();
		const area = pool("A", 85);
		const all = area.questions.map((q) => q.id);
		const sample = (history) =>
			ids(draw(drawQuestions, [area], 20, { histories: { A: history } }));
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
					draw(drawQuestions, [area], 3, { histories: { A: ["a", "b", "c"] } }),
				),
			),
			["a", "b", "z"],
		);
	});
	it("N098 · 10. Equal shares distribute the remainder and shortages in area-key order", async () => {
		const { drawQuestions } = await subject();
		function counts(capacities, n) {
			const areas = areasOf(capacities);
			const keys = areas.map((_, i) => (areas.length - i) / (areas.length + 1));
			const result = draw(drawQuestions, areas, n, {
				random: () => keys.shift() ?? 0,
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
			ids(draw(drawQuestions, areasOf([3, 3]), 1, { random: () => 0 })),
			["A/000"],
		);
	});
	it("N098 fills unequal area shares without repeating a question when two areas exhaust", async () => {
		const { drawQuestions } = await subject();
		const priorities = [0.9, 0.8, 0.1];
		const uneven = draw(drawQuestions, areasOf([1, 2, 7]), 7, {
			random: () => priorities.shift() ?? 0,
		});
		assert.deepEqual(
			uneven.questions.reduce(
				(totals, question) => {
					totals[question.area]++;
					return totals;
				},
				{ A: 0, B: 0, C: 0 },
			),
			{ A: 1, B: 2, C: 4 },
		);
		assert.equal(new Set(ids(uneven)).size, 7);
	});
	it("N099 a draw from an exhausted area restarts only that area when another pool is available", async () => {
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
	it("11. A second area fills the global band deficit even when low is available", async () => {
		const { drawQuestions } = await subject();
		const areas = areasOf([2, 2]);
		areas.forEach((a) => {
			a.questions[0].band = "court";
			a.questions[1].band = "low";
		});
		assert.deepEqual(
			sorted(ids(draw(drawQuestions, areas, 2, { random: () => 0 }))),
			["A/001", "B/000"],
		);
		const areaKeys = [0.9, 0.1];
		assert.deepEqual(
			sorted(
				ids(
					draw(drawQuestions, areas, 2, {
						random: () => areaKeys.shift() ?? 0,
					}),
				),
			),
			["A/001", "B/000"],
		);
		const partlyAnswered = pool("A", 4);
		partlyAnswered.questions.forEach((question, index) => {
			question.band = index ? "court" : "low";
		});
		assert.deepEqual(
			ids(
				draw(drawQuestions, [partlyAnswered], 1, {
					scope: "all",
					histories: { A: ["A/002", "A/003"] },
					random: () => 0,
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
					draw(drawQuestions, [uneven], 2, { scope: "all", random: () => 0 }),
				),
			),
			["A/001", "A/002"],
		);
		uneven.questions.forEach((q, i) => {
			q.band = i === 0 ? "low" : "court";
		});
		assert.deepEqual(
			ids(draw(drawQuestions, [uneven], 1, { scope: "all", random: () => 0 })),
			["A/001"],
		);
		const closeKeys = [0.5, 0.1, 0.2, 0.3, 0.4];
		assert.deepEqual(
			ids(
				draw(drawQuestions, [pool("A", 4)], 1, {
					scope: "all",
					random: () => closeKeys.shift() ?? 0,
				}),
			),
			["A/000"],
		);
	});
	it("12. Group use, busiest constituent service, key and ID break equal-band ties", async () => {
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
				ids(draw(drawQuestions, [area], 2, { scope: "all", random: () => 0 })),
			);
		assert.deepEqual(pick(), ["a", "e"]);
		area.questions.find((q) => q.id === "e").services = ["y"];
		assert.deepEqual(pick(), ["a", "f"]);
		const keys = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0];
		assert.deepEqual(
			ids(
				draw(drawQuestions, [area], 1, {
					scope: "all",
					random: () => keys.shift() ?? 0,
				}),
			),
			["f"],
		);
	});
	it("13. A fresh Start reports exactly the exhausted contributing areas once", async () => {
		const { drawQuestions } = await subject();
		const areas = areasOf([2, 2, 0]);
		const histories = { A: ["A/000", "A/001"], B: ["B/001"] };
		const before = structuredClone(histories);
		assert.deepEqual(
			draw(drawQuestions, areas, 2, { histories }).areasRestarted,
			["A"],
		);
		assert.deepEqual(histories, before);
		histories.B.push("B/000");
		assert.deepEqual(
			draw(drawQuestions, areas, 1, { histories }).areasRestarted,
			["A", "B"],
		);
		assert.deepEqual(
			draw(drawQuestions, areas, 1, { scope: "B", histories }).areasRestarted,
			["B"],
		);
		assert.deepEqual(
			draw(drawQuestions, areas, 0, { histories }).areasRestarted,
			[],
		);
		assert.deepEqual(
			draw(drawQuestions, [pool("A", 1)], 1, { histories: { A: ["A/000"] } })
				.areasRestarted,
			["A"],
		);
	});
	it("14. Growth supplies fresh IDs first, then local age fills equal shares", async () => {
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
			sorted(ids(draw(drawQuestions, areas, 8, { histories }))),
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
					draw(drawQuestions, areas, 3, {
						histories,
						random: () => keys.shift() ?? 0,
					}),
				),
			),
			["A/002", "B/001", "B/002"],
		);
	});
	it("Each choice shuffle consumes the stream in play order", async () => {
		const { drawQuestions } = await subject();
		const stream = [0, 0, 0, 0, 0.99, 0.99, 0, 0];
		const result = draw(drawQuestions, [pool("A", 2)], 2, {
			random: () => stream.shift(),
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
				area.questions[0][field] = "unknown-" + field;
				assert.throws(
					() => draw(drawQuestions, [area], 1, { scope }),
					new RegExp("unknown-" + field),
				);
			}
	});
	it("The draw consumes the supplied seed factory", async () => {
		const { drawQuestions } = await subject();
		const seeds = [];
		draw(drawQuestions, [pool("A", 1)], 1, {
			seeded(value) {
				seeds.push(value);
				return () => 0;
			},
		});
		assert.deepEqual(seeds, [0]);
	});
	it("15. A seed fixes membership, play and choice order independently of file arrival", async () => {
		const { drawQuestions, shuffleChoices } = await subject();
		const areas = areasOf([5, 4]);
		const before = structuredClone(areas);
		const first = draw(drawQuestions, areas, 6);
		assert.deepEqual(areas, before);
		const reversed = areas
			.map((a) => ({ ...a, questions: [...a.questions].reverse() }))
			.reverse();
		assert.deepEqual(
			draw(drawQuestions, reversed, 6, { areaOrder: ["A", "B"] }),
			first,
		);
		assert.equal(new Set(ids(first)).size, 6);
		assert.ok(
			ids(first).every((id) =>
				areas.some((a) => a.questions.some((q) => q.id === id)),
			),
		);
		const single = draw(drawQuestions, [areas[0]], 5, { random: () => 0 });
		assert.deepEqual(ids(single), [
			"A/001",
			"A/002",
			"A/003",
			"A/004",
			"A/000",
		]);
		assert.deepEqual(single.choiceOrders["A/001"], ["b", "c", "a"]);
		assert.deepEqual(
			shuffleChoices([question("z")], () => 0),
			{ z: ["b", "c", "a"] },
		);
		assert.equal(
			draw(drawQuestions, areas, 6, { seed: 2 ** 32 - 1 }).questions.length,
			6,
		);
		assert.deepEqual(
			shuffleChoices([question("z")], () => 0.999),
			{ z: ["a", "b", "c"] },
		);
		for (const n of [-1, 1.5, 10])
			assert.throws(() => draw(drawQuestions, areas, n), /length/);
		for (const seed of [-1, 2 ** 32])
			assert.throws(() => draw(drawQuestions, areas, 6, { seed }), /seed/);
	});
});
