import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { checkTypePackageContract } from "../../../../check/types/types.mjs";
import {
	buildTypeCheckValues,
	TYPE_FUTURE,
	TYPE_PILOT,
} from "../../../../shared/testing/fixtures/type-check-values.mjs";

const pins = { typescript: "7.0.2", "@types/node": "24.19.5" };
const lock = {
	packages: {
		"": { devDependencies: pins },
		"node_modules/typescript": { version: "7.0.2", dev: true },
		"node_modules/@types/node": { version: "24.19.5", dev: true },
		"node_modules/undici-types": { version: "7.24.6", dev: true },
	},
};

it("keeps the discovered type check and its compiler pinned in development dependencies", () => {
	assert.deepEqual(
		checkTypePackageContract(
			{
				devDependencies: pins,
				scripts: { check: "node scripts/run/gates/gates.mjs check" },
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
	assert.match(result.stdout, /^types: 1 roots, 2 files, 0 findings$/m);
	assert.match(
		result.stdout,
		/"compiler":"scripts-node","exit":0,"signal":null/,
	);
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
	assert.match(
		result.output,
		/Cannot read compiler configuration scripts\/check\/types\/type-roots\.mjs: ENOENT/,
	);
	assert.match(
		result.output,
		/Compiler roots, source ownership and diagnostics unassessed/,
	);
	assert.deepEqual(result.compilerArguments, []);
});

it("refuses a malformed root configuration", () => {
	const result = buildTypeCheckValues({ config: "{" }).run();

	assert.equal(result.status, 2, result.output);
	assert.match(
		result.output,
		/Cannot read compiler configuration scripts\/check\/types\/type-roots\.mjs: Expected/,
	);
	assert.match(
		result.output,
		/Compiler roots, source ownership and diagnostics unassessed/,
	);
	assert.deepEqual(result.compilerArguments, []);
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
	const diagnostic =
		EVIDENCE_FUTURE + "(" + location + "): " + ARGUMENT_CODE + explanation;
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

	assert.match(
		result.stdout,
		/"compiler":"scripts-node","exit":1,"signal":null/,
	);
	assert.ok(
		result.stdout.split("\n").includes(values.root + "/" + EVIDENCE_FUTURE),
	);
	assert.ok(result.stdout.includes(diagnostic + "\n"));
	return result;
};

it("retains a well-formed future diagnostic and the real compiler exit on success", () => {
	const result = runEvidence();

	assert.equal(result.status, 0, result.output);
	assert.match(
		result.output,
		/"file":"scripts\/amount\.mjs".*"disposition":"future"/,
	);
	assert.doesNotMatch(result.output, /\berror TS(?!2345:)\d+:/);
	assert.match(result.stdout, /^types: 1 roots, 2 files, 0 findings$/m);
});

for (const [description, explanation] of [
	["missing", ""],
	["whitespace-only", " \t "],
]) {
	it(
		"refuses a future diagnostic with a " + description + " explanation",
		() => {
			const result = runEvidence({ explanation });

			assert.equal(result.status, 1, result.output);
			assert.match(
				result.output,
				/Compiler evidence has an unrecognized line: scripts\/amount\.mjs\(3,32\): error TS2345:/,
			);
			assert.match(result.stdout, /^types: 1 roots, 2 files, 1 findings$/m);
		},
	);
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
	assert.match(
		result.stdout,
		/scripts\/amount\.mjs\(4,30\): error TS2345:[^\n]+\n {2}Types of property 'label' are incompatible\.\n {4}Type 'boolean' is not assignable/,
	);
	assert.match(result.stdout, /^types: 1 roots, 2 files, 0 findings$/m);
});

for (const [description, location] of [
	["zero line and column", "0,0"],
	["line beyond the end of the source", "90,1"],
]) {
	it("refuses a future diagnostic with a " + description, () => {
		const result = runEvidence({ location });

		assert.equal(result.status, 1, result.output);
		assert.ok(
			result.output.includes(
				"invalid compiler diagnostic location in scripts/amount.mjs(" +
					location +
					"), TS2345",
			),
		);
		assert.match(result.stdout, /^types: 1 roots, 2 files, 1 findings$/m);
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
	assert.match(result.output, /Unowned source: scripts\/extra\.mjs/);
	assert.match(result.output, /Unowned source: src\/shared\/spare\.mjs/);
	assert.match(result.stdout, /"compiler":"shared-dom","exit":0,"signal":null/);
	assert.ok(result.stdout.includes("/check-values/" + BROWSER + "\n"));
	assert.match(result.stdout, /^types: 2 roots, 5 files, 2 findings$/m);
});

it("reports each inconsistent, runtime or direct transitive declaration", () => {
	assert.deepEqual(
		checkTypePackageContract(
			{
				devDependencies: { ...pins, "undici-types": "7.24.6" },
				dependencies: { typescript: "7.0.2" },
				scripts: { "check:types": "node scripts/check/types/types.mjs" },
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
			"package.json: discover the type check through the aggregate check command",
		],
	);
});
