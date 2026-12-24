// keeps the selected animal and shared arms in drawing order.
import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { readEndingFigures } from "../../../../../../src/cloudforest/features/ending/views/ending-figures.mjs";
import { readSourceRecord } from "../../../../../../src/shared/build/source-record.mjs";
import { read } from "../../../../../support/cloudforest/read-table-page-source.mjs";

const FUR_BELLY_PAW_PATTERN = /--fur, --belly, --paw \(([^;]+);/;
const PODIUM_PATTERN = /^\.podium-\w+$/;

it("keeps the selected animal and shared arms in drawing order", () => {
	const parts =
		'<defs>\n    <g id="podium-fox-head"/>\n    <g id="podium-frog-head"/>\n    <g id="podium-arms"/>\n</defs>';
	assert.equal(
		readEndingFigures(parts, ["fox"]),
		'    <g id="podium-fox-head"/>\n    <g id="podium-arms"/>',
	);
});

it("keeps the whole animals' fur, belly and paw colours paired with the artwork", () => {
	const drawing = read("../shared/assets/animals/figures.svg");
	const palette = drawing.match(FUR_BELLY_PAW_PATTERN)[1];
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
	const { items } = readSourceRecord(
		read("features/ending/views/ending-figures.tokens.mjs"),
	);
	const actual = Object.fromEntries(
		items
			.filter(({ selector }) => PODIUM_PATTERN.test(selector ?? ""))
			.map(({ selector, tokens }) => [
				selector.slice(".podium-".length),
				Object.fromEntries(tokens.map(({ name, $value }) => [name, $value])),
			]),
	);
	assert.deepEqual(actual, expected);

	// The named figure groups draw their shapes in order. Check each authored
	// fill or stroke at its own position, including the paired paws.
	const literalColours = {
		raccoon: {
			body: [[1, "path", "stroke", "--paw"]],
			head: [
				[0, "g", "fill", "--fur"],
				[0, "g", "stroke", "--fur"],
				[1, "g", "fill", "--paw"],
				[2, "path", "fill", "--belly"],
				[3, "path", "fill", "--paw"],
				[4, "path", "fill", "--paw"],
			],
		},
		badger: { head: [[2, "g", "fill", "--paw"]] },
		bear: {
			head: [
				[0, "g", "fill", "--fur"],
				[1, "g", "fill", "--belly"],
				[2, "path", "fill", "--fur"],
				[3, "path", "fill", "--belly"],
			],
		},
		fox: {
			head: [
				[0, "g", "fill", "--fur"],
				[0, "g", "stroke", "--fur"],
				[2, "path", "fill", "--paw"],
				[3, "path", "fill", "--belly"],
				[4, "path", "fill", "--paw"],
			],
		},
		frog: {
			body: [
				[0, "ellipse", "fill", "--paw"],
				[1, "ellipse", "fill", "--paw"],
				[4, "ellipse", "fill", "--paw"],
				[5, "ellipse", "fill", "--paw"],
			],
			arms: [
				[1, "circle", "fill", "--paw"],
				[2, "circle", "fill", "--paw"],
			],
			"arms-up": [
				[1, "circle", "fill", "--paw"],
				[2, "circle", "fill", "--paw"],
			],
			head: [[0, "g", "fill", "--fur"]],
		},
		hare: { head: [[0, "g", "fill", "--fur"]] },
		owl: {
			body: [
				[3, "ellipse", "fill", "--paw"],
				[4, "ellipse", "fill", "--paw"],
			],
			head: [
				[0, "g", "fill", "--fur"],
				[0, "g", "stroke", "--fur"],
			],
			eyes: [[0, "path", "fill", "--fur"]],
		},
	};
	for (const [animal, groups] of Object.entries(literalColours)) {
		const shapes = builtDocument(
			`<svg><defs>${readEndingFigures(drawing, [animal])}</defs></svg>`,
		);
		for (const [part, colours] of Object.entries(groups)) {
			const selector = `#podium-${animal}-${part}`;
			const group = shapes.querySelector(selector);
			assert.ok(group, selector);
			for (const [position, tag, attribute, name] of colours) {
				const shape = group.children[position];
				const description = `${selector} child ${position} ${attribute}`;
				assert.equal(shape?.localName, tag, description);
				assert.equal(
					shape.getAttribute(attribute),
					expected[animal][name],
					description,
				);
			}
		}
	}
});
