import assert from "node:assert/strict";
import { it } from "node:test";
import { listMarkupNodes, parseHtml } from "../../../src/shared/build/html.mjs";
import { readSunsetFile } from "../../support/cloudsunset/read-sunset-file.mjs";

it("gives the three lines of a narrow entry head one spacing step", () => {
	const nodes = [
		...listMarkupNodes(
			parseHtml(readSunsetFile("../../dist/cloudsunset/index.html")),
		),
	];
	const entry = nodes.find((node) => node.attributes?.id === "qldb");
	assert.ok(entry);
	const head = [...listMarkupNodes(entry)].filter((node) =>
		/^(row-name|row-when|row-move)$/.test(node.attributes?.class),
	);
	assert.deepEqual(
		head.map((node) => node.attributes.class),
		["row-name", "row-when", "row-move"],
	);
	const css = readSunsetFile("../../dist/cloudsunset/cloudsunset.css");
	assert.match(css, /\.row-main\s*\{[^}]*gap:\s*var\(--space-1\);/);
	assert.match(css, /\.row-metadata\s*\{[^}]*row-gap:\s*var\(--space-1\);/);
	assert.doesNotMatch(
		css,
		/\.row-(?:name|when|move)[^{}]*\{[^{}]*\bmargin(?:-[\w-]+)?\s*:/,
		"the head fields get their spacing from the group",
	);
});
