// A VM probe must import each of its real subjects so change selection can reach the proof.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { it } from "node:test";
import { parse } from "acorn";
import { listSyntaxNodes } from "../../../scripts/shared/browser-bundles/list-syntax-nodes.mjs";

const folder = "src/cloudforest/";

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
for (const file of readdirSync(new URL("./", import.meta.url)).filter((name) =>
	/\.(?:test|build)\.mjs$/.test(name),
)) {
	const module = parse(readFileSync(new URL(file, import.meta.url), "utf8"), {
		ecmaVersion: "latest",
		sourceType: "module",
	});
	const calls = [...listSyntaxNodes(module)].filter(
		(node) =>
			node.type === "CallExpression" && node.callee.name === "runForestModules",
	);
	if (!calls.length) continue;
	probes.push(file);
	it(file + " imports every module passed to its probe", () => {
		const imported = new Set(
			module.body
				.filter((node) => node.type === "ImportDeclaration")
				.map((node) => node.source.value),
		);
		const subjects = new Set();
		for (const call of calls) {
			assert.equal(call.arguments[0]?.type, "ArrayExpression");
			for (const node of call.arguments[0].elements)
				subjects.add("../../../" + subjectPath(node));
		}
		assert.ok(subjects.size);
		assert.deepEqual(
			[...subjects].filter((subject) => !imported.has(subject)).sort(),
			[],
		);
	});
}

it("the module probe inventory is not empty", () => {
	assert.ok(probes.length);
});
