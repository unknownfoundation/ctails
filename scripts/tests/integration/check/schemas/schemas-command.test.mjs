import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildCheckFixtureTree,
	runCheck,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";

it("exits cleanly and reports the schema check's source population", (t) => {
	t.after(stopFixtureTrees);
	const root = buildCheckFixtureTree({
		"src/soup/config/records/content/areas.mjs": 'export default "Storage";',
		"src/soup/config/records/content/areas.schema.json": { type: "string" },
	});
	const result = runCheck("schemas", root);
	assert.equal(result.code, 0, result.stderr);
	assert.equal(result.last, "schemas: 1 content files read, 0 findings");
	assert.equal(result.sourceFiles, 2);
});
