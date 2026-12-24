import assert from "node:assert/strict";
import { it } from "node:test";
import { checkGrammar } from "../../../../check/types/check-grammar.mjs";
import {
	buildTypeCheckValues,
	NODE_ROOT,
	TYPE_FUTURE,
	TYPE_PILOT,
} from "../../../../shared/testing/fixtures/type-check-values.mjs";

const INVALID_BROWSER_INVENTORY_PATTERN =
	/invalid source syntax in scripts\/run\/browser-inventory\.json: Expected ':'/;

const INVALID_ROUND_SOURCE_PATTERN =
	/^scripts-node: invalid source syntax in scripts\/round\.mjs: /;

const INVENTORY = "scripts/run/browser-inventory.json";

it("refuses a missing colon in owned imported JSON and accepts the restored file", () => {
	const config = {
		active: [TYPE_PILOT],
		roots: [{ ...NODE_ROOT, imported: [INVENTORY] }],
	};
	const validate = (contents) => {
		const values = buildTypeCheckValues({
			config,
			files: {
				[TYPE_FUTURE]:
					'import inventory from "../scripts/run/browser-inventory.json" with { type: "json" };\nexport const label = inventory.label;\n',
				[INVENTORY]: contents,
			},
		});
		const scope = values.scope();
		assert.deepEqual(scope.findings, []);
		assert.deepEqual(scope.roots[0].imported, [INVENTORY]);
		return checkGrammar(values.root, NODE_ROOT.name, {
			sources: [INVENTORY],
			readText: values.readText,
		});
	};
	const malformed = validate('{\n  "label" "card"\n}\n');
	const restored = validate('{\n  "label": "card"\n}\n');

	assert.deepEqual([...malformed.invalid], [INVENTORY]);
	assert.match(malformed.problems[0], INVALID_BROWSER_INVENTORY_PATTERN);
	assert.deepEqual(restored.problems, []);
	assert.equal(restored.invalid.size, 0);
});

for (const [name, text, reason] of [
	[
		"refuses a syntax error in a future file",
		"export const total = ;\n",
		/Unexpected token/,
	],
	[
		"refuses duplicate lexical declarations in a future file",
		"const total = 2;\nconst total = 3;\nexport { total };\n",
		/Identifier 'total' has already been declared/,
	],
	[
		"refuses a top-level return in a future module",
		"export {};\nreturn;\n",
		/'return' outside of function/,
	],
]) {
	it(name, () => {
		const values = buildTypeCheckValues({ files: { [TYPE_FUTURE]: text } });
		const report = checkGrammar(values.root, NODE_ROOT.name, {
			sources: [TYPE_PILOT, TYPE_FUTURE],
			readText: values.readText,
		});

		assert.equal(values.scope().active.has(TYPE_FUTURE), false);
		assert.deepEqual([...report.invalid], [TYPE_FUTURE]);
		assert.equal(report.problems.length, 1);
		assert.match(report.problems[0], INVALID_ROUND_SOURCE_PATTERN);
		assert.match(report.problems[0], reason);
	});
}
