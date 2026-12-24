// A VM probe must import each of its real subjects so change selection can reach the proof.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import { it } from "node:test";
import { parse } from "acorn";
import { listSyntaxNodes } from "../../../scripts/shared/browser-bundles/list-syntax-nodes.mjs";
import { compareAsText } from "../compare-as-text.mjs";

const TEST_BUILD_PATTERN = /\.(?:test|build)\.mjs$/;

const folder = "src/cloudforest/";
const repository = new URL("../../../", import.meta.url);
const probe = new URL("tests/support/cloudforest/module-probe.mjs", repository);
const proofRoots = [
	new URL("../../unit/cloudforest/", import.meta.url),
	new URL("../../integration/cloudforest/", import.meta.url),
];

function subjectPath(node) {
	if (node.type === "Literal" && typeof node.value === "string") {
		return node.value.startsWith("src/") ? node.value : folder + node.value;
	}
	if (
		node.type === "CallExpression" &&
		node.callee.name === "resolveSourceUrl" &&
		typeof node.arguments[0]?.value === "string"
	)
		return node.arguments[0].value;
	throw new Error("A Forest module probe must name its subject statically");
}

const probes = [];
const files = proofRoots.flatMap((root) =>
	readdirSync(root, { recursive: true })
		.filter((name) => TEST_BUILD_PATTERN.test(name))
		.sort()
		.map((name) => new URL(name, root)),
);
for (const file of files) {
	const module = parse(readFileSync(file, "utf8"), {
		ecmaVersion: "latest",
		sourceType: "module",
	});
	const calls = [...listSyntaxNodes(module)].filter(
		(node) =>
			node.type === "CallExpression" && node.callee.name === "runForestModules",
	);
	if (!calls.length) continue;
	probes.push(file);
	it(`${basename(file.pathname)} imports every module passed to its probe`, () => {
		const imported = new Set(
			module.body
				.filter((node) => node.type === "ImportDeclaration")
				.map((node) => new URL(node.source.value, file).href),
		);
		assert.ok(imported.has(probe.href));
		const subjects = new Set();
		for (const call of calls) {
			assert.equal(call.arguments[0]?.type, "ObjectExpression");
			const paths = call.arguments[0].properties.find(
				(property) =>
					property.type === "Property" && property.key.name === "paths",
			)?.value;
			assert.equal(paths?.type, "ArrayExpression");
			for (const node of paths.elements)
				subjects.add(new URL(subjectPath(node), repository).href);
		}
		assert.ok(subjects.size);
		assert.deepEqual(
			[...subjects]
				.filter((subject) => !imported.has(subject))
				.sort(compareAsText),
			[],
		);
	});
}

it("the module probe inventory is not empty", () => {
	assert.ok(probes.length);
});
