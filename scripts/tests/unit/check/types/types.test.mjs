import assert from "node:assert/strict";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import {
	checkTypePackageContract,
	readConfiguration,
} from "../../../../check/types/types.mjs";
import { buildTestScratch } from "../../../../shared/testing/test-scratch.mjs";
import {
	buildTypeCheckValues,
	TYPE_FUTURE,
	TYPE_PILOT,
} from "../../../../shared/testing/fixtures/type-check-values.mjs";

const UNOWNED_SOURCE_SCRIPTS_EXTRA_MJS_PATTERN =
	/Unowned source: scripts\/extra\.mjs/;

const ONE_COMPILER_FINDING_PATTERN = /^types: 1 roots, 2 files, 1 findings$/m;

const UNOWNED_SOURCE_SRC_SHARED_SPARE_MJS_PATTERN =
	/Unowned source: src\/shared\/spare\.mjs/;

const COMPILER_SHARED_DOM_EXIT_0_SIGNAL_NULL_PATTERN =
	/"compiler":"shared-dom","exit":0,"signal":null/;

const TWO_COMPILER_FINDINGS_PATTERN = /^types: 2 roots, 5 files, 2 findings$/m;

const CLEAN_COMPILER_SUMMARY_PATTERN = /^types: 1 roots, 2 files, 0 findings$/m;

const SCRIPT_COMPILER_SUCCESS_PATTERN =
	/"compiler":"scripts-node","exit":0,"signal":null/;

const MISSING_TYPE_ROOTS_CONFIG_PATTERN =
	/Cannot read compiler configuration scripts\/check\/types\/type-roots\.mjs: ENOENT/;

const UNASSESSED_COMPILER_EVIDENCE_PATTERN =
	/Compiler roots, source ownership and diagnostics unassessed/;

const INVALID_TYPE_ROOTS_CONFIG_PATTERN =
	/Cannot read compiler configuration scripts\/check\/types\/type-roots\.mjs: Expected/;

const SCRIPT_COMPILER_FAILURE_PATTERN =
	/"compiler":"scripts-node","exit":1,"signal":null/;

const FILE_SCRIPTS_AMOUNT_MJS_DISPOSITION_FUTURE_PATTERN =
	/"file":"scripts\/amount\.mjs".*"disposition":"future"/;

const BOUNDARY_ERROR_TS_2345_DIGIT_PATTERN = /\berror TS(?!2345:)\d+:/;

const UNRECOGNIZED_COMPILER_EVIDENCE_PATTERN =
	/Compiler evidence has an unrecognized line: scripts\/amount\.mjs\(3,32\): error TS2345:/;

const COMPILER_NESTED_TYPE_DETAIL_PATTERN =
	/scripts\/amount\.mjs\(4,30\): error TS2345:[^\n]+\n {2}Types of property 'label' are incompatible\.\n {4}Type 'boolean' is not assignable/;

const pins = { typescript: "7.0.2", "@types/node": "24.19.5" };

const lock = {
	packages: {
		"": { devDependencies: pins },
		"node_modules/typescript": { version: "7.0.2", dev: true },
		"node_modules/@types/node": { version: "24.19.5", dev: true },
		"node_modules/undici-types": { version: "7.24.6", dev: true },
	},
};

it("keeps the type compiler pinned in development dependencies", () => {
	assert.deepEqual(
		checkTypePackageContract(
			{
				devDependencies: pins,
			},
			lock,
		),
		[],
	);
});

it("the check runner executes the type gate on a clean rooted fixture", () => {
	const values = buildTypeCheckValues();
	const scratch = join(values.root, "compiler-scratch");
	const result = values.run();

	assert.equal(result.status, 0, result.output);
	assert.match(result.stdout, CLEAN_COMPILER_SUMMARY_PATTERN);
	assert.match(result.stdout, SCRIPT_COMPILER_SUCCESS_PATTERN);
	assert.deepEqual(result.compilerArguments, [
		["--version"],
		[
			"--project",
			join(scratch, "tsconfig.json"),
			"--pretty",
			"false",
			"--listFiles",
		],
	]);
	assert.equal(values.checks[0].configuration.compilerOptions.strict, true);
	assert.deepEqual(result.removed, [scratch]);
});

it("refuses a missing root configuration", () => {
	const result = buildTypeCheckValues({ config: null }).run();

	assert.equal(result.status, 2, result.output);
	assert.match(result.output, MISSING_TYPE_ROOTS_CONFIG_PATTERN);
	assert.match(result.output, UNASSESSED_COMPILER_EVIDENCE_PATTERN);
	assert.deepEqual(result.compilerArguments, []);
});

it("refuses a malformed root configuration", () => {
	const result = buildTypeCheckValues({ config: "{" }).run();

	assert.equal(result.status, 2, result.output);
	assert.match(result.output, INVALID_TYPE_ROOTS_CONFIG_PATTERN);
	assert.match(result.output, UNASSESSED_COMPILER_EVIDENCE_PATTERN);
	assert.deepEqual(result.compilerArguments, []);
});

it("selects newly authored compiler inputs by their declared domain", (test) => {
	const root = buildTestScratch("compiler-selection-");
	test.after(() => rmSync(root, { force: true, recursive: true }));
	const folder = join(root, "scripts/check/example");
	mkdirSync(folder, { recursive: true });
	writeFileSync(join(folder, "first.mjs"), "export const first = 1;");
	const policy = {
		active: ["scripts/check/example/first.mjs"],
		roots: [
			{
				name: "scripts-node",
				environment: "node",
				files: ["scripts/check/example/**/*.mjs"],
			},
		],
	};
	const file = "scripts/check/types/type-roots.mjs";
	const readers = {
		realPath: (path) => path,
		readPolicy: () => ({ default: policy }),
	};
	assert.deepEqual(readConfiguration(root, file, readers).roots[0].files, [
		"scripts/check/example/first.mjs",
	]);
	writeFileSync(join(folder, "second.mjs"), "export const second = 2;");
	writeFileSync(join(folder, "notes.txt"), "A note.");
	assert.deepEqual(readConfiguration(root, file, readers).roots[0].files, [
		"scripts/check/example/first.mjs",
		"scripts/check/example/second.mjs",
	]);
});

const EVIDENCE_PILOT = "scripts/pilot.mjs";

const EVIDENCE_FUTURE = "scripts/amount.mjs";

const BROWSER = "src/shared/card.mjs";

const SCRIPTS_ROOT = {
	name: "scripts-node",
	environment: "node",
	files: [EVIDENCE_PILOT, EVIDENCE_FUTURE],
};

const SHARED_ROOT = {
	name: "shared-dom",
	environment: "dom",
	files: [BROWSER],
};

const WRONG_AMOUNT =
	"/** @param {number} amount */\nfunction amountOf(amount) { return amount; }\nexport const amount = amountOf(String(2));\n";

const ARGUMENT_EXPLANATION =
	"Argument of type 'string' is not assignable to parameter of type 'number'.";

const ARGUMENT_CODE = "error TS2345: ";

const runEvidence = ({
	files = {},
	roots = [SCRIPTS_ROOT],
	location = "3,32",
	explanation = ARGUMENT_EXPLANATION,
} = {}) => {
	const diagnostic = `${EVIDENCE_FUTURE}(${location}): ${ARGUMENT_CODE}${explanation}`;
	const values = buildTypeCheckValues({
		config: { active: [EVIDENCE_PILOT], roots },
		files: {
			[TYPE_PILOT]: null,
			[TYPE_FUTURE]: null,
			[EVIDENCE_PILOT]: "export const pilot = 1;\n",
			[EVIDENCE_FUTURE]: WRONG_AMOUNT,
			...files,
		},
	});
	const result = values.run({ "scripts-node": { diagnostics: [diagnostic] } });

	assert.match(result.stdout, SCRIPT_COMPILER_FAILURE_PATTERN);
	assert.ok(
		result.stdout.split("\n").includes(`${values.root}/${EVIDENCE_FUTURE}`),
	);
	assert.ok(result.stdout.includes(`${diagnostic}\n`));
	return result;
};

it("retains a well-formed future diagnostic and the real compiler exit on success", () => {
	const result = runEvidence();

	assert.equal(result.status, 0, result.output);
	assert.match(
		result.output,
		FILE_SCRIPTS_AMOUNT_MJS_DISPOSITION_FUTURE_PATTERN,
	);
	assert.doesNotMatch(result.output, BOUNDARY_ERROR_TS_2345_DIGIT_PATTERN);
	assert.match(result.stdout, CLEAN_COMPILER_SUMMARY_PATTERN);
});

it("counts implicit any diagnostics once in the summary while retaining other diagnostics", () => {
	const values = buildTypeCheckValues({
		files: {
			[TYPE_FUTURE]: "export const double = (value) => value * 2;\n",
		},
	});
	const implicit = `${TYPE_FUTURE}(1,24): error TS7006: Parameter 'value' implicitly has an 'any' type.`;
	const other = `${TYPE_FUTURE}(1,34): error TS2322: Type 'string' is not assignable to type 'number'.`;
	const result = values.run({
		"scripts-node": { diagnostics: [implicit, implicit, other] },
	});

	assert.equal(result.status, 0, result.output);
	assert.ok(result.stdout.includes(other));
	assert.equal(
		result.stdout.split("types: 2 implicit any diagnostics").length,
		2,
	);
	assert.ok(!result.output.includes("TS7006"));
});

it("prints the file and line of a counted active implicit any finding", () => {
	const values = buildTypeCheckValues({
		files: {
			[TYPE_PILOT]: "export const double = (value) => value * 2;\n",
		},
	});
	const result = values.run({
		"scripts-node": {
			diagnostics: [
				`${TYPE_PILOT}(1,24): error TS7006: Parameter 'value' implicitly has an 'any' type.`,
			],
		},
	});

	assert.equal(result.status, 1, result.output);
	assert.match(result.stdout, ONE_COMPILER_FINDING_PATTERN);
	assert.ok(
		result.stdout.includes(
			`"file":"${TYPE_PILOT}","line":1,"column":24,"code":"TS7006"`,
		),
		result.stdout,
	);
});

for (const [description, explanation] of [
	["missing", ""],
	["whitespace-only", " \t "],
]) {
	it(`refuses a future diagnostic with a ${description} explanation`, () => {
		const result = runEvidence({ explanation });

		assert.equal(result.status, 1, result.output);
		assert.match(result.output, UNRECOGNIZED_COMPILER_EVIDENCE_PATTERN);
		assert.match(result.stdout, ONE_COMPILER_FINDING_PATTERN);
	});
}

it("retains the compiler's intact multiline explanation for a future diagnostic", () => {
	const result = runEvidence({
		location: "4,30",
		explanation:
			"Argument of type '{ label: boolean; }' is not assignable.\n  Types of property 'label' are incompatible.\n    Type 'boolean' is not assignable to type '{ length: number; }'.",
		files: {
			[EVIDENCE_FUTURE]:
				"/** @param {{ label: { length: number } }} incoming */\nfunction widthOf(incoming) { return incoming.label.length; }\nconst card = { label: false };\nexport const width = widthOf(card);\n",
		},
	});

	assert.equal(result.status, 0, result.output);
	assert.match(result.stdout, COMPILER_NESTED_TYPE_DETAIL_PATTERN);
	assert.match(result.stdout, CLEAN_COMPILER_SUMMARY_PATTERN);
});

for (const [description, location] of [
	["zero line and column", "0,0"],
	["line beyond the end of the source", "90,1"],
]) {
	it(`refuses a future diagnostic with a ${description}`, () => {
		const result = runEvidence({ location });

		assert.equal(result.status, 1, result.output);
		assert.ok(
			result.output.includes(
				"invalid compiler diagnostic location in scripts/amount.mjs(" +
					location +
					"), TS2345",
			),
		);
		assert.match(result.stdout, ONE_COMPILER_FINDING_PATTERN);
	});
}

it("names both unowned source files and continues checking the independently owned roots", () => {
	const result = runEvidence({
		roots: [SCRIPTS_ROOT, SHARED_ROOT],
		files: {
			"scripts/extra.mjs": "export const extra = 1;\n",
			"src/shared/spare.mjs": "export const spare = 2;\n",
			[BROWSER]: "export const title = document.title;\n",
		},
	});

	assert.equal(result.status, 1, result.output);
	assert.match(result.output, UNOWNED_SOURCE_SCRIPTS_EXTRA_MJS_PATTERN);
	assert.match(result.output, UNOWNED_SOURCE_SRC_SHARED_SPARE_MJS_PATTERN);
	assert.match(result.stdout, COMPILER_SHARED_DOM_EXIT_0_SIGNAL_NULL_PATTERN);
	assert.ok(result.stdout.includes(`/check-values/${BROWSER}\n`));
	assert.match(result.stdout, TWO_COMPILER_FINDINGS_PATTERN);
});

it("reports each inconsistent, runtime or direct transitive declaration", () => {
	assert.deepEqual(
		checkTypePackageContract(
			{
				devDependencies: { ...pins, "undici-types": "7.24.6" },
				dependencies: { typescript: "7.0.2" },
			},
			{
				packages: {
					...lock.packages,
					"node_modules/@types/node": { version: "24.0.0", dev: true },
				},
			},
		),
		[
			"typescript: use an exact development-only pin matching the package lock",
			"@types/node: use an exact development-only pin matching the package lock",
			"undici-types: keep the exact version in the lock as a transitive development package",
		],
	);
});
