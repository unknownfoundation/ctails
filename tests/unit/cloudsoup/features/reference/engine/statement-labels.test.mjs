import assert from "node:assert/strict";
import { it } from "node:test";
import {
	resolvePartLineClass,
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
	assert.equal(resolvePartLineClass({ kind: "definition" }), "definition");
});

it("gives a purpose its own part line and puts other statements on further lines", () => {
	assert.equal(resolvePartLineClass({ kind: "purpose" }), "purpose");
	assert.equal(resolvePartLineClass({ kind: "use" }), "more-line");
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
