import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { join } from "node:path";
import { withMutationWorkspace } from "../../../../run/mutation-tests/mutation-tests.mjs";
import {
	MODULE_PATH,
	MUTATION_ROOT,
	TEST_HEAD,
	TEST_PATH,
	runMutationValues as run,
} from "./fixtures/mutation-values.mjs";

const USAGE_NODE_MUTATION_TESTS_MJS_PATTERN =
	/usage: node .*mutation-tests\.mjs/;

const MISSING_TEST_MJS_PATTERN = /missing\.test\.mjs/;

const NO_FILE_SRC_SUBJECT_MJS_PATTERN = /no file .*\/src\/subject\.mjs/;

const OUTSIDE_THE_ROOT_PATTERN = /outside the root/;

const SUBJECT_MJS_9_SURVIVED_SHIFT_NUMBER_PATTERN =
	/subject\.mjs:9: survived: shift number/;

const EXPECTED_1_SYNTAX_INVALID_UNOBSERVED_PATTERN =
	/1 syntax-invalid, 1 unobserved/;

const SUBJECT_MJS_4_TIMED_OUT_DROP_STATEMENT_PATTERN =
	/subject\.mjs:4: timed out: drop statement/;

const SUBJECT_MJS_1_TEST_ERROR_RETURN_EARLY_PATTERN =
	/subject\.mjs:1: test error: return early/;

const LINKED_SUBJECT_MJS_OUTSIDE_PATTERN = /linked-subject\.mjs.*outside/;

const FAILS_ON_THE_MODULE_AS_IT_STANDS_ASSERTION_FAILED_PATTERN =
	/fails on the module as it stands \(assertion failed\)/;

const SUBJECT_MJS_8_INVALID_SHIFT_NUMBER_PATTERN =
	/subject\.mjs:8: invalid: shift number/;

const USAGE_PATTERN = /usage/;

const SRC_SUBJECT_MJS_1_TIMED_OUT_PATTERN = /src\/subject\.mjs:1: timed out/;

for (const [signalName, status] of [
	["SIGINT", 130],
	["SIGTERM", 143],
]) {
	it(`cleans up an interrupted mutation workspace and exits with status ${status}`, async () => {
		const work = "/prepared-mutation-copy";
		const effects = [];
		let interrupt;
		const result = await withMutationWorkspace(
			{
				create: () => work,
				cleanup: (path) => effects.push(["cleanup", path]),
				watchSignals: (notify) => {
					interrupt = notify;
					return () => effects.push(["unwatch"]);
				},
			},
			(path, signal) => {
				effects.push(["observe", path]);
				interrupt(signalName);
				assert.equal(signal.aborted, true);
				assert.equal(signal.reason, signalName);
				return 0;
			},
		);

		assert.equal(result, status);
		assert.deepEqual(effects, [
			["observe", work],
			["cleanup", work],
			["unwatch"],
		]);
	});
}

it("cleans up the mutation workspace after a failed observation", async () => {
	const paths = [];
	const failure = Error("observation failed");
	await assert.rejects(
		() =>
			withMutationWorkspace(
				{
					create: () => "/failed-mutation-copy",
					cleanup: (path) => paths.push(path),
					watchSignals: () => () => undefined,
				},
				() => {
					throw failure;
				},
			),
		(error) => error === failure,
	);
	assert.deepEqual(paths, ["/failed-mutation-copy"]);
});

it("stops a signalled mutation workspace before allocation or before observation", async () => {
	for (const signalDuring of ["watch", "create"]) {
		const work = "/prepared-mutation-copy";
		const effects = [];
		let interrupt;
		const result = await withMutationWorkspace(
			{
				watchSignals: (notify) => {
					interrupt = notify;
					if (signalDuring === "watch") notify("SIGINT");
					return () => effects.push("unwatch");
				},
				create: () => {
					effects.push("create");
					interrupt("SIGTERM");
					return work;
				},
				cleanup: (path) => effects.push(path),
			},
			() => {
				effects.push("observe");
				return 0;
			},
		);
		assert.equal(result, signalDuring === "watch" ? 130 : 143);
		assert.deepEqual(
			effects,
			signalDuring === "watch" ? ["unwatch"] : ["create", work, "unwatch"],
		);
	}
});

const NONE_SURVIVE = 0;

const SOME_SURVIVE = 1;

const NOTHING_PROVED = 2;

const SHORT_TIMEOUT_MS = 1500;

const LESS_THAN = "export function lessThan(a, b) {\n  return a < b;\n}\n";

const SEVEN = "export function seven() {\n  return 7;\n}\n";

const SUM =
	"export function sum(items) {\n  let total = 0;\n  for (const item of items) {\n    total += item;\n  }\n  return total;\n}\n";

const BOTH = "export function both(a, b) {\n  return a && b;\n}\n";

const MARK = "export function mark(box) {\n  box.marked = true;\n}\n";

const SUM_MUTATIONS = 3;

const buildTestFixture = (body) =>
	`${TEST_HEAD}it('subject', () => {\n${body}\n});\n`;

const count = (
	mutations,
	killed,
	{ survived, otherResults: { invalid = 0, timedOut = 0, errors = 0 } = {} },
) =>
	`mutate: ${mutations} mutations, ${killed} killed, ${survived} survived, ${invalid} invalid, ${timedOut} timed out, ${errors} test errors`;

const expectSingleSurvivor = (found, line, action) => {
	assert.equal(found.last, count(2, 1, { survived: 1 }), found.output);
	assert.equal(found.survivors.length, 1);
	const [survivor] = found.survivors;
	assert.ok(
		survivor.includes(`${MODULE_PATH}:${line}: survived: ${action}`),
		survivor,
	);
};

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: The suite callback registers named cases; each case keeps the function length limit.
describe("mutate", () => {
	for (const [name, empty] of [
		[
			"only skipped cases",
			"it('subject', { skip: true }, () => assert.equal(subject.seven(), 7));",
		],
		["no cases", ""],
	]) {
		it(`refuses a baseline with ${name} as invalid evidence`, async () => {
			const result = await run({ module: SEVEN, test: TEST_HEAD + empty });

			assert.equal(result.status, NOTHING_PROVED, result.output);
			assert.equal(result.survivors.length, 0, result.output);
		});

		it(`counts a variant with ${name} as invalid rather than survived`, async () => {
			const test =
				TEST_HEAD +
				`if (subject.seven() === 7) it('subject', () => assert.equal(subject.seven(), 7)); else { ${empty} }`;
			const result = await run({ module: SEVEN, test });

			assert.equal(
				result.last,
				count(2, 0, { survived: 0, otherResults: { invalid: 2 } }),
				result.output,
			);
			assert.equal(result.status, NOTHING_PROVED, result.output);
		});
	}

	it("flips a comparison: a test that pins both sides and the edge kills it", async () => {
		const found = await run({
			module: LESS_THAN,
			test: buildTestFixture(
				"  assert.equal(subject.lessThan(1, 2), true);\n  assert.equal(subject.lessThan(2, 1), false);\n  assert.equal(subject.lessThan(1, 1), false);",
			),
		});

		assert.equal(found.last, count(2, 2, { survived: 0 }), found.output);
		assert.equal(found.status, NONE_SURVIVE);
	});

	it("flips a comparison: a test that only checks the kind of answer lets it survive, and the survivor is printed with its line", async () => {
		const found = await run({
			module: LESS_THAN,
			test: buildTestFixture(
				"  assert.equal(typeof subject.lessThan(1, 2), 'boolean');",
			),
		});

		assert.equal(found.last, count(2, 1, { survived: 1 }), found.output);
		assert.equal(found.status, SOME_SURVIVE);
		assert.equal(found.survivors.length, 1);
		assert.ok(
			found.survivors[0].includes(
				`${MODULE_PATH}:2: survived: flip comparison`,
			),
			found.survivors[0],
		);
	});

	it("shifts a number by one: a test that pins the number kills it", async () => {
		const found = await run({
			module: SEVEN,
			test: buildTestFixture("  assert.equal(subject.seven(), 7);"),
		});

		assert.equal(found.last, count(2, 2, { survived: 0 }), found.output);
		assert.equal(found.status, NONE_SURVIVE);
	});

	it("shifts a number by one: a test that only checks the kind of number lets it survive, with its line and the shift", async () => {
		const found = await run({
			module: SEVEN,
			test: buildTestFixture(
				"  assert.equal(typeof subject.seven(), 'number');",
			),
		});

		expectSingleSurvivor(found, 2, "shift number: 7 → 8");
	});

	it("drops a statement: a test that adds up a list kills the shift, the drop and the early return", async () => {
		const found = await run({
			module: SUM,
			test: buildTestFixture("  assert.equal(subject.sum([1, 2, 3]), 6);"),
		});

		assert.equal(
			found.last,
			count(SUM_MUTATIONS, SUM_MUTATIONS, { survived: 0 }),
			found.output,
		);
	});

	it("drops a statement: a test of the empty list lets the drop of the addition survive, with its line", async () => {
		const found = await run({
			module: SUM,
			test: buildTestFixture("  assert.equal(subject.sum([]), 0);"),
		});

		assert.equal(
			found.last,
			count(SUM_MUTATIONS, SUM_MUTATIONS - 1, { survived: 1 }),
			found.output,
		);
		assert.equal(found.survivors.length, 1);
		assert.ok(
			found.survivors[0].includes(`${MODULE_PATH}:4: survived: drop statement`),
			found.survivors[0],
		);
	});

	it("swaps && and ||: a test of the cases where they part kills it", async () => {
		const found = await run({
			module: BOTH,
			test: buildTestFixture(
				"  assert.equal(subject.both(true, false), false);\n  assert.equal(subject.both(false, true), false);\n  assert.equal(subject.both(true, true), true);",
			),
		});

		assert.equal(found.last, count(2, 2, { survived: 0 }), found.output);
	});

	it("swaps && and ||: a test of the case where they agree lets it survive, with its line", async () => {
		const found = await run({
			module: BOTH,
			test: buildTestFixture("  assert.equal(subject.both(true, true), true);"),
		});

		expectSingleSurvivor(found, 2, "swap and/or: && → ||");
	});

	it("returns early from a function: a test that never looks at what the function does lets the early return and the dropped statement survive", async () => {
		const found = await run({
			module: MARK,
			test: buildTestFixture("  assert.equal(subject.mark({}), undefined);"),
		});

		assert.equal(found.last, count(2, 0, { survived: 2 }), found.output);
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

	it("returns early from a function: a test of what the function does kills both", async () => {
		const found = await run({
			module: MARK,
			test: buildTestFixture(
				"  const box = {};\n  subject.mark(box);\n  assert.equal(box.marked, true);",
			),
		});

		assert.equal(found.last, count(2, 2, { survived: 0 }), found.output);
	});

	it("leaves a comment, a string and a regular expression alone: only the function itself is mutated", async () => {
		const module =
			"// a < b && c || 7\nconst PATTERN = /a<b|1/;\nexport function label() {\n  return 'a < b && 7'; /* x < 9 */\n}\nexport const SHAPE = PATTERN;\n";
		const found = await run({
			module,
			test: buildTestFixture("  assert.equal(subject.label(), 'a < b && 7');"),
		});

		assert.equal(found.last, count(1, 1, { survived: 0 }), found.output);
	});

	it("does not read =>, << or >> as a comparison: only the numbers are shifted", async () => {
		const module =
			"export const right = (a) => a >> 1;\nexport const left = (a) => a << 1;\n";
		const found = await run({
			module,
			test: buildTestFixture(
				"  assert.equal(subject.right(4), 2);\n  assert.equal(subject.left(4), 8);",
			),
		});

		assert.equal(found.last, count(2, 2, { survived: 0 }), found.output);
	});

	it("reports an invalid mutant, a timed-out mutant and a survivor independently", async () => {
		const module =
			"export function count(n) {\n  let i = 0;\n  while (i < n) {\n    i++;\n  }\n  return i;\n}\n" +
			"export const rounded = 1.0.toString();\nexport const unobserved = 7;\n";
		const found = await run({
			module,
			test: buildTestFixture(
				"  assert.equal(subject.count(3), 3);\n  assert.equal(subject.count(0), 0);",
			),
			args: [`--timeout=${SHORT_TIMEOUT_MS}`],
		});

		assert.equal(
			found.last,
			count(6, 3, { survived: 1, otherResults: { invalid: 1, timedOut: 1 } }),
			found.output,
		);
		assert.match(found.output, SUBJECT_MJS_4_TIMED_OUT_DROP_STATEMENT_PATTERN);
		assert.match(found.output, SUBJECT_MJS_8_INVALID_SHIFT_NUMBER_PATTERN);
		assert.match(found.output, SUBJECT_MJS_9_SURVIVED_SHIFT_NUMBER_PATTERN);
		assert.equal(found.status, SOME_SURVIVE);
	});

	it("treats a thrown test error without a failing assertion as inconclusive", async () => {
		const module = "export function label() {\n  return 'ok';\n}\n";
		const found = await run({
			module,
			test: buildTestFixture("  subject.label().trim();"),
		});

		assert.equal(
			found.last,
			count(1, 0, { survived: 0, otherResults: { errors: 1 } }),
			found.output,
		);
		assert.match(found.output, SUBJECT_MJS_1_TEST_ERROR_RETURN_EARLY_PATTERN);
		assert.equal(found.status, NOTHING_PROVED);
	});
});

it("changes neither the module nor the test file", async () => {
	const test = buildTestFixture(
		"  assert.equal(typeof subject.lessThan(1, 2), 'boolean');",
	);
	const found = await run({ module: LESS_THAN, test });
	assert.equal(found.status, SOME_SURVIVE);
	assert.equal(found.read(MODULE_PATH), LESS_THAN);
	assert.equal(found.read(TEST_PATH), test);
	assert.equal(found.workExists, false);
});

it("keeps generated reports out of mutation copies and still mutates nested source", async () => {
	const modulePath = "scripts/reports/subject.mjs";
	const report = "reports/frames/capture.txt";
	const test =
		buildTestFixture(`assert.ok(!existsSync(new URL('../${report}', import.meta.url)));
		assert.equal(subject.seven(), 7);`);
	const found = await run({
		module: SEVEN,
		modulePath,
		extraFiles: { [report]: "held report" },
		test,
	});
	assert.equal(found.status, NONE_SURVIVE, found.output);
	assert.equal(found.last, count(2, 2, { survived: 0 }));
	assert.equal(found.read(report), "held report");
	assert.ok(found.writes.every((path) => path.endsWith(modulePath)));
});

it("mutates the copied target of a relative symlink and preserves the source bytes", async () => {
	const found = await run({
		module: SEVEN,
		test: buildTestFixture("  assert.equal(subject.seven(), 7);"),
		moduleLink: "subject.mjs",
	});
	assert.equal(found.read(MODULE_PATH), SEVEN);
	assert.equal(found.status, NONE_SURVIVE, found.output);
	assert.equal(found.last, count(2, 2, { survived: 0 }));
	assert.ok(found.writes.every((path) => path.endsWith(MODULE_PATH)));
});

it("refuses a symlink that resolves beyond its scratch tree and preserves the target bytes", async () => {
	const target = "/outside-mutation-values/src/subject.mjs";
	const found = await run({
		module: SEVEN,
		test: buildTestFixture("  assert.equal(subject.seven(), 7);"),
		moduleLink: target,
		extraFiles: { [target]: SEVEN },
	});

	assert.equal(found.read(target), SEVEN);
	assert.equal(found.status, NOTHING_PROVED, found.output);
	assert.match(found.output, LINKED_SUBJECT_MJS_OUTSIDE_PATTERN);
	assert.deepEqual(found.writes, []);
});

it("refuses a test file that is red on the module as it stands, and says so", async () => {
	const found = await run({
		module: LESS_THAN,
		test: buildTestFixture("  assert.equal(subject.lessThan(1, 2), false);"),
	});
	assert.equal(found.status, NOTHING_PROVED, found.output);
	assert.match(
		found.output,
		FAILS_ON_THE_MODULE_AS_IT_STANDS_ASSERTION_FAILED_PATTERN,
	);
	assert.equal(found.survivors.length, 0);
});

it("refuses a module with nothing to mutate, counting none", async () => {
	const found = await run({
		module: "export const NAME = 'subject';\n",
		test: buildTestFixture("  assert.equal(subject.NAME, 'subject');"),
	});
	assert.equal(found.status, NOTHING_PROVED, found.output);
	assert.equal(found.last, count(0, 0, { survived: 0 }));
});

it("refuses a call with no arguments", async () => {
	const found = await run({ request: [] });
	assert.equal(found.status, NOTHING_PROVED);
	assert.match(found.output, USAGE_PATTERN);
});

it("resolves the selected root's installed dependency in the mutation copy", async () => {
	const found = await run({
		module:
			'import { amount } from "../node_modules/witness/index.mjs";\nexport const seven = () => amount + 1;\n',
		test: buildTestFixture("  assert.equal(subject.seven(), 7);"),
		extraFiles: {
			"node_modules/witness/index.mjs": "export const amount = 6;\n",
		},
	});
	assert.equal(found.status, NONE_SURVIVE, found.output);
	assert.equal(found.last, count(1, 1, { survived: 0 }));
});

it("refuses a zero timeout before making a mutation copy", async () => {
	const found = await run({
		module: SEVEN,
		test: buildTestFixture("  assert.equal(subject.seven(), 7);"),
		args: ["--timeout=0"],
	});
	assert.equal(found.status, NOTHING_PROVED, found.output);
	assert.match(found.output, USAGE_NODE_MUTATION_TESTS_MJS_PATTERN);
	assert.deepEqual(found.children, ["src", "tests"]);
	assert.equal(found.workExists, false);
});

it("reports a timed out mutation and removes the working copy", async () => {
	const found = await run({
		module: "export const attempts = () => 1;\n",
		test: buildTestFixture("  if (subject.attempts() !== 1) for (;;) {}"),
		args: [`--timeout=${SHORT_TIMEOUT_MS}`],
	});
	assert.equal(found.status, NOTHING_PROVED, found.output);
	assert.match(found.output, SRC_SUBJECT_MJS_1_TIMED_OUT_PATTERN);
	assert.deepEqual(found.children, ["src", "tests"]);
	assert.equal(found.workExists, false);
});

it("refuses a test file that is not there", async () => {
	const found = await run({
		module: LESS_THAN,
		test: buildTestFixture("  assert.ok(true);"),
		request: [MODULE_PATH, "tests/missing.test.mjs", `--root=${MUTATION_ROOT}`],
	});
	assert.equal(found.status, NOTHING_PROVED, found.output);
	assert.match(found.output, MISSING_TEST_MJS_PATTERN);
});

it("refuses a module that lies outside the root", async () => {
	const target = join("/outside-mutation-values", MODULE_PATH);
	const found = await run({
		module: LESS_THAN,
		test: buildTestFixture("  assert.ok(true);"),
		request: [target, TEST_PATH, `--root=${MUTATION_ROOT}`],
		extraFiles: { [target]: LESS_THAN },
	});
	assert.equal(found.status, NOTHING_PROVED, found.output);
	assert.match(found.output, OUTSIDE_THE_ROOT_PATTERN);
});

it("refuses an unobserved runnable variant when the observed mutant was killed", async () => {
	const found = await run({
		module: `${SEVEN}export const rounded = 1.0.toString();\n`,
		test:
			TEST_HEAD +
			'if (subject.seven() !== undefined) it("seven", () => assert.equal(subject.seven(), 7));',
	});
	assert.equal(found.status, NOTHING_PROVED, found.output);
	assert.match(found.output, EXPECTED_1_SYNTAX_INVALID_UNOBSERVED_PATTERN);
	assert.equal(
		found.last,
		count(3, 1, { survived: 0, otherResults: { invalid: 2 } }),
	);
});

it("ignores operators in a regex statement following a condition", async () => {
	const found = await run({
		module:
			"export function keep(value) {\n  if (value) /a<7/.test(value);\n  return value;\n}\n",
		test:
			TEST_HEAD +
			'it("returns the input", () => assert.equal(subject.keep("yes"), "yes"));',
	});
	assert.equal(found.status, NONE_SURVIVE, found.output);
	assert.equal(found.last, count(1, 1, { survived: 0 }));
});

it("reports each comparison, numeric spelling and or mutation without swapping a logical assignment", async () => {
	const module = [
		"export const strictSame = (a, b) => a === b;",
		"export const strictDifferent = (a, b) => a !== b;",
		"export const looseSame = (a, b) => a == b;",
		"export const looseDifferent = (a, b) => a != b;",
		"export const atLeast = (a, b) => a >= b;",
		"export const atMost = (a, b) => a <= b;",
		"export const greater = (a, b) => a > b;",
		"export const hex = 0xff;",
		"export const exponent = 1e2;",
		"export const grouped = 1_000;",
		"export const either = (a, b) => a || b;",
		"export const assign = (a, b) => (a &&= b);",
	].join("\n");
	const found = await run({
		module,
		test: buildTestFixture(
			"  assert.equal(subject.assign(true, 'operand'), 'operand');",
		),
	});
	assert.equal(found.status, SOME_SURVIVE, found.output);
	assert.equal(found.last, count(11, 0, { survived: 11 }), found.output);
	assert.deepEqual(
		found.survivors,
		[
			"flip comparison: === → !==",
			"flip comparison: !== → ===",
			"flip comparison: == → !=",
			"flip comparison: != → ==",
			"flip comparison: >= → <",
			"flip comparison: <= → >",
			"flip comparison: > → <=",
			"shift number: 0xff → 256",
			"shift number: 1e2 → 101",
			"shift number: 1_000 → 1001",
			"swap and/or: || → &&",
		].map(
			(effect, index) =>
				`mutate: ${MODULE_PATH}:${index + 1}: survived: ${effect}`,
		),
	);
});

it("refuses a nonnumeric timeout and names a missing subject before making a copy", async () => {
	const test = buildTestFixture("  assert.equal(subject.seven(), 7);");
	const timeout = await run({ module: SEVEN, test, args: ["--timeout=abc"] });
	assert.equal(timeout.status, NOTHING_PROVED, timeout.output);
	assert.match(timeout.output, USAGE_NODE_MUTATION_TESTS_MJS_PATTERN);
	assert.equal(timeout.workExists, false);
	const missing = await run({ test });
	assert.equal(missing.status, NOTHING_PROVED, missing.output);
	assert.match(missing.output, NO_FILE_SRC_SUBJECT_MJS_PATTERN);
	assert.equal(missing.workExists, false);
});
