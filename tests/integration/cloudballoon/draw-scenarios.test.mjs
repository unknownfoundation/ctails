// Question draws over larger pools.
import { it } from "node:test";
import assert from "node:assert/strict";
import { question } from "../../fixtures/cloudballoon/quiz-fixtures.mjs";
import {
	subject,
	ids,
	areasOf,
	draw,
} from "../../fixtures/cloudballoon/draw-questions-fixture.mjs";

const LENGTH_PATTERN = /length/;

const SEED_PATTERN = /seed/;

it("A seed fixes membership, play and choice order independently of file arrival", async () => {
	const { drawQuestions, buildShuffledChoiceOrders } = await subject();
	const areas = areasOf([5, 4]);
	const before = structuredClone(areas);
	const first = draw({ drawQuestions, areas, length: 6 });
	assert.deepEqual(areas, before);
	const reversed = areas
		.map((a) => ({ ...a, questions: [...a.questions].reverse() }))
		.reverse();
	assert.deepEqual(
		draw({
			drawQuestions,
			areas: reversed,
			length: 6,
			options: { areaOrder: ["A", "B"] },
		}),
		first,
	);
	assert.equal(new Set(ids(first)).size, 6);
	assert.ok(
		ids(first).every((id) =>
			areas.some((a) => a.questions.some((q) => q.id === id)),
		),
	);
	const single = draw({
		drawQuestions,
		areas: [areas[0]],
		length: 5,
		options: { random: () => 0 },
	});
	assert.deepEqual(ids(single), ["A/001", "A/002", "A/003", "A/004", "A/000"]);
	assert.deepEqual(single.choiceOrders["A/001"], ["b", "c", "a"]);
	assert.deepEqual(
		buildShuffledChoiceOrders([question("z")], () => 0),
		{ z: ["b", "c", "a"] },
	);
	assert.equal(
		draw({ drawQuestions, areas, length: 6, options: { seed: 2 ** 32 - 1 } })
			.questions.length,
		6,
	);
	assert.deepEqual(
		buildShuffledChoiceOrders([question("z")], () => 0.999),
		{ z: ["a", "b", "c"] },
	);
	for (const n of [-1, 1.5, 10])
		assert.throws(
			() => draw({ drawQuestions, areas, length: n }),
			new RegExp(LENGTH_PATTERN),
		);
	for (const seed of [-1, 2 ** 32])
		assert.throws(
			() => draw({ drawQuestions, areas, length: 6, options: { seed } }),
			new RegExp(SEED_PATTERN),
		);
});
