// Fresh records precede the saved answer history.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { answers } from "../../../src/cloudforest/adapters/answer-history.mjs";
import { storeFixture } from "./fixtures.mjs";

const AREAS = ["one", "two"];

describe("Answer history", () => {
	it("a repeat reveal writes no history and preserves the first-reveal order", () => {
		const raw = storeFixture(),
			store = raw;
		const history = answers({ store, areas: { one: ["a", "b"] } });
		history.add("one", "a");
		history.add("one", "b");
		const key = "cloudforest.answered.one";
		const before = store.getItem(key);
		history.add("one", "a");
		assert.deepEqual(raw.writes, [key, key]);
		assert.equal(store.getItem(key), before);
		assert.deepEqual(history.answered("one"), ["a", "b"]);
	});

	it("N081 a retired card is filtered only from the area that lost it", () => {
		const store = storeFixture();
		const original = answers({
			store,
			areas: { one: ["retired", "first"], two: ["retired", "second"] },
		});
		original.add("one", "retired");
		original.add("one", "first");
		original.add("two", "retired");
		original.add("two", "second");
		const otherAreaKey = "cloudforest.answered.two";
		const otherAreaRecord = store.getItem(otherAreaKey);
		const revised = answers({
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
