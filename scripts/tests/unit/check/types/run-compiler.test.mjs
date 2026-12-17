import assert from "node:assert/strict";
import { it } from "node:test";
import {
	readInstallation,
	requireCompilerResult,
} from "../../../../check/types/run-compiler.mjs";
import { TYPE_COMPILER } from "../../../../check/types/type-compiler.mjs";
import { buildTypeCheckValues } from "../../../../shared/testing/fixtures/type-check-values.mjs";

const checkInstallation = (values) =>
	readInstallation(values.root, TYPE_COMPILER, {
		...values.inputFiles,
		compile: (args, stage) => {
			assert.deepEqual(args, ["--version"]);
			assert.equal(stage, "version");
			return requireCompilerResult(values.version, stage);
		},
	});

it("refuses a root without the pinned compiler", () => {
	const values = buildTypeCheckValues({ absentPackage: "typescript" });

	assert.throws(
		() => checkInstallation(values),
		/ENOENT: missing prepared input node_modules\/typescript/,
	);
});

it("refuses a root whose Node declarations disagree with the declared version", () => {
	const values = buildTypeCheckValues({
		developmentPins: { typescript: "7.0.2", "@types/node": "24.0.0" },
	});

	assert.throws(
		() => checkInstallation(values),
		/@types\/node has a missing or inconsistent version pin \(24\.0\.0\); installed 24\.19\.5/,
	);
});

it("refuses an installed compiler without a declared version pin", () => {
	const values = buildTypeCheckValues({
		developmentPins: { "@types/node": "24.19.5" },
	});

	assert.throws(
		() => checkInstallation(values),
		/typescript has a missing or inconsistent version pin \(undefined\); installed 7\.0\.2/,
	);
});

it("reads the pinned installation and retains a compiler diagnostic exit", () => {
	const values = buildTypeCheckValues();

	assert.deepEqual(checkInstallation(values), values.installation);
	assert.deepEqual(
		requireCompilerResult({ stdout: "complete", status: 1 }, "files"),
		{ stdout: "complete", status: 1 },
	);
	assert.throws(
		() =>
			requireCompilerResult(
				{ stdout: "partial", stderr: "problem", status: 1 },
				"files",
			),
		/files compiler failed: exit 1 with stderr/,
	);
});
