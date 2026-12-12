// Unit tests of the mutation script (scripts/test/mutate.mjs): `node scripts/test/mutate.mjs <module> <test file>`
// makes each mutation of the module in a copy, runs the test file on each, prints each survivor with its line and the
// count line `mutate: N mutations, N killed, N survived`. Claims, from the rule:
//   1. The mutations are five: flip a comparison, shift a number by one, drop a statement, swap `&&` and `||`, return
//      early from a function. A comment, a string and a regular expression are not mutated; `=>`, `<<` and `>>` are
//      not comparisons.
//   2. A failed assertion kills a mutant. Other outcomes keep their own counts and source diagnostics.
//   3. The exit code is 0 when none survives, 1 when one does, 2 when the run proves nothing: wrong arguments, a test
//      file red on the module as it stands, a module with nothing to mutate.
//   4. The module and the test file are never changed: every mutation is made in a copy.
// Each test makes its own folder of a module and a test file, and runs the script on it with --root.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import {
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const SCRIPT = resolve(
	dirname(fileURLToPath(import.meta.url)),
	"..",
	"..",
	"..",
	"scripts",
	"test",
	"mutate.mjs",
);
const NONE_SURVIVE = 0;
const SOME_SURVIVE = 1;
const NOTHING_PROVED = 2;
const SHORT_TIMEOUT_MS = 1500;

const MODULE_PATH = "src/subject.mjs";
const TEST_PATH = "tests/subject.test.mjs";
const TEST_HEAD = `import { it } from 'node:test';\nimport assert from 'node:assert/strict';\nimport * as subject from '../src/subject.mjs';\n`;

// the fixtures' modules, and how many mutations each holds by the rule
const LESS_THAN = "export function lessThan(a, b) {\n  return a < b;\n}\n";
const SEVEN = "export function seven() {\n  return 7;\n}\n";
const SUM =
	"export function sum(items) {\n  let total = 0;\n  for (const item of items) {\n    total += item;\n  }\n  return total;\n}\n";
const BOTH = "export function both(a, b) {\n  return a && b;\n}\n";
const MARK = "export function mark(box) {\n  box.marked = true;\n}\n";
const SUM_MUTATIONS = 3;

const roots = [];
after(() => {
	for (const root of roots) rmSync(root, { recursive: true, force: true });
});

// the test file of a fixture: the lines given are the body of one test; `subject` holds the module's exports
const testOf = (body) => `${TEST_HEAD}it('subject', () => {\n${body}\n});\n`;

function run({
	module,
	test,
	args = [],
	moduleLink,
	modulePath = MODULE_PATH,
	files = {},
}) {
	const root = mkdtempSync(join(tmpdir(), "mutate-test-"));
	roots.push(root);
	for (const [path, text] of [
		[modulePath, module],
		[TEST_PATH, test],
		...Object.entries(files),
	]) {
		mkdirSync(dirname(join(root, path)), { recursive: true });
		writeFileSync(join(root, path), text);
	}
	const target = moduleLink
		? join(root, "src/linked-subject.mjs")
		: join(root, modulePath);
	if (moduleLink) symlinkSync(moduleLink, target);
	const result = spawnSync(
		process.execPath,
		[SCRIPT, target, join(root, TEST_PATH), `--root=${root}`, ...args],
		{ encoding: "utf8" },
	);
	const lines = result.stdout.split("\n").filter(Boolean);
	return {
		root,
		status: result.status,
		lines,
		last: lines[lines.length - 1],
		survivors: lines.filter((line) => line.includes(": survived: ")),
		output: result.stdout + result.stderr,
	};
}

const count = (
	mutations,
	killed,
	survived,
	{ invalid = 0, timedOut = 0, errors = 0 } = {},
) =>
	`mutate: ${mutations} mutations, ${killed} killed, ${survived} survived, ${invalid} invalid, ${timedOut} timed out, ${errors} test errors`;

describe("mutate", () => {
	for (const [name, empty] of [
		[
			"only skipped cases",
			"it('subject', { skip: true }, () => assert.equal(subject.seven(), 7));",
		],
		["no cases", ""],
	]) {
		it(`refuses a baseline with ${name} as invalid evidence`, () => {
			const result = run({ module: SEVEN, test: TEST_HEAD + empty });
			assert.equal(result.status, NOTHING_PROVED, result.output);
			assert.equal(result.survivors.length, 0, result.output);
		});

		it(`counts a variant with ${name} as invalid rather than survived`, () => {
			const test =
				TEST_HEAD +
				`if (subject.seven() === 7) it('subject', () => assert.equal(subject.seven(), 7)); else { ${empty} }`;
			const result = run({ module: SEVEN, test });
			assert.equal(result.last, count(2, 0, 0, { invalid: 2 }), result.output);
			assert.equal(result.status, NOTHING_PROVED, result.output);
		});
	}

	it("flips a comparison: a test that pins both sides and the edge kills it", () => {
		const found = run({
			module: LESS_THAN,
			test: testOf(
				"  assert.equal(subject.lessThan(1, 2), true);\n  assert.equal(subject.lessThan(2, 1), false);\n  assert.equal(subject.lessThan(1, 1), false);",
			),
		});
		assert.equal(found.last, count(2, 2, 0), found.output);
		assert.equal(found.status, NONE_SURVIVE);
	});

	it("flips a comparison: a test that only checks the kind of answer lets it survive, and the survivor is printed with its line", () => {
		const found = run({
			module: LESS_THAN,
			test: testOf("  assert.equal(typeof subject.lessThan(1, 2), 'boolean');"),
		});
		assert.equal(found.last, count(2, 1, 1), found.output);
		assert.equal(found.status, SOME_SURVIVE);
		assert.equal(found.survivors.length, 1);
		assert.ok(
			found.survivors[0].includes(
				`${MODULE_PATH}:2: survived: flip comparison`,
			),
			found.survivors[0],
		);
	});

	it("shifts a number by one: a test that pins the number kills it", () => {
		const found = run({
			module: SEVEN,
			test: testOf("  assert.equal(subject.seven(), 7);"),
		});
		assert.equal(found.last, count(2, 2, 0), found.output);
		assert.equal(found.status, NONE_SURVIVE);
	});

	it("shifts a number by one: a test that only checks the kind of number lets it survive, with its line and the shift", () => {
		const found = run({
			module: SEVEN,
			test: testOf("  assert.equal(typeof subject.seven(), 'number');"),
		});
		assert.equal(found.last, count(2, 1, 1), found.output);
		assert.equal(found.survivors.length, 1);
		assert.ok(
			found.survivors[0].includes(
				`${MODULE_PATH}:2: survived: shift number: 7 → 8`,
			),
			found.survivors[0],
		);
	});

	it("drops a statement: a test that adds up a list kills the shift, the drop and the early return", () => {
		const found = run({
			module: SUM,
			test: testOf("  assert.equal(subject.sum([1, 2, 3]), 6);"),
		});
		assert.equal(
			found.last,
			count(SUM_MUTATIONS, SUM_MUTATIONS, 0),
			found.output,
		);
	});

	it("drops a statement: a test of the empty list lets the drop of the addition survive, with its line", () => {
		const found = run({
			module: SUM,
			test: testOf("  assert.equal(subject.sum([]), 0);"),
		});
		assert.equal(
			found.last,
			count(SUM_MUTATIONS, SUM_MUTATIONS - 1, 1),
			found.output,
		);
		assert.equal(found.survivors.length, 1);
		assert.ok(
			found.survivors[0].includes(`${MODULE_PATH}:4: survived: drop statement`),
			found.survivors[0],
		);
	});

	it("swaps && and ||: a test of the cases where they part kills it", () => {
		const found = run({
			module: BOTH,
			test: testOf(
				"  assert.equal(subject.both(true, false), false);\n  assert.equal(subject.both(false, true), false);\n  assert.equal(subject.both(true, true), true);",
			),
		});
		assert.equal(found.last, count(2, 2, 0), found.output);
	});

	it("swaps && and ||: a test of the case where they agree lets it survive, with its line", () => {
		const found = run({
			module: BOTH,
			test: testOf("  assert.equal(subject.both(true, true), true);"),
		});
		assert.equal(found.last, count(2, 1, 1), found.output);
		assert.equal(found.survivors.length, 1);
		assert.ok(
			found.survivors[0].includes(
				`${MODULE_PATH}:2: survived: swap and/or: && → ||`,
			),
			found.survivors[0],
		);
	});

	it("returns early from a function: a test that never looks at what the function does lets the early return and the dropped statement survive", () => {
		const found = run({
			module: MARK,
			test: testOf("  assert.equal(subject.mark({}), undefined);"),
		});
		assert.equal(found.last, count(2, 0, 2), found.output);
		assert.equal(found.survivors.length, 2);
		assert.ok(
			found.survivors.some((line) =>
				line.includes(`${MODULE_PATH}:1: survived: return early`),
			),
			found.output,
		);
		assert.ok(
			found.survivors.some((line) =>
				line.includes(`${MODULE_PATH}:2: survived: drop statement`),
			),
			found.output,
		);
	});

	it("returns early from a function: a test of what the function does kills both", () => {
		const found = run({
			module: MARK,
			test: testOf(
				"  const box = {};\n  subject.mark(box);\n  assert.equal(box.marked, true);",
			),
		});
		assert.equal(found.last, count(2, 2, 0), found.output);
	});

	it("leaves a comment, a string and a regular expression alone: only the function itself is mutated", () => {
		const module =
			"// a < b && c || 7\nconst PATTERN = /a<b|1/;\nexport function label() {\n  return 'a < b && 7'; /* x < 9 */\n}\nexport const SHAPE = PATTERN;\n";
		const found = run({
			module,
			test: testOf("  assert.equal(subject.label(), 'a < b && 7');"),
		});
		assert.equal(found.last, count(1, 1, 0), found.output);
	});

	it("does not read =>, << or >> as a comparison: only the numbers are shifted", () => {
		const module =
			"export const right = (a) => a >> 1;\nexport const left = (a) => a << 1;\n";
		const found = run({
			module,
			test: testOf(
				"  assert.equal(subject.right(4), 2);\n  assert.equal(subject.left(4), 8);",
			),
		});
		assert.equal(found.last, count(2, 2, 0), found.output);
	});

	it("N015 reports an invalid mutant, a timed-out mutant and a survivor independently", () => {
		const module =
			"export function count(n) {\n  let i = 0;\n  while (i < n) {\n    i++;\n  }\n  return i;\n}\n" +
			"export const rounded = 1.0.toString();\nexport const unobserved = 7;\n";
		const found = run({
			module,
			test: testOf(
				"  assert.equal(subject.count(3), 3);\n  assert.equal(subject.count(0), 0);",
			),
			args: [`--timeout=${SHORT_TIMEOUT_MS}`],
		});
		assert.equal(
			found.last,
			count(6, 3, 1, { invalid: 1, timedOut: 1 }),
			found.output,
		);
		assert.match(found.output, /subject\.mjs:4: timed out: drop statement/);
		assert.match(found.output, /subject\.mjs:8: invalid: shift number/);
		assert.match(found.output, /subject\.mjs:9: survived: shift number/);
		assert.equal(found.status, SOME_SURVIVE);
	});

	it("N015 treats a thrown test error without a failing assertion as inconclusive", () => {
		const module = "export function label() {\n  return 'ok';\n}\n";
		const found = run({ module, test: testOf("  subject.label().trim();") });
		assert.equal(found.last, count(1, 0, 0, { errors: 1 }), found.output);
		assert.match(found.output, /subject\.mjs:1: test error: return early/);
		assert.equal(found.status, NOTHING_PROVED);
	});

	it("changes neither the module nor the test file", () => {
		const test = testOf(
			"  assert.equal(typeof subject.lessThan(1, 2), 'boolean');",
		);
		const found = run({ module: LESS_THAN, test });
		assert.equal(found.status, SOME_SURVIVE);
		assert.equal(
			readFileSync(join(found.root, MODULE_PATH), "utf8"),
			LESS_THAN,
		);
		assert.equal(readFileSync(join(found.root, TEST_PATH), "utf8"), test);
	});

	it("RP.01 keeps generated reports out of mutation copies and still mutates nested source", () => {
		const modulePath = "scripts/reports/subject.mjs";
		const report = "reports/frames/capture.txt";
		const test = testOf(`
      assert.ok(!existsSync(new URL('../${report}', import.meta.url)));
      assert.equal(subject.seven(), 7);
    `).replace("../src/subject.mjs", "../" + modulePath);
		const found = run({
			module: SEVEN,
			modulePath,
			files: { [report]: "held report" },
			test: "import { existsSync } from 'node:fs';\n" + test,
		});
		assert.equal(found.status, NONE_SURVIVE, found.output);
		assert.equal(found.last, count(2, 2, 0));
		assert.equal(readFileSync(join(found.root, report), "utf8"), "held report");
	});

	it("mutates the copied target of a relative symlink and preserves the source bytes", () => {
		const found = run({
			module: SEVEN,
			test: testOf("  assert.equal(subject.seven(), 7);"),
			moduleLink: "subject.mjs",
		});
		assert.equal(readFileSync(join(found.root, MODULE_PATH), "utf8"), SEVEN);
		assert.equal(found.status, NONE_SURVIVE, found.output);
		assert.equal(found.last, count(2, 2, 0));
	});

	it("refuses a symlink that resolves beyond its scratch tree and preserves the target bytes", () => {
		const outside = run({
			module: SEVEN,
			test: testOf("  assert.equal(subject.seven(), 7);"),
		});
		const target = join(outside.root, MODULE_PATH);
		const found = run({
			module: SEVEN,
			test: testOf("  assert.equal(subject.seven(), 7);"),
			moduleLink: target,
		});
		assert.equal(readFileSync(target, "utf8"), SEVEN);
		assert.equal(found.status, NOTHING_PROVED, found.output);
		assert.match(found.output, /linked-subject\.mjs.*outside/);
	});

	it("refuses a test file that is red on the module as it stands, and says so", () => {
		const found = run({
			module: LESS_THAN,
			test: testOf("  assert.equal(subject.lessThan(1, 2), false);"),
		});
		assert.equal(found.status, NOTHING_PROVED, found.output);
		assert.match(found.output, /fails on the module as it stands/);
		assert.equal(found.survivors.length, 0);
	});

	it("refuses a module with nothing to mutate, counting none", () => {
		const found = run({
			module: "export const NAME = 'subject';\n",
			test: testOf("  assert.equal(subject.NAME, 'subject');"),
		});
		assert.equal(found.status, NOTHING_PROVED, found.output);
		assert.equal(found.last, count(0, 0, 0));
	});

	it("refuses a call with no arguments", () => {
		const result = spawnSync(process.execPath, [SCRIPT], { encoding: "utf8" });
		assert.equal(result.status, NOTHING_PROVED);
		assert.match(result.stderr, /usage/);
	});

	it("refuses a test file that is not there", () => {
		const found = run({
			module: LESS_THAN,
			test: testOf("  assert.ok(true);"),
		});
		const result = spawnSync(
			process.execPath,
			[
				SCRIPT,
				join(found.root, MODULE_PATH),
				join(found.root, "tests/missing.test.mjs"),
				`--root=${found.root}`,
			],
			{ encoding: "utf8" },
		);
		assert.equal(result.status, NOTHING_PROVED);
		assert.match(result.stderr, /missing\.test\.mjs/);
	});

	it("refuses a module that lies outside the root", () => {
		const found = run({
			module: LESS_THAN,
			test: testOf("  assert.ok(true);"),
		});
		const outside = run({
			module: LESS_THAN,
			test: testOf("  assert.ok(true);"),
		});
		const result = spawnSync(
			process.execPath,
			[
				SCRIPT,
				join(outside.root, MODULE_PATH),
				join(found.root, TEST_PATH),
				`--root=${found.root}`,
			],
			{ encoding: "utf8" },
		);
		assert.equal(result.status, NOTHING_PROVED);
		assert.match(result.stderr, /outside/);
	});
});
