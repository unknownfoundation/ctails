import assert from "node:assert/strict";
import { it } from "node:test";
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { resolveParts } from "../../../../src/shared/build/resolve-parts.mjs";
import { buildTestScratch } from "../../../../scripts/shared/testing/test-scratch.mjs";

const writeAreaRecords = (test, records) => {
	const root = buildTestScratch("area-parts-");
	test.after(() => rmSync(root, { force: true, recursive: true }));
	writeFileSync(join(root, "areas.json"), JSON.stringify(records));
	return root;
};

it("adds populated areas after configured parts and skips the omitted area", (test) => {
	const root = writeAreaRecords(test, {
		areas: [
			{ id: "storage", cards: ["one"] },
			{ id: "empty", cards: [] },
			{ id: "retired", cards: ["two"] },
		],
	});
	const parts = {
		out: "parts",
		files: [{ name: "index", source: "seed.js" }],
		areaRecords: {
			file: "areas.json",
			list: "areas",
			populated: "cards",
			omit: "retired",
			prefix: "area-",
		},
	};

	assert.deepEqual(resolveParts(root, parts, "/publish"), {
		...parts,
		files: [
			{ name: "index", source: "seed.js" },
			{ name: "area-storage", source: "/publish/parts/area-storage.js" },
		],
	});
	assert.deepEqual(parts.files, [{ name: "index", source: "seed.js" }]);
});

it("uses the top-level area list with no prefix and names a malformed list", (test) => {
	const root = writeAreaRecords(test, [{ id: "storage" }]);
	const parts = { out: "parts", areaRecords: { file: "areas.json" } };
	assert.deepEqual(resolveParts(root, parts, "/publish").files, [
		{ name: "storage", source: "/publish/parts/storage.js" },
	]);
	assert.throws(
		() =>
			resolveParts(
				root,
				{ ...parts, areaRecords: { file: "areas.json", list: "missing" } },
				"/publish",
			),
		{ message: "areas.json: expected a list of areas" },
	);
});

it("preserves preconfigured parts when no area list is registered", () => {
	const parts = { files: [{ name: "index", source: "seed.js" }] };

	assert.equal(resolveParts("/checkout", parts, "/publish"), parts);
	assert.equal(resolveParts("/checkout", undefined, "/publish"), undefined);
});
