// Fresh records precede the saved answer history.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildAnswerHistory } from "../../../../src/cloudforest/adapters/answer-history.mjs";
import { storeFixture } from "../../../fixtures/cloudforest/table-fixtures.mjs";

const THROWS_TEXT_PATTERN = /A/;

const AREAS = ["one", "two"];

describe("Answer history", () => {
	it("a repeat reveal writes no history and preserves the first-reveal order", () => {
		const raw = storeFixture(),
			store = raw;
		const history = buildAnswerHistory({ store, areas: { one: ["a", "b"] } });
		history.saveAnsweredId("one", "a");
		history.saveAnsweredId("one", "b");
		const key = "cloudforest.answered.one";
		const before = store.getItem(key);
		history.saveAnsweredId("one", "a");
		assert.deepEqual(raw.writes, [key, key]);
		assert.equal(store.getItem(key), before);
		assert.deepEqual(history.buildAnsweredIds("one"), ["a", "b"]);
	});

	it("a retired card is filtered only from the area that lost it", () => {
		const store = storeFixture();
		const original = buildAnswerHistory({
			store,
			areas: { one: ["retired", "first"], two: ["retired", "second"] },
		});
		original.saveAnsweredId("one", "retired");
		original.saveAnsweredId("one", "first");
		original.saveAnsweredId("two", "retired");
		original.saveAnsweredId("two", "second");
		const otherAreaKey = "cloudforest.answered.two";
		const otherAreaRecord = store.getItem(otherAreaKey);
		const revised = buildAnswerHistory({
			store,
			areas: { one: ["first"], two: ["retired", "second"] },
		});

		assert.deepEqual(revised.histories(AREAS), {
			one: ["first"],
			two: ["retired", "second"],
		});
		assert.equal(store.getItem(otherAreaKey), otherAreaRecord);
		assert.deepEqual(store.writes, [
			"cloudforest.answered.one",
			"cloudforest.answered.one",
			otherAreaKey,
			otherAreaKey,
		]);
	});
});

// Cloud Forest contract cases for answers.

const prefix = "cloudforest.answered.";
const manager = (raw) =>
	buildAnswerHistory({
		areas: { one: ["A", "B", "C", "D"], two: ["E"] },
		store: raw,
	});
describe("answers", () => {
	it("rereads concurrent additions and prunes retired IDs when the next card is answered right", () => {
		const raw = storeFixture(),
			a = manager(raw);
		raw.setItem(
			`${prefix}one`,
			JSON.stringify({ v: 1, ids: ["A", "B", "C", "retired"] }),
		);
		assert.deepEqual(a.buildAnsweredIds("one"), ["A", "B", "C"]);
		raw.setItem(
			`${prefix}one`,
			JSON.stringify({ v: 1, ids: ["A", "C", "D", "retired"] }),
		);
		a.saveAnsweredId("one", "B");
		assert.deepEqual(JSON.parse(raw.getItem(`${prefix}one`)), {
			v: 1,
			ids: ["A", "C", "D", "B"],
		});
		assert.throws(
			() => a.saveAnsweredId("two", "A"),
			new RegExp(THROWS_TEXT_PATTERN),
		);
	});
});

it("a malformed Forest answer record is removed without touching the healthy area", () => {
	const store = storeFixture();
	store.setItem(
		"cloudforest.answered.one",
		JSON.stringify({ v: 1, ids: ["a", 4] }),
	);
	const healthy = JSON.stringify({ v: 1, ids: ["b"] });
	store.setItem("cloudforest.answered.two", healthy);
	assert.deepEqual(
		buildAnswerHistory({
			store,
			areas: { one: ["a"], two: ["b"] },
		}).buildAnsweredIds("one"),
		[],
	);
	assert.equal(store.getItem("cloudforest.answered.one"), null);
	assert.equal(store.getItem("cloudforest.answered.two"), healthy);
});
