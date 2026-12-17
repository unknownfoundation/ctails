// Cloud Forest contract cases for answers.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { answers } from "../../../src/cloudforest/adapters/answer-history.mjs";
import { storeFixture } from "./fixtures.mjs";
const prefix = "cloudforest.answered.";
const manager = (raw) =>
	answers({ areas: { one: ["A", "B", "C", "D"], two: ["E"] }, store: raw });
describe("answers", () => {
	it("14 rereads concurrent additions and prunes retired IDs when the next card is answered right", () => {
		const raw = storeFixture(),
			a = manager(raw);
		raw.setItem(
			prefix + "one",
			JSON.stringify({ v: 1, ids: ["A", "B", "C", "retired"] }),
		);
		assert.deepEqual(a.answered("one"), ["A", "B", "C"]);
		raw.setItem(
			prefix + "one",
			JSON.stringify({ v: 1, ids: ["A", "C", "D", "retired"] }),
		);
		a.add("one", "B");
		assert.deepEqual(JSON.parse(raw.getItem(prefix + "one")), {
			v: 1,
			ids: ["A", "C", "D", "B"],
		});
		assert.throws(() => a.add("two", "A"), /A/);
	});
});
