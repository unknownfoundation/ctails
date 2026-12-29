import assert from "node:assert/strict";
import { it } from "node:test";
import { runDesignSystemBuild } from "../../../../build/design-system.mjs";
import { verifyStoredDesignSystem } from "../../../../report/design-system.mjs";

const STORED_COUNT_LINE = /^design-system: \{\}, \d+ bytes, 0 differences$/;

const files = {
	"docs/design-system/index.html": "<html>Visual rules</html>",
	"docs/design-system/design-system.js": "const packedModel = null;",
};

const generated = async () => ({
	findings: [],
	files,
	counts: {},
	differences: [],
});

it("accepts stored files equal to the generated ones and prints the counts", async () => {
	const lines = [];
	const exit = await runDesignSystemBuild({
		build: generated,
		publish: (result) =>
			verifyStoredDesignSystem(result, (path) => files[path]),
		writeLine: (line) => lines.push(line),
	});
	assert.equal(exit, 0);
	assert.match(lines[0], STORED_COUNT_LINE);
});

it("names each stale or missing stored file and writes nothing", async () => {
	const problems = [];
	const exit = await runDesignSystemBuild({
		build: generated,
		publish: (result) =>
			verifyStoredDesignSystem(result, (path) =>
				path.endsWith(".html") ? `${files[path]}\n` : undefined,
			),
		writeProblem: (line) => problems.push(line),
	});
	assert.equal(exit, 1);
	assert.deepEqual(problems, [
		[
			"design-system: docs/design-system/index.html: stale or missing design system; run npm run build:design-system",
			"docs/design-system/design-system.js: stale or missing design system; run npm run build:design-system",
		].join("\n"),
	]);
});
