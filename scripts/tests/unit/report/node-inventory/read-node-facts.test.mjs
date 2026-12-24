import assert from "node:assert/strict";
import { it } from "node:test";
import { readNodeFacts } from "../../../../report/node-inventory/read-node-facts.mjs";

it("distinguishes a browser read from a page write and locates shared state aliases", () => {
	const path = "src/soup/features/search/managers/search.mjs";
	const [reader, writer] = readNodeFacts([
		{
			path,
			source:
				'import { store } from "../../../adapters/store.mjs"; let current; export { current as active }; element.classList.contains("active");',
		},
		{
			path: "src/soup/features/search/views/result.mjs",
			source:
				'element.classList.add("active"); element.dataset.state = "open";',
		},
	]);
	assert.deepEqual(reader.imports, [
		{ target: "src/soup/adapters/store.mjs", names: ["store"], line: 1 },
	]);
	assert.deepEqual(reader.state, [{ name: "active", shared: true, line: 1 }]);
	assert.equal(reader.concerns.has("page-writes"), false);
	assert.deepEqual([...writer.concerns.get("page-writes")], [1]);
});
