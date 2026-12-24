import assert from "node:assert/strict";
import { it } from "node:test";
import {
	classifyPartLine,
	selectLineLabels,
} from "../../../../../../src/cloudsoup/features/reference/engine/statement-labels.mjs";

it("keeps two distinct labels in reading order", () => {
	assert.deepEqual(
		selectLineLabels(
			{ kind: "use", heading: "Where", label: "When" },
			"Uses",
			(value) => value,
		),
		["Where", "When"],
	);
});

it("omits a heading that the section already names", () => {
	assert.deepEqual(
		selectLineLabels(
			{ kind: "use", heading: "Uses", label: "When" },
			"Uses",
			(value) => value,
		),
		["When"],
	);
});

it("gives a definition its dedicated part line", () => {
	assert.equal(classifyPartLine({ kind: "definition" }), "def");
});

it("gives a purpose its own part line and puts other statements on further lines", () => {
	assert.equal(classifyPartLine({ kind: "purpose" }), "purpose");
	assert.equal(classifyPartLine({ kind: "use" }), "more-ln");
});

it("omits a kind label when a cost section already supplies it", () => {
	assert.deepEqual(
		selectLineLabels({ kind: "cost-vs" }, null, () =>
			assert.fail("read a redundant label"),
		),
		[],
	);
});

it("omits a heading that resolves to the same words as the section's marked name", () => {
	const heading = { text: "Uses" };
	const when = { text: "When" };
	assert.deepEqual(
		selectLineLabels(
			{ kind: "use", heading, label: when },
			{ text: "Uses" },
			({ text }) => text,
		),
		[when],
	);
});
