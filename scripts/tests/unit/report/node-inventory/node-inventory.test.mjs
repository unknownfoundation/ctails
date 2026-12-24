import assert from "node:assert/strict";
import { it } from "node:test";
import { buildNodeInventory } from "../../../../report/node-inventory/node-inventory.mjs";

it("records cross-boundary imports, shared mutable state and directly and transitively reached concerns", () => {
	const files = [
		{
			path: "src/forest/features/table/managers/open.mjs",
			source: `import { current } from "../../../adapters/store.mjs"; export function start() { return current; }`,
		},
		{
			path: "src/forest/adapters/store.mjs",
			source: `export let current = localStorage.getItem("table"); setTimeout(() => {}, 1);`,
		},
		{
			path: "src/forest/features/table/views/board.mjs",
			source: `export function paintBoard(element) { element.textContent = "ready"; }`,
		},
	];
	const result = buildNodeInventory(files);
	for (const expected of [
		"\tfeature\tsrc/forest/features/table\tnode",
		"boundary-import\tsrc/forest/adapters/store.mjs",
		"shared-state-import\tsrc/forest/adapters/store.mjs#current",
		"direct-concern\tbrowser-storage",
		"direct-concern\ttimers",
		"direct-concern\tpage-writes",
		"reached-concern\tbrowser-storage\tsrc/forest/adapters/store.mjs",
	])
		assert.ok(result.includes(expected), expected);
	assert.equal(buildNodeInventory(files.toReversed()), result);
});
