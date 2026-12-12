// Unit tests of the layout check (scripts/check/layout.mjs), on made trees. Claims, from its header and the
// code standard's "File" (a header comment first, imports before other statements, constants before the first function):
//   1. A file in that order ends green on `N code files read, 0 findings`.
//   2. A tree with no code file ends red with the reason.
//   3. A file that does not open on a comment, an import after another statement and a constant declared after the
//      first function are each a finding with its line.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { makeTree, runCheck, removeTrees } from "./tree.mjs";

const GOOD =
	"// A file.\nimport { a } from './a.mjs';\nconst LIMIT = 3;\nfunction run() { return a + LIMIT; }\nexport { run };\n";

describe("layout check", () => {
	after(removeTrees);

	it("ends green on a file in the order of the conventions, naming the files read", () => {
		const result = runCheck("layout", makeTree({ "src/soup/x.mjs": GOOD }));
		assert.equal(result.code, 0);
		assert.equal(result.last, "layout: 1 code files read, 0 findings");
	});

	it("ends red, naming the reason, where no code file is in scope", () => {
		const result = runCheck("layout", makeTree());
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"layout: read no code files: no .mjs, .js or .py file in scope",
			),
		);
	});

	it("finds a file that does not open on its header comment", () => {
		const result = runCheck(
			"layout",
			makeTree({ "src/soup/x.mjs": GOOD.replace("// A file.\n", "") }),
		);
		assert.ok(
			result.lines.includes(
				"layout: src/soup/x.mjs: does not open on its header comment",
			),
		);
	});

	it("finds an import after another statement", () => {
		const result = runCheck(
			"layout",
			makeTree({
				"src/soup/x.mjs":
					"// A file.\nconst LIMIT = 3;\nimport { a } from './a.mjs';\n",
			}),
		);
		assert.ok(
			result.lines.includes(
				"layout: src/soup/x.mjs:3: an import after other statements",
			),
		);
	});

	const path = "src/soup/late.mjs";
	const neighbour = { "src/soup/clean.mjs": GOOD };
	const leading = "// Choose between two configured limits.";
	const importing = "import { readLimit } from './limits.mjs';";
	const executable = "const LIMIT = 3;\nreadLimit(LIMIT);";

	it("N147 accepts early imports in both code files", () => {
		const clean = runCheck(
			"all",
			makeTree({
				...neighbour,
				[path]: [leading, importing, executable].join("\n"),
			}),
			["--check=layout"],
		);
		assert.equal(clean.code, 0);
		assert.ok(clean.lines.includes("layout: 2 code files read, 0 findings"));
		assert.equal(clean.last, "all: 1 checks run, 0 failed");
	});

	it("N147 reports an import after executable code", () => {
		const result = runCheck(
			"all",
			makeTree({
				...neighbour,
				[path]: [leading, executable, importing].join("\n"),
			}),
			["--check=layout"],
		);
		assert.equal(result.code, 1, result.lines.join("\n"));
		assert.ok(
			result.lines.includes(
				`layout: ${path}:4: an import after other statements`,
			),
		);
		assert.ok(result.lines.includes("layout: 2 code files read, 1 finding"));
		assert.equal(result.last, "all: 1 checks run, 1 failed");
	});

	it("finds a constant declared after the first function", () => {
		const result = runCheck(
			"layout",
			makeTree({
				"src/soup/x.mjs":
					"// A file.\nfunction run() { return 1; }\nconst LIMIT = 3;\n",
			}),
		);
		assert.ok(
			result.lines.includes(
				"layout: src/soup/x.mjs:3: a constant declared after the first function (line 2)",
			),
		);
	});
});

// Formatting forms: one-line and wrapped imports and declarations; comments between declaration tokens.
describe("layout formatting", () => {
	after(removeTrees);
	for (const form of [
		"import { a } from './a.mjs';",
		'import {\n  a,\n} from "./a.mjs";',
		'import /* binding */ { a } from "./a.mjs";',
	]) {
		it(`keeps the order decision for ${JSON.stringify(form)}`, () => {
			const lead = "// Header.\n";
			const statement = "const LIMIT = 3;\n";
			const lawful = runCheck(
				"layout",
				makeTree({ "src/soup/x.mjs": lead + form + "\n" + statement }),
			);
			assert.equal(lawful.code, 0, lawful.lines.join("\n"));
			const planted = runCheck(
				"layout",
				makeTree({ "src/soup/x.mjs": lead + statement + form }),
			);
			assert.deepEqual(planted.lines, [
				"layout: src/soup/x.mjs:3: an import after other statements",
				"layout: 1 code files read, 1 finding",
			]);
		});
	}
	for (const declaration of [
		"const LATE = 3;",
		"  const LATE =\n    3;",
		"const /* value */ LATE = 3;",
	]) {
		it(`refuses a late constant: ${JSON.stringify(declaration)}`, () => {
			const head = "// Header.\n";
			const fn = "function run() { return 1; }\n";
			const plant = runCheck(
				"layout",
				makeTree({ "src/soup/x.mjs": head + fn + declaration }),
			);
			assert.deepEqual(plant.lines, [
				"layout: src/soup/x.mjs:3: a constant declared after the first function (line 2)",
				"layout: 1 code files read, 1 finding",
			]);
			const lawful = runCheck(
				"layout",
				makeTree({ "src/soup/x.mjs": head + declaration + "\n" + fn }),
			);
			assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		});
	}
});
