import assert from "node:assert/strict";
import { it } from "node:test";
import { listSyntaxNodes } from "../../../../shared/browser-bundles/list-syntax-nodes.mjs";
import { parseScript } from "../../../../shared/syntax/read-program.mjs";

it("visits source nodes in order without descending into a stopped branch", () => {
	const ast = parseScript(
		"function nested() { inside(); } outside();",
		"modules.mjs",
	);
	const identifiers = [
		...listSyntaxNodes(ast, (node) => node.type !== "FunctionDeclaration"),
	]
		.filter((node) => node.type === "Identifier")
		.map((node) => node.name);

	assert.deepEqual(identifiers, ["outside"]);
	assert.deepEqual([...listSyntaxNodes({ name: "metadata" })], []);
});
