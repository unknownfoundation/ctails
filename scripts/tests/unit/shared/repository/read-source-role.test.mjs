import assert from "node:assert/strict";
import { it } from "node:test";
import { readSourceRole } from "../../../../shared/repository/read-source-role.mjs";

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
