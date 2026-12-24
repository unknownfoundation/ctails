// keeps the selected animal and shared arms in drawing order.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readEndingFigures } from "../../../../../../src/cloudforest/features/ending/views/ending-figures.mjs";

it("keeps the selected animal and shared arms in drawing order", () => {
	const parts =
		'<defs>\n    <g id="w-fox-head"/>\n    <g id="w-frog-head"/>\n    <g id="w-arms"/>\n</defs>';
	assert.equal(
		readEndingFigures(parts, ["fox"]),
		'    <g id="w-fox-head"/>\n    <g id="w-arms"/>',
	);
});
