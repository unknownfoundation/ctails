import assert from "node:assert/strict";
import { test } from "node:test";
import {
	buildCheckFixtureTree,
	runCheck,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";

test("the command reads component SVGs and build entries without reading test or fixture builds", (t) => {
	t.after(stopFixtureTrees);
	const root = buildCheckFixtureTree({
		"src/shared/components/card.svg":
			"<svg><text>{{caption}}</text><text>Shared drawing</text></svg>",
		"src/sample/assets/drawings/scene.svg":
			"<svg><text>Site drawing</text></svg>",
		"src/sample/assets/icons/technical.svg":
			"<svg><text>Ignore this icon</text></svg>",
		"scripts/build/probe/emit.mjs": 'node.title = "Generated label";',
		"scripts/build/probe/emit.test.mjs": 'node.title = "Test label";',
		"scripts/build/probe/fixtures/example.mjs": 'node.title = "Fixture label";',
	});
	const result = runCheck("interface-words", root, { args: ["sample"] });
	assert.equal(result.code, 1, result.stderr);
	assert.deepEqual(result.lines, [
		'interface-words: scripts/build/probe/emit.mjs:1: title "Generated label"',
		'interface-words: src/sample/assets/drawings/scene.svg:1: markup text "Site drawing"',
		'interface-words: src/shared/components/card.svg:1: markup text "Shared drawing"',
		"interface-words: 1 shared sources read, 1 site sources read, 1 build sources read, 3 findings in sample",
	]);
});
