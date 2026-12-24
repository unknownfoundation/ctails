import assert from "node:assert/strict";
import { it } from "node:test";
import {
	readSourceInventory,
	readSourceRole,
} from "../../../../shared/repository/read-source-inventory.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

it("reads source in stable path order, retaining binary names and excluding non-source files", () => {
	const context = buildCheckValues({
		"src/soup/z.mjs": "export {};",
		"src/soup/a.png": "binary",
		"scripts/example.mjs": "export {};",
	});
	const result = readSourceInventory([], () => context);
	assert.deepEqual(result.files, [
		{ path: "src/soup/a.png", source: undefined },
		{ path: "src/soup/z.mjs", source: "export {};" },
	]);
});

it("recognizes role folders and single-file feature roles", () => {
	assert.equal(
		readSourceRole("src/soup/features/search/search-manager.mjs"),
		"managers",
	);
	assert.equal(
		readSourceRole("src/soup/features/search/views/row.mjs"),
		"views",
	);
	assert.equal(
		readSourceRole("src/soup/features/search/search-adapter.mjs"),
		"adapters",
	);
	assert.equal(readSourceRole("src/soup/features/search/search.mjs"), "module");
});
