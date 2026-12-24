import assert from "node:assert/strict";
import { it } from "node:test";
import {
	isNamedConstant,
	parseScript,
	readMemberName,
	readScriptNodes,
	readString,
} from "../../../../shared/syntax/read-program.mjs";

const CANNOT_PARSE_BROKEN_MJS_PATTERN = /cannot parse broken\.mjs:/;

it("judges string literals and named constants from their parsed expressions", () => {
	const ast = parseScript(
		`const LABEL = \`Home\`; const title = labels["title"]; const changing = \`a\${other}\`;`,
		"labels.mjs",
	);
	const [label, title, dynamic] = ast.body.map(
		({ declarations }) => declarations[0],
	);
	assert.equal(isNamedConstant(label.id), true);
	assert.equal(isNamedConstant(title.id), false);
	assert.equal(readString(label.init), "Home");
	assert.equal(readString(dynamic.init), undefined);
	assert.equal(readMemberName(title.init), "title");
	assert.ok(
		[...readScriptNodes(ast)].some(
			({ node, parent, path }) =>
				node === label.init &&
				parent === label &&
				path === ".body[0].declarations[0].init",
		),
	);
	assert.throws(
		() => parseScript("const =;", "broken.mjs"),
		CANNOT_PARSE_BROKEN_MJS_PATTERN,
	);
});
