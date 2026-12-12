// Unit tests of the magic check (scripts/check/magic.mjs), on made trees. Claims, from its header:
//   1. A script whose numbers are 0, 1, -1, 2 or a named constant's value, and a stylesheet that writes tokens, end green on
//      `N stylesheets and scripts read, 0 findings`.
//   2. A tree with no stylesheet and no script ends red with the reason.
//   3. A number other than those in a script, and a raw length in a stylesheet, are findings with their line.
//   4. A number inside a string, a comment or a regular expression is none.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { makeTree, runCheck, removeTrees } from "./tree.mjs";

const tree = (changes = {}) =>
	makeTree({
		"src/soup/x.mjs": "// x\nconst LIMIT = 40;\nconst half = LIMIT / 2;\n",
		"src/soup/components/bar/bar.css":
			".bar { padding: var(--space-1); margin: 0; }\n",
		...changes,
	});

describe("magic check", () => {
	after(removeTrees);

	it("ends green on named constants and tokens, naming the files read", () => {
		const result = runCheck("magic", tree());
		assert.equal(result.code, 0);
		assert.equal(
			result.last,
			"magic: 2 stylesheets and scripts read, 0 findings",
		);
	});

	it("ends red, naming the reason, on a tree with no stylesheet and no script", () => {
		const result = runCheck("magic", makeTree());
		assert.equal(result.code, 1);
		assert.ok(
			result.lines.includes(
				"magic: read no stylesheets and scripts: no stylesheet and no script in scope",
			),
		);
	});

	it("finds a bare number in a script", () => {
		const result = runCheck(
			"magic",
			tree({ "src/soup/x.mjs": "// x\nconst wait = delay * 40;\n" }),
		);
		assert.ok(result.lines.includes("magic: src/soup/x.mjs:2: number 40"));
	});

	it("reads converted shared scripts alongside classic scripts", () => {
		const paths = [
			"src/shared/features/loader.mjs",
			"src/shared/interaction/page-notices.mjs",
			"src/shared/interaction/hold-site-bar.mjs",
		];
		const shared = Object.fromEntries(
			paths.map((path) => [path, "const delay = 40;"]),
		);
		const result = runCheck(
			"magic",
			tree({ ...shared, "src/shared/legacy.js": "const LIMIT = 40;" }),
		);
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			...paths.sort().map((path) => `magic: ${path}:1: number 40`),
			"magic: 6 stylesheets and scripts read, 3 findings",
		]);
	});

	it("allows standard radix arguments but not the same numbers in other positions", () => {
		const path = "src/shared/radix.mjs";
		const result = runCheck(
			"magic",
			tree({
				[path]: [
					"const encoded = value.toString(16);",
					"const decoded = parseInt(text.trim(), 16);",
					"const binary = Number.parseInt(text, 2);",
					"const arbitrary = 16;",
					"const firstArgument = parseInt(16, 10);",
					"const invalid = value.toString(37);",
					"const invalidParse = parseInt(text, 37);",
					"const otherMethod = value.slice(16);",
					"const secondArgument = value.toString(16, 16);",
				].join("\n"),
			}),
		);
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			...[
				[4, 16],
				[5, 16],
				[6, 37],
				[7, 37],
				[8, 16],
				[9, 16],
			].map(([line, number]) => `magic: ${path}:${line}: number ${number}`),
			"magic: 3 stylesheets and scripts read, 6 findings",
		]);
	});

	it("finds a raw length in a stylesheet", () => {
		const result = runCheck(
			"magic",
			tree({
				"src/soup/components/bar/bar.css": ".bar {\n  padding: 12px;\n}\n",
			}),
		);
		assert.ok(
			result.lines.includes(
				'magic: src/soup/components/bar/bar.css:2: raw "12px"',
			),
		);
	});

	it("passes a number inside a string, a comment and a regular expression", () => {
		const result = runCheck(
			"magic",
			tree({
				"src/soup/x.mjs":
					"// 40 items\nconst a = 'one of 40';\nconst b = /\\d{40}/;\n",
			}),
		);
		assert.equal(result.code, 0);
	});

	it("N152 reads a lexer pattern with escaped delimiters and finds the raw number on the next line", () => {
		const pattern = String.raw`const pattern = /source\/[\/\\]\d{37}/;`;
		const root = tree({
			"src/soup/x.mjs": pattern + "\nconst wait = delay * 40;\n",
		});
		const result = runCheck("magic", root, [], { timeout: 3000 });
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			"magic: src/soup/x.mjs:2: number 40",
			"magic: 2 stylesheets and scripts read, 1 finding",
		]);
		const lawful = runCheck(
			"magic",
			tree({ "src/soup/x.mjs": pattern + "\n" }),
			[],
			{ timeout: 3000 },
		);
		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(
			lawful.last,
			"magic: 2 stylesheets and scripts read, 0 findings",
		);
	});

	it("allows zero, a token’s em multiplier and the full viewport while naming the raw lookalikes", () => {
		const path = "src/soup/components/sample.css";
		const result = runCheck(
			"magic",
			makeTree({
				[path]: [
					"a { margin: 0px; height: calc(var(--line)",
					"* 1em); width: 100vw; }",
					"b { margin: 1em; height: calc(var(--line) * 2em); width: 90vw; }",
				].join("\n"),
			}),
		);
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			`magic: ${path}:3: raw "1em"`,
			`magic: ${path}:3: raw "2em"`,
			`magic: ${path}:3: raw "90vw"`,
			"magic: 1 stylesheets and scripts read, 3 findings",
		]);
	});

	it("does not scan numeric test literals or text files in the default command scope", () => {
		const result = runCheck(
			"magic",
			makeTree({
				"scripts/example.mjs": "const limit = 37;",
				"scripts/example.txt": "const limit = 43;",
				"tests/unit/example.test.mjs": "const limit = 47;",
				"tests/table/example.mjs": "const limit = 53;",
			}),
		);
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			"magic: scripts/example.mjs:1: number 37",
			"magic: 1 stylesheets and scripts read, 1 finding",
		]);
	});
});

// Formatting forms: wrapped numeric expressions and declarations, template expressions, comments between tokens;
// CSS media conditions and calc multipliers may wrap independently of declarations.
describe("magic formatting", () => {
	after(removeTrees);
	const path = "src/soup/x.mjs";
	for (const script of [
		"const ordinary = .4;",
		"const ordinary = `value $" + "{.4}`;",
		"const NAMED = 4; const ordinary = .4;",
		"const ordinary = use(/* factor */\n  .4\n);",
	]) {
		it(`finds the numeric literal in ${JSON.stringify(script)}`, () => {
			const plant = runCheck("magic", tree({ [path]: script }));
			assert.equal(plant.code, 1, plant.lines.join("\n"));
			assert.ok(
				plant.lines.some(
					(line) =>
						line.startsWith(`magic: ${path}:`) && line.endsWith("number 0.4"),
				),
			);
			const lawful = runCheck(
				"magic",
				tree({ [path]: script.replace(".4", "1") }),
			);
			assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		});
	}
	it("allows a named constant and a conversion with a radix across newlines", () => {
		const lawful = runCheck(
			"magic",
			tree({
				[path]:
					"const /* setting */ LIMIT =\n  40; const text = value.toString(\n  16\n);",
			}),
		);
		assert.equal(lawful.code, 0, lawful.lines.join("\n"));
	});
	it("finds multiline initializer literals and decimals spelled outside the allowed forms", () => {
		const plant = runCheck(
			"magic",
			tree({
				[path]: "const TABLE = [\n  7771, 7772\n];\nconst scale = x * 2.0;",
			}),
		);
		assert.equal(plant.code, 1, plant.stderr);
		assert.deepEqual(plant.lines, [
			`magic: ${path}:2: number 7771`,
			`magic: ${path}:2: number 7772`,
			`magic: ${path}:4: number 2.0`,
			"magic: 2 stylesheets and scripts read, 3 findings",
		]);
		const lawful = runCheck(
			"magic",
			tree({ [path]: "const TABLE = [7771, 7772];\nconst scale = x * 2;" }),
		);
		assert.equal(lawful.code, 0, lawful.lines.join("\n"));
	});

	it("checks unnamed call arguments even when the result is named", () => {
		for (const source of [
			"const invalidate = () => {},\n TIMER_HANDLE = setTimeout(invalidate, 7135);",
			"const TIMER_HANDLE = setTimeout(invalidate, 7135);",
			"const ready = true, TIMER_HANDLE = setTimeout(invalidate, 7135);",
			"const SUBSCRIPTION = observe({ delay: -7135 });",
			'const HANDLE = Number(flag("delay", 7135));',
			"const CAPTION = label.repeat(7135);",
		]) {
			const plant = runCheck("magic", tree({ [path]: source }));
			assert.equal(plant.code, 1, plant.stderr);
			assert.ok(plant.lines.some((line) => /number -?7135$/.test(line)));
			const lawful = runCheck(
				"magic",
				tree({
					[path]: "const DELAY = 7135;\n" + source.replace(/-?7135/, "DELAY"),
				}),
			);
			assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		}
	});

	it("accepts numbers that supply the named collection, string or flag default", () => {
		const lawful = runCheck(
			"magic",
			tree({
				[path]: [
					"const SAMPLE_WIDTHS = Object.freeze([360, 1440]);",
					"const OTHER_WIDTHS = new Set([360, 1440]);",
					'const CAPTION = "Application integration ".repeat(6);',
					'const WAIT = Number(flag(args, "wait", 7135));',
				].join("\n"),
			}),
		);
		assert.equal(lawful.code, 0, lawful.lines.join("\n"));
	});
	it("finds a raw value in a wrapped media body, not the condition", () => {
		const sheet = "src/soup/components/bar/bar.css";
		const plant = runCheck(
			"magic",
			tree({ [sheet]: "@media\n (width > 300px) { .bar { margin: 40px; } }" }),
		);
		assert.deepEqual(plant.lines, [
			`magic: ${sheet}:2: raw "40px"`,
			"magic: 2 stylesheets and scripts read, 1 finding",
		]);
	});
});
