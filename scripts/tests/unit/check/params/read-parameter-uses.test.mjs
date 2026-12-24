import assert from "node:assert/strict";
import { it } from "node:test";
import { readParameterUses } from "../../../../check/params/read-parameter-uses.mjs";
import { buildModuleBindings } from "../../../../shared/browser-bundles/read-module-bindings.mjs";
import { parseScript } from "../../../../shared/syntax/read-program.mjs";

it("reads imported names, constructor keys and direct URL query writes", () => {
	const files = {
		"keys.mjs": 'export const KEY = "other";',
		"page.mjs": `import { KEY } from "./keys.mjs"; const query = new URLSearchParams({ find: "x" }); query.set(KEY, "y"); const other = new URLSearchParams([["missing", "z"]]); const web = "https://example.test/?external=yes";`,
	};
	const modules = new Map(
		Object.entries(files).map(([path, source]) => [
			path,
			buildModuleBindings(parseScript(source, path), path),
		]),
	);
	assert.deepEqual(
		readParameterUses(modules.get("page.mjs"), modules).map(({ name }) => name),
		["find", "other", "missing"],
	);
});
