import assert from "node:assert/strict";
import test from "node:test";
import {
	formatWordWithSlots,
	resolveWordForm,
} from "../../../../src/shared/words/format-word.mjs";

test("retains unresolved slots and chooses the same singular and plural forms as the locale reader", () => {
	const word = { one: "{n} unit for {name}", many: "{n} units for {name}" };
	for (const n of [1, "1"])
		assert.equal(formatWordWithSlots(word, { n }), `${n} unit for {name}`);
	for (const n of [0, 2])
		assert.equal(
			formatWordWithSlots(word, { n, name: "<A>" }),
			`${n} units for <A>`,
		);
	assert.equal(formatWordWithSlots(word, {}), "{n} unit for {name}");
	assert.equal(resolveWordForm({ one: "one" }, 2), "one");
});
