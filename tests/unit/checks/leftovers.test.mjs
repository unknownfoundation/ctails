// Unit tests of the leftovers check (scripts/check/leftovers.mjs), on made trees. Claims, from its header:
//   1. An app whose code writes no string its content holds ends green on `N source files read, N apps read, 0 findings`.
//   2. A tree where no app holds a string of its own data ends red with the reason.
//   3. A quoted string of five characters or more in a script that the app's content holds is a finding, and the same
//      string in a comment, in a named constant or under five characters is none.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { makeTree, runCheck, removeTrees } from "./tree.mjs";

const tree = (script = "// x\nconst run = () => 1;\n") =>
	makeTree({
		"data/soup/content/areas.json": [{ name: "Hello world", tag: "ab" }],
		"src/soup/x.mjs": script,
	});

describe("leftovers check", () => {
	after(removeTrees);

	it("ends green where the code writes no string of the data, naming the files and apps read", () => {
		const result = runCheck("leftovers", tree());
		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"leftovers: 1 source files read, 1 apps read, 0 findings",
		);
	});

	it("ends red, naming the reason, where no app holds a string of its own data", () => {
		const result = runCheck(
			"leftovers",
			makeTree({ "src/soup/x.mjs": "// x\n" }),
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"leftovers: read no source files: no script or template under an app that holds data strings",
			),
		);
	});

	it("finds a string the content holds, written in a script", () => {
		const result = runCheck(
			"leftovers",
			tree("// x\nconst shown = 'Hello world';\n"),
		);
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				'leftovers: src/soup/x.mjs: "Hello world" is held in the app\'s data',
			),
		);
	});

	const comment = "// The content spells this 'Hello world'.\n";
	const copied = `leftovers: src/soup/x.mjs: "Hello world" is held in the app's data`;

	for (const [entry, check, args, scope] of [
		["default dispatcher", "all", ["--check=leftovers"], ""],
		["scoped leaf", "leftovers", ["soup"], " in soup"],
	]) {
		for (const [form, script, faults] of [
			[
				"refuses a copied phrase in a live template expression",
				comment + `const shown = \`<p>\${'Hello world'}</p>\`;\n`,
				[copied],
			],
			[
				"ignores a copied phrase in a comment",
				comment + `const shown = \`<p>\${title}</p>\`;\n`,
				[],
			],
			[
				"exempts a single-line uppercase constant",
				`const GREETING = \`<p>\${'Hello world'}</p>\`;\n`,
				[],
			],
			[
				"exempts a multiline uppercase constant",
				`const GREETING =\n  \`<p>\${'Hello world'}</p>\`;\n`,
				[],
			],
			[
				"refuses a multiline lowercase initializer",
				`const greeting =\n  \`<p>\${'Hello world'}</p>\`;\n`,
				[copied],
			],
			[
				"refuses a phrase after a semicolon-free constant",
				"const CONTRACT = 'Hello world'\nshow('Hello world')\n",
				[copied],
			],
			[
				"refuses a phrase after a constant on the same line",
				"const CONTRACT = 'Hello world'; show('Hello world');\n",
				[copied],
			],
			[
				"refuses a copied phrase written as an ordinary literal",
				"show('Hello world');",
				[copied],
			],
			[
				"keeps a class attribute containing a copied phrase",
				'show(`<p class="Hello world">Title</p>`);',
				[],
			],
		]) {
			it(`N148 H-R02 ${form} through the ${entry}`, () => {
				const result = runCheck(check, tree(script), args);
				assert.deepEqual(
					result.lines.filter((line) => line.startsWith("leftovers: src/")),
					faults,
				);
				assert.equal(
					result.code,
					faults.length,
					result.stderr || result.lines.join("\n"),
				);
				const count = faults.length ? "1 finding" : "0 findings";
				assert.ok(
					result.lines.includes(
						`leftovers: 1 source files read, 1 apps read, ${count}${scope}`,
					),
				);
			});
		}
	}

	it("H-R02 keeps a class attribute in an HTML partial", () => {
		const result = runCheck(
			"leftovers",
			makeTree({
				"data/soup/content/areas.json": [{ name: "Hello world" }],
				"src/soup/components/caption.html": '<p class="Hello world">Title</p>',
			}),
		);
		assert.equal(result.code, 0, result.lines.join("\n"));
		assert.equal(
			result.last,
			"leftovers: 1 source files read, 1 apps read, 0 findings",
		);
	});
});

// Formatting forms: single and double quotes, slot-free templates, wrapped calls, comments between tokens.
describe("literal formatting", () => {
	after(removeTrees);
	for (const spelling of ["'Hello world'", '"Hello world"', "`Hello world`"]) {
		it(`finds an ordinary copied literal: ${spelling}`, () => {
			const plant = runCheck(
				"leftovers",
				tree(`show /* phrase */ (\n   ${spelling}\n);`),
			);
			assert.deepEqual(plant.lines, [
				'leftovers: src/soup/x.mjs: "Hello world" is held in the app\'s data',
				"leftovers: 1 source files read, 1 apps read, 1 finding",
			]);
			const lawful = runCheck(
				"leftovers",
				tree(
					`const /* contract */ GREETING =\n  ${spelling};\nshow(GREETING);`,
				),
			);
			assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		});
	}
});
