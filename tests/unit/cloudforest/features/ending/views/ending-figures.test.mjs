// keeps the selected animal and shared arms in drawing order.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readEndingFigures } from "../../../../../../src/cloudforest/features/ending/views/ending-figures.mjs";
import { readSourceRecord } from "../../../../../../src/shared/build/source-record.mjs";
import { read } from "../../../../../support/cloudforest/read-table-page-source.mjs";

it("keeps the selected animal and shared arms in drawing order", () => {
	const parts =
		'<defs>\n    <g id="w-fox-head"/>\n    <g id="w-frog-head"/>\n    <g id="w-arms"/>\n</defs>';
	assert.equal(
		readEndingFigures(parts, ["fox"]),
		'    <g id="w-fox-head"/>\n    <g id="w-arms"/>',
	);
});

it("keeps the whole animals' fur, belly and paw colours paired with the artwork", () => {
	const drawing = read("../shared/assets/animals/figures.svg");
	const palette = drawing.match(/--fur, --belly, --paw \(([^;]+);/)[1];
	const expected = Object.fromEntries(
		[
			...palette.matchAll(
				/(\w+)\s+(#[\da-f]{6})\s*\/\s*(#[\da-f]{6})\s*\/\s*(#[\da-f]{6})/g,
			),
		].map(([, animal, fur, belly, paw]) => [
			animal,
			{ "--fur": fur, "--belly": belly, "--paw": paw },
		]),
	);
	assert.equal(Object.keys(expected).length, 7);
	const { items } = readSourceRecord(read("styles/cloudforest.tokens.mjs"));
	const actual = Object.fromEntries(
		items
			.filter(({ selector }) => /^\.w-\w+$/.test(selector ?? ""))
			.map(({ selector, tokens }) => [
				selector.slice(".w-".length),
				Object.fromEntries(tokens.map(({ name, $value }) => [name, $value])),
			]),
	);
	assert.deepEqual(actual, expected);

	// Where the artwork also inks a part directly, the literal fill or stroke must match.
	const literalColours = {
		raccoon: ["--fur", "--belly", "--paw"],
		badger: ["--paw"],
		bear: ["--fur", "--belly"],
		fox: ["--fur", "--belly", "--paw"],
		frog: ["--fur", "--paw"],
		hare: ["--fur"],
		owl: ["--fur", "--paw"],
	};
	for (const [animal, names] of Object.entries(literalColours)) {
		const shapes = readEndingFigures(drawing, [animal]);
		for (const name of names)
			assert.match(
				shapes,
				new RegExp('(?:fill|stroke)="' + expected[animal][name] + '"'),
				animal + " " + name,
			);
	}
});
