import assert from "node:assert/strict";
import { it } from "node:test";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildDrawingRenderer } from "../../../../src/shared/build/build-drawing-renderer.mjs";
import { buildTestScratch } from "../../../../scripts/shared/testing/test-scratch.mjs";

it("reuses the template while filling each drawing with the supplied values", (test) => {
	const root = buildTestScratch("drawing-");
	test.after(() => rmSync(root, { force: true, recursive: true }));
	mkdirSync(join(root, "drawings"));
	const drawingFile = join(root, "drawings", "sign.svg");
	writeFileSync(drawingFile, '<svg><text x="{{x}}">{{words}}</text></svg>\n');
	const { renderDrawing } = buildDrawingRenderer("drawings", root);

	assert.equal(
		renderDrawing("sign", { x: 0, words: "First" }),
		'<svg><text x="0">First</text></svg>',
	);
	writeFileSync(drawingFile, "<svg></svg>");
	assert.equal(
		renderDrawing("sign", { x: 8, words: "Second" }),
		'<svg><text x="8">Second</text></svg>',
	);
});

it("names an unfilled drawing slot and preserves its placeholder in the output", (test) => {
	const root = buildTestScratch("drawing-slot-");
	test.after(() => rmSync(root, { force: true, recursive: true }));
	writeFileSync(
		join(root, "sign.svg"),
		'<svg><text x="{{x}}">{{words}}</text></svg>',
	);
	const errors = test.mock.method(process.stderr, "write", () => true);
	const { renderDrawing } = buildDrawingRenderer(".", root);

	assert.equal(
		renderDrawing("sign", { x: 0 }),
		'<svg><text x="0">{{words}}</text></svg>',
	);
	assert.deepEqual(
		errors.mock.calls.map(({ arguments: args }) => args),
		[["build: the drawing sign has no value for {{words}}\n"]],
	);
});
