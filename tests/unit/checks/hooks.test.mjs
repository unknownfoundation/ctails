// Unit tests of the hooks check (scripts/check/hooks.mjs), on made trees. Claims, from its header:
//   1. A script whose hooks are each written once ends green on `N script parts read, N hooks read, 0 findings`.
//   2. A tree whose pages/config.mjs lists no script part ends red with the reason.
//   3. A hook that two places query is a finding naming the hook and the parts.
//   4. A hook named only in a comment is no hook.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { makeTree, runCheck, removeTrees } from "./tree.mjs";

const BUILD = { scripts: { entry: "src/soup/features/find.mjs" } };
const feature = (source) =>
	'import "./core.mjs"; export function startPage() {' + source + "}";
const tree = (changes = {}) =>
	makeTree({
		"src/soup/pages/config.mjs": BUILD,
		"src/soup/features/core.mjs":
			"export function core() { const find = $('#find'); }",
		"src/soup/features/find.mjs": feature("const panel = $('.panel');"),
		...changes,
	});

describe("hooks check", () => {
	after(removeTrees);

	const check = (definition) =>
		runCheck(
			"all",
			tree({
				"src/soup/features/find.mjs": feature(
					"// A comment also says $('#find').\n" + definition,
				),
			}),
			["--check=hooks"],
		);

	it("N143 counts a repeated hook once and ignores its spelling in a comment", () => {
		const planted = check("const again = $('#find');\n");
		assert.equal(planted.code, 1);
		assert.deepEqual(
			planted.lines.filter((line) => line.startsWith("hooks: soup:")),
			[
				'hooks: soup: the hook "#find" is written 2 times (core.mjs, find.mjs): one constant in the core part',
			],
		);
		assert.ok(
			planted.lines.includes(
				"hooks: 2 script parts read, 1 hooks read, 1 finding",
			),
		);
	});

	it("N143 counts one live hook after removing the repeated definition", () => {
		const lawful = check("const ready = true;\n");
		assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		assert.ok(
			lawful.lines.includes(
				"hooks: 2 script parts read, 1 hooks read, 0 findings",
			),
		);
	});

	it("ends green where each hook is written once, naming the parts and hooks read", () => {
		const result = runCheck("hooks", tree());
		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"hooks: 2 script parts read, 2 hooks read, 0 findings",
		);
	});

	it("ends red, naming the reason, where no pages/config.mjs lists a script part", () => {
		const result = runCheck(
			"hooks",
			makeTree({ "src/soup/pages/config.mjs": {} }),
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"hooks: read no script parts: no pages/config.mjs lists a script part",
			),
		);
	});

	it("finds a hook written in two parts", () => {
		const result = runCheck(
			"hooks",
			tree({
				"src/soup/features/find.mjs": feature("const again = $('#find');"),
			}),
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				'hooks: soup: the hook "#find" is written 2 times (core.mjs, find.mjs): one constant in the core part',
			),
		);
	});

	it("does not count a hook a comment names", () => {
		const result = runCheck(
			"hooks",
			tree({
				"src/soup/features/find.mjs": feature(
					"// the #find hook is in $('#find') above\nconst panel = $('.panel');",
				),
			}),
		);
		assert.equal(result.code, 0);
	});
});
